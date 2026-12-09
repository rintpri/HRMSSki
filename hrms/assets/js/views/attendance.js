/* =========================================================
   NusaHR — Attendance & Leave
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const state = (HR.viewState.attendance = Object.assign(
    { tab: "daily", date: U.todayISO(), dept: "", month: U.monthKey(U.todayISO()), leavePage: 1 },
    HR.viewState.attendance || {}
  ));

  const canEdit = () => store.can("attendance.manage");
  const canApprove = () => store.can("attendance.approve");

  const STATUSES = ["Hadir", "Terlambat", "Izin", "Sakit", "Cuti", "Alpha"];
  const TONES = { Hadir: "success", Terlambat: "warn", Izin: "info", Sakit: "violet", Cuti: "brand", Alpha: "danger" };

  const view = (HR.views.attendance = {
    title: "Absensi",
    render(params) {
      if (store.isEmployee()) return renderSelf();
      if (params && params.query && params.query.tab) state.tab = params.query.tab;
      const tabs = [
        { id: "daily", label: "Absensi Harian", icon: "calendarCheck" },
        { id: "recap", label: "Rekap Bulanan", icon: "grid" },
        { id: "leaves", label: "Cuti & Izin", icon: "calendar", count: store.db.leaves.filter((l) => l.status === "Menunggu").length },
      ];
      return `
      ${UI.pageHeader({
        title: "Manajemen Absensi",
        subtitle: "Pantau kehadiran harian, rekap bulanan, serta kelola pengajuan cuti dan izin karyawan.",
        actions: `${canEdit() ? `<button class="btn ghost" id="att-import">${HR.icon("upload", 16)} Import Excel</button><button class="btn ghost" id="att-input">${HR.icon("plus", 16)} Input Absensi</button>` : ""}
          <button class="btn ghost" id="att-export">${HR.icon("download", 16)} Export</button>
          <button class="btn" id="att-leave">${HR.icon("calendar", 16)} Ajukan Cuti</button>`,
      })}
      ${UI.tabs(tabs, state.tab, "attendance")}
      <div id="att-content">${state.tab === "daily" ? dailyTab() : state.tab === "recap" ? recapTab() : leavesTab()}</div>`;
    },
    mount(root) {
      if (store.isEmployee()) return mountSelf(root);
      UI.bindTabs(root.querySelector(".tabs"), (id) => { state.tab = id; HR.app.refresh(); });
      const exp = root.querySelector("#att-export");
      if (exp) exp.onclick = () => (state.tab === "recap" ? exportRecap() : exportDaily());
      const imp = root.querySelector("#att-import");
      if (imp) imp.onclick = openImportAttendance;
      const leaveBtn = root.querySelector("#att-leave");
      if (leaveBtn) leaveBtn.onclick = () => openLeaveForm();
      const input = root.querySelector("#att-input");
      if (input) input.onclick = () => openEdit(null, null, state.date);
      bindTab(root);
    },
    openLeaveForm: openLeaveForm,
  });

  /* ================= DAILY ================= */
  function dailyStats() {
    const recs = store.attendanceOn(state.date, state.dept);
    const out = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpha: 0 };
    recs.forEach((r) => (out[r.status] = (out[r.status] || 0) + 1));
    out.total = recs.length;
    return out;
  }

  function dailyTab() {
    const s = dailyStats();
    const emps = store.activeEmployees().filter((e) => !state.dept || e.departmentId === state.dept);
    const recMap = {};
    store.attendanceOn(state.date).forEach((r) => (recMap[r.employeeId] = r));
    const list = emps.map((e) => ({ e, r: recMap[e.id] || null })).sort((a, b) => a.e.name.localeCompare(b.e.name));
    const present = s.Hadir + s.Terlambat;

    return `
      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Hadir</div><div class="kpi-value">${present}</div></div><div class="kpi-ic success">${HR.icon("checkCircle", 19)}</div></div><div class="kpi-sub">${s.Terlambat} di antaranya terlambat</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Izin & Sakit</div><div class="kpi-value">${s.Izin + s.Sakit}</div></div><div class="kpi-ic info">${HR.icon("fileText", 19)}</div></div><div class="kpi-sub">${s.Izin} izin · ${s.Sakit} sakit</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Cuti</div><div class="kpi-value">${s.Cuti}</div></div><div class="kpi-ic violet">${HR.icon("calendar", 19)}</div></div><div class="kpi-sub">Cuti tahunan & lainnya</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Alpha</div><div class="kpi-value">${s.Alpha}</div></div><div class="kpi-ic danger">${HR.icon("alert", 19)}</div></div><div class="kpi-sub">Belum absen / tanpa keterangan</div></div>
      </div>

      <div class="card">
        <div class="tbl-toolbar">
          <label class="row" style="gap:8px"><span class="tiny muted nowrap">Tanggal</span><input type="date" class="input" id="att-date" value="${state.date}" style="width:155px;height:36px" /></label>
          <select class="input select" id="att-dept"><option value="">Semua Departemen</option>${store.db.departments.map((d) => `<option value="${d.id}" ${state.dept === d.id ? "selected" : ""}>${U.esc(d.name)}</option>`).join("")}</select>
          <span class="tiny muted" style="margin-left:auto">${U.fmtDateFull(state.date)}</span>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Karyawan</th><th>Departemen</th><th>Jam Masuk</th><th>Jam Keluar</th><th>Status</th><th>Lembur</th><th>Catatan</th><th class="right">Aksi</th></tr></thead>
            <tbody>
            ${list.map(({ e, r }) => `<tr>
              <td><div class="person">${U.avatar(e.name, 32)}<div class="person-meta"><strong>${U.esc(e.name)}</strong><span>${U.esc(store.posName(e.positionId))}</span></div></div></td>
              <td class="tiny">${U.esc(store.deptName(e.departmentId))}</td>
              <td class="num">${r && r.clockIn ? r.clockIn : `<span class="muted">—</span>`}</td>
              <td class="num">${r && r.clockOut ? r.clockOut : `<span class="muted">—</span>`}</td>
              <td>${r ? UI.statusBadge(r.status) : UI.badge("Belum ada data", "muted")}</td>
              <td>${r && r.overtimeHours ? r.overtimeHours + " jam" : `<span class="muted">—</span>`}</td>
              <td class="tiny muted" style="max-width:180px">${U.esc(U.truncate(r ? r.note : "", 26) || "—")}</td>
              <td class="right"><button class="icon-btn" title="${canEdit() ? "Koreksi absensi" : "Lihat"}" data-att="${r ? r.id : ""}" data-aemp="${e.id}">${canEdit() ? HR.icon("edit", 15) : HR.icon("eye", 15)}</button></td>
            </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <div class="tbl-foot"><span class="tiny muted">${list.length} karyawan · ${present} hadir (${list.length ? U.pct(present, list.length) : 0}%)</span>
          <div class="row tiny muted"><span class="cell Hadir">H</span> Hadir <span class="cell Terlambat" style="margin-left:8px">T</span> Terlambat <span class="cell Izin" style="margin-left:8px">I</span> Izin</div>
        </div>
      </div>`;
  }

  function bindTab(root) {
    if (state.tab === "daily") {
      const date = root.querySelector("#att-date");
      if (date) date.onchange = () => { state.date = date.value; HR.app.refresh(); };
      const dept = root.querySelector("#att-dept");
      if (dept) dept.onchange = () => { state.dept = dept.value; HR.app.refresh(); };
      U.$$("[data-att]", root).forEach((b) => b.onclick = () => openEdit(b.dataset.att || null, b.dataset.aemp, state.date));
    }
    if (state.tab === "recap") {
      const month = root.querySelector("#rec-month");
      if (month) month.onchange = () => { state.month = month.value; HR.app.refresh(); };
      const dept = root.querySelector("#rec-dept");
      if (dept) dept.onchange = () => { state.dept = dept.value; HR.app.refresh(); };
      const print = root.querySelector("#rec-print");
      if (print) print.onclick = printRecap;
      const exp = root.querySelector("#rec-export");
      if (exp) exp.onclick = exportRecap;
    }
    if (state.tab === "leaves") {
      U.$$("[data-lv-approve]", root).forEach((b) => b.onclick = () => approveLeave(b.dataset.lvApprove, "Disetujui"));
      U.$$("[data-lv-reject]", root).forEach((b) => b.onclick = () => approveLeave(b.dataset.lvReject, "Ditolak"));
      U.$$("[data-lv-del]", root).forEach((b) => b.onclick = () => deleteLeave(b.dataset.lvDel));
      const add = root.querySelector("#lv-add");
      if (add) add.onclick = () => openLeaveForm();
    }
  }

  function openEdit(recId, empId, date) {
    const rec = recId ? store.db.attendance.find((a) => a.id === recId) : null;
    const employeeId = empId || (rec ? rec.employeeId : "");
    if (!employeeId) return UI.toast("Pilih karyawan terlebih dahulu.", "warn");
    const emp = store.employee(employeeId);
    UI.modal({
      title: rec || empId ? "Koreksi Absensi" : "Input Absensi",
      subtitle: `${emp ? emp.name : "-"} · ${U.fmtDate(date)}`,
      size: "sm",
      body: `<div class="form-grid">
        <label class="field"><span class="field-label">Status</span><select class="input select" id="ae-status">${STATUSES.map((s) => `<option ${(rec ? rec.status : "Hadir") === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Tanggal</span><input class="input" type="date" id="ae-date" value="${date}" /></label>
        <label class="field"><span class="field-label">Jam masuk</span><input class="input" type="time" id="ae-in" value="${rec ? rec.clockIn : ""}" /></label>
        <label class="field"><span class="field-label">Jam keluar</span><input class="input" type="time" id="ae-out" value="${rec ? rec.clockOut : ""}" /></label>
        <label class="field"><span class="field-label">Lembur (jam)</span><input class="input" type="number" step="0.5" min="0" id="ae-ot" value="${rec ? rec.overtimeHours : 0}" /></label>
        <label class="field"><span class="field-label">Catatan</span><input class="input" id="ae-note" value="${U.esc(rec ? rec.note : "")}" placeholder="Opsional" /></label>
      </div>`,
      footer: `${rec ? `<button class="btn ghost" id="ae-del" style="margin-right:auto;color:var(--danger)">Hapus</button>` : ""}<button class="btn ghost" data-close>Batal</button><button class="btn" id="ae-save">${HR.icon("check", 15)} Simpan</button>`,
      onMount: (root, close) => {
        const save = root.querySelector("#ae-save");
        save.onclick = () => {
          const data = {
            employeeId, date: root.querySelector("#ae-date").value || date,
            status: root.querySelector("#ae-status").value,
            clockIn: root.querySelector("#ae-in").value,
            clockOut: root.querySelector("#ae-out").value,
            overtimeHours: Number(root.querySelector("#ae-ot").value) || 0,
            note: root.querySelector("#ae-note").value.trim(),
          };
          if (!data.date) return UI.toast("Tanggal wajib diisi.", "danger");
          if (rec) Object.assign(rec, data);
          else {
            if (store.db.attendance.some((a) => a.employeeId === employeeId && a.date === data.date)) return UI.toast("Absensi untuk tanggal tersebut sudah ada.", "warn");
            store.db.attendance.push(Object.assign({ id: U.uid("att"), location: "Kantor Pusat — Jakarta", approvalStatus: "Manual", approvedBy: (store.currentEmployee() || {}).id || null }, data));
          }
          store.save();
          store.log("Absensi", `Koreksi absensi ${emp.name} tanggal ${U.fmtDate(data.date)} (${data.status}).`);
          close(); UI.toast("Absensi tersimpan.", "success"); HR.app.refresh();
        };
        const del = root.querySelector("#ae-del");
        if (del) del.onclick = () => {
          UI.confirm({ title: "Hapus data absensi?", message: "Catatan absensi ini akan dihapus permanen.", danger: true, confirmText: "Hapus" }).then((ok) => {
            if (!ok) return;
            store.db.attendance = store.db.attendance.filter((a) => a.id !== rec.id);
            store.save(); close(); UI.toast("Absensi dihapus.", "success"); HR.app.refresh();
          });
        };
      },
    });
  }

  /* ================= RECAP ================= */
  function recapData() {
    const { days: daysInMonth, start, end } = U.monthRange(state.month);
    const dates = U.rangeDates(start, end);
    const emps = store.activeEmployees().filter((e) => !state.dept || e.departmentId === state.dept).sort((a, b) => a.name.localeCompare(b.name));
    const map = {};
    store.db.attendance.forEach((a) => {
      if (String(a.date).slice(0, 7) === state.month) map[a.employeeId + "|" + a.date] = a;
    });
    const rows = emps.map((e) => {
      const counts = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpha: 0, total: 0 };
      const cells = dates.map((d) => {
        const r = map[e.id + "|" + d];
        const isWeekend = U.isWeekend(d);
        if (r) { counts[r.status] = (counts[r.status] || 0) + 1; counts.total++; return { d, r, isWeekend }; }
        if (isWeekend || d > U.todayISO() || e.joinDate > d) return { d, r: null, isWeekend, off: true };
        return { d, r: null, isWeekend };
      });
      return { e, cells, counts, rate: counts.total ? Math.round(((counts.Hadir + counts.Terlambat) / counts.total) * 100) : 0 };
    });
    return { dates, rows, daysInMonth };
  }

  function recapTab() {
    const { dates, rows } = recapData();
    const totals = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpha: 0 };
    rows.forEach((r) => Object.keys(totals).forEach((k) => (totals[k] += r.counts[k])));
    return `
      <div class="card mb-16">
        <div class="tbl-toolbar">
          <label class="row" style="gap:8px"><span class="tiny muted nowrap">Periode</span><input type="month" class="input" id="rec-month" value="${state.month}" style="width:150px;height:36px" /></label>
          <select class="input select" id="rec-dept"><option value="">Semua Departemen</option>${store.db.departments.map((d) => `<option value="${d.id}" ${state.dept === d.id ? "selected" : ""}>${U.esc(d.name)}</option>`).join("")}</select>
          <div class="row" style="margin-left:auto;gap:6px"><button class="btn sm ghost" id="rec-export">${HR.icon("download", 14)} Excel</button><button class="btn sm" id="rec-print">${HR.icon("printer", 14)} Cetak Rekap</button></div>
        </div>
        <div class="table-wrap" style="max-height:560px">
          <table class="table matrix">
            <thead><tr><th class="emp-col">Karyawan</th>${dates.map((d) => `<th title="${U.fmtDate(d)}" class="${U.isWeekend(d) ? "muted" : ""}">${U.parseISO(d).getDate()}<div style="font-weight:500;font-size:8px">${U.DAYS_SHORT[U.parseISO(d).getDay()]}</div></th>`).join("")}<th>H</th><th>T</th><th>I</th><th>S</th><th>C</th><th>A</th><th>%</th></tr></thead>
            <tbody>
            ${rows.length ? rows.map((row) => `<tr>
              <td class="emp-col"><div class="person">${U.avatar(row.e.name, 26)}<div class="person-meta"><strong style="font-size:11.5px">${U.esc(row.e.name)}</strong><span style="font-size:9.5px">${U.esc(store.deptName(row.e.departmentId))}</span></div></div></td>
              ${row.cells.map((c) => `<td>${c.off ? `<span class="cell off">·</span>` : c.r ? `<span class="cell ${c.r.status}" title="${U.fmtDate(c.d)} · ${c.r.status}">${c.r.status[0]}</span>` : `<span class="cell off">·</span>`}</td>`).join("")}
              <td class="strong">${row.counts.Hadir}</td><td>${row.counts.Terlambat}</td><td>${row.counts.Izin}</td><td>${row.counts.Sakit}</td><td>${row.counts.Cuti}</td><td style="color:var(--danger)">${row.counts.Alpha}</td>
              <td><b>${row.rate}%</b></td>
            </tr>`).join("") : `<tr><td colspan="${dates.length + 9}">${UI.empty({ icon: "calendar", title: "Tidak ada data" })}</td></tr>`}
            </tbody>
            <tfoot><tr><td class="emp-col strong">Total</td><td colspan="${dates.length}"></td>
              <td class="strong">${totals.Hadir}</td><td>${totals.Terlambat}</td><td>${totals.Izin}</td><td>${totals.Sakit}</td><td>${totals.Cuti}</td><td style="color:var(--danger)">${totals.Alpha}</td><td></td></tr></tfoot>
          </table>
        </div>
        <div class="tbl-foot"><div class="row wrap" style="gap:8px">
          ${Object.keys(TONES).map((s) => `<span class="cell ${s}">${s[0]}</span><span class="tiny muted" style="margin-right:6px">${s}</span>`).join("")}
        </div><span class="tiny muted">${U.monthLabel(state.month)} · ${rows.length} karyawan</span></div>
      </div>`;
  }

  function printRecap() {
    const { dates, rows } = recapData();
    const html = `${UI.printHeader("Rekap Absensi Bulanan", `${U.monthLabel(state.month)}${state.dept ? " · " + store.deptName(state.dept) : " · Seluruh Departemen"}`)}
      <table class="pr-table" style="font-size:8.5px">
        <thead><tr><th style="width:22%">Karyawan</th>${dates.map((d) => `<th class="num" style="padding:4px 2px">${U.parseISO(d).getDate()}</th>`).join("")}<th class="num">H</th><th class="num">T</th><th class="num">I</th><th class="num">S</th><th class="num">C</th><th class="num">A</th><th class="num">%</th></tr></thead>
        <tbody>${rows.map((row) => `<tr><td>${U.esc(row.e.name)}<div style="font-size:7.5px;color:#64748b">${U.esc(store.deptName(row.e.departmentId))}</div></td>${row.cells.map((c) => `<td class="num" style="padding:3px 1px;text-align:center">${c.r ? c.r.status[0] : c.off ? "·" : "-"}</td>`).join("")}<td class="num">${row.counts.Hadir}</td><td class="num">${row.counts.Terlambat}</td><td class="num">${row.counts.Izin}</td><td class="num">${row.counts.Sakit}</td><td class="num">${row.counts.Cuti}</td><td class="num">${row.counts.Alpha}</td><td class="num">${row.rate}%</td></tr>`).join("")}</tbody>
      </table>
      <div class="pr-note">Keterangan: H = Hadir, T = Terlambat, I = Izin, S = Sakit, C = Cuti, A = Alpha, · = hari libur/belum berjalan.</div>
      ${UI.printSign("Dibuat oleh", "Disetujui oleh", store.currentEmployee() ? store.currentEmployee().name : "Administrator", store.employeeName(state.dept ? (store.dept(state.dept) || {}).headId : "emp_005"))}
      ${UI.printFooter()}`;
    UI.print(html, "Rekap Absensi " + U.monthLabel(state.month));
  }

  function exportRecap() {
    const { rows } = recapData();
    const header = ["NIP", "Nama", "Departemen", "Hadir", "Terlambat", "Izin", "Sakit", "Cuti", "Alpha", "Total Hari", "Kehadiran (%)"];
    const data = rows.map((r) => [r.e.nip, r.e.name, store.deptName(r.e.departmentId), r.counts.Hadir, r.counts.Terlambat, r.counts.Izin, r.counts.Sakit, r.counts.Cuti, r.counts.Alpha, r.counts.total, r.rate]);
    U.downloadXlsx(`Rekap-Absensi-${state.month}`, [{ name: "Rekap " + state.month, rows: [header].concat(data), widths: [16, 24, 22, 8, 10, 8, 8, 8, 8, 10, 12] }]);
    store.log("Absensi", `Export rekap absensi ${U.monthLabel(state.month)}.`);
    UI.toast("Rekap absensi diekspor.", "success");
  }

  function exportDaily() {
    const recs = store.attendanceOn(state.date, state.dept);
    U.downloadXlsx(`Absensi-${state.date}`, [{ name: "Absensi " + state.date, rows: store.attendanceRows(recs), widths: [12, 16, 24, 20, 12, 12, 12, 12, 26] }]);
    UI.toast(`${recs.length} data absensi diekspor.`, "success");
  }

  function openImportAttendance() {
    let payload = null; // { kind:'matrix'|'flat', rawRows, objects, meta }
    UI.modal({
      title: "Import Absensi dari Excel",
      subtitle: "Mendukung format laporan absensi matriks (seperti absen.xlsx) dan format tabel biasa.",
      size: "lg",
      body: `
        <div class="card" style="background:var(--surface-2);box-shadow:none;margin-bottom:16px">
          <div class="card-body" style="padding:14px 16px">
            <div class="row between wrap">
              <div>
                <strong class="small">1. Gunakan template yang sesuai</strong>
                <p class="tiny muted">Format <b>matriks</b> (sama seperti file absen): kolom No, NIK, Nama Karyawan, Divisi, tanggal 1..N, lalu ringkasan. Isi sel: H=Hadir, A=Alpa, I=Izin, S=Sakit, W=WFH, D=Dinas, C=Cuti, H (L)=Hadir+Lembur, -=Libur.</p>
              </div>
              <div class="row" style="gap:8px">
                <button class="btn sm ghost" id="dl-att-template-matrix">${HR.icon("download", 14)} Template Matriks (seperti absen.xlsx)</button>
                <button class="btn sm ghost" id="dl-att-template-flat">${HR.icon("download", 14)} Template Tabel</button>
              </div>
            </div>
          </div>
        </div>
        <div class="form-grid">
          <label class="field span-2"><span class="field-label">2. Pilih file Excel / CSV</span><input class="input" type="file" id="att-import-file" accept=".xlsx,.xlsm,.csv,.txt" /></label>
          <label class="field"><span class="field-label">Mode import</span>
            <select class="input select" id="att-import-mode"><option value="update">Tambah & perbarui (berdasarkan NIK + Tanggal)</option><option value="add">Tambah saja</option></select>
          </label>
          <div class="field"><span class="field-label">Format</span><div class="chip" style="height:40px">Otomatis deteksi (matriks / tabel)</div></div>
        </div>
        <div id="att-import-preview" class="mt-16"></div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="att-import-run" disabled>${HR.icon("upload", 15)} Proses Import</button>`,
      onMount: (root, close) => {
        const fileInput = root.querySelector("#att-import-file");
        const preview = root.querySelector("#att-import-preview");
        const run = root.querySelector("#att-import-run");
        const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

        const detectMatrix = (rows) => {
          const headerRowIdx = rows.findIndex((r) => (r || []).some((c) => { const n = norm(c); return n === "nik" || n === "nip" || n === "nomorinduk"; }) && (r || []).some((c) => /^\d{1,2}$/.test(String(c).trim())));
          if (headerRowIdx < 0) return null;
          const header = (rows[headerRowIdx] || []).map((c) => String(c == null ? "" : c).trim());
          const nikCol = header.findIndex((h) => ["nik", "nip", "nomorinduk"].includes(norm(h)));
          const nameCol = header.findIndex((h) => ["namakaryawan", "nama", "name"].includes(norm(h)));
          const dayCols = [];
          header.forEach((h, i) => { if (/^\d{1,2}$/.test(h) && Number(h) >= 1 && Number(h) <= 31) dayCols.push({ i, day: Number(h) }); });
          if (nikCol < 0 || !dayCols.length) return null;
          // count data rows
          let dataRows = 0;
          for (let r = headerRowIdx + 1; r < rows.length; r++) {
            const row = rows[r] || [];
            const nip = String(row[nikCol] == null ? "" : row[nikCol]).trim();
            const name = nameCol >= 0 ? String(row[nameCol] == null ? "" : row[nameCol]).trim() : "";
            if (!nip) continue;
            const joined = row.join(" ").toLowerCase();
            if (/grand total|rekap|summary/.test(joined)) continue;
            if (nip || name) dataRows++;
          }
          const periodText = rows.slice(0, Math.min(headerRowIdx, 8)).map((r) => (r || []).join(" ")).join(" ");
          const pm = periodText.match(/Periode\s*:\s*(.+?)(?:\s*$)/i) || periodText.match(/(\d{1,2}\s+\w+\s+\d{4}\s*(?:s\/d|sd|-|sampai)\s*\d{1,2}\s+\w+\s+\d{4})/i);
          return { headerRowIdx, nikCol, nameCol, dayCols, dataRows, period: pm ? (pm[1] || pm[0]).trim() : "" };
        };

        root.querySelector("#dl-att-template-matrix").onclick = () => {
          const now = new Date();
          const y = now.getFullYear();
          const m = now.getMonth(); // current month
          const first = new Date(y, m, 1);
          const last = new Date(y, m + 1, 0);
          const days = [];
          for (let d = 1; d <= last.getDate(); d++) days.push(d);
          const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
          const monthName = first.toLocaleString("en-US", { month: "long" });
          const monthNameId = ["January","February","March","April","May","June","July","August","September","October","November","December"][m];
          const period = `Periode: 01 ${monthNameId} ${y} s/d ${U.pad(last.getDate())} ${monthNameId} ${y}`;
          const header1 = ["No", "NIK", "Nama Karyawan", "Divisi"].concat(days).concat(["H","A","I","S","W","D","C","L","U. Makan","U. Trans"]);
          const header2 = ["", "", "", ""].concat(days.map((d) => dayNames[new Date(y, m, d).getDay()])).concat(["","","","","","","","","",""]);
          const rows = [
            [store.db.settings.company || "PT SUMBER KITA INDAH"],
            ["LAPORAN ABSENSI & KEHADIRAN KARYAWAN"],
            [period],
            ["Tanggal Cetak: " + U.fmtDateFull(U.todayISO())],
            ["Keterangan: H=Hadir, A=Alpa, I=Izin, S=Sakit, W=WFH, D=Dinas, C=Cuti, L=Lembur, -=Libur/Weekend"],
            header1,
            header2,
          ];
          const emps = store.db.employees.filter((e) => e.status !== "Resign" && e.status !== "PHK").slice(0, 15);
          emps.forEach((e, idx) => {
            const cells = [idx + 1, e.nip, e.name, store.deptName(e.departmentId)];
            days.forEach((d) => {
              const dow = new Date(y, m, d).getDay();
              cells.push((dow === 0 || dow === 6) ? "-" : ""); // weekend/libur, hari kerja kosong utk diisi
            });
            // summary placeholders + meal/transport
            cells.push("","","","","","","","", e.mealPerDay || 0, e.transportPerDay || 0);
            rows.push(cells);
          });
          const widths = [5, 14, 28, 18].concat(days.map(() => 4)).concat([4,4,4,4,4,4,4,4,10,10]);
          U.downloadXlsx("Template-Absensi-Matriks-NusaHR", [{ name: "Laporan Absensi", rows, widths }]);
        };

        root.querySelector("#dl-att-template-flat").onclick = () => {
          U.downloadXlsx("Template-Absensi-Tabel-NusaHR", [{
            name: "Absensi",
            rows: [
              ["NIP", "Nama", "Tanggal", "Status", "Jam Masuk", "Jam Keluar", "Lembur (jam)", "Catatan"],
              ["G052612", "Adji Kurniawan", U.todayISO(), "Hadir", "08:00", "17:00", 0, ""],
            ],
            widths: [14, 24, 14, 12, 12, 12, 12, 26],
          }]);
        };

        fileInput.onchange = async () => {
          payload = null; run.disabled = true; preview.innerHTML = "";
          const f = fileInput.files[0];
          if (!f) return;
          if (/\.xls$/i.test(f.name)) {
            preview.innerHTML = `<div class="badge badge-warn">Format .xls lama belum didukung. Simpan ulang sebagai .xlsx atau CSV UTF-8.</div>`;
            return;
          }
          try {
            const rawRows = /\.(xlsx|xlsm)$/i.test(f.name) ? await U.readXlsx(f) : U.parseCSV(await U.readFile(f));
            if (!rawRows || rawRows.length < 2) { preview.innerHTML = `<div class="badge badge-danger">File kosong atau tidak memiliki data.</div>`; return; }

            const matrix = detectMatrix(rawRows);
            if (matrix) {
              payload = { kind: "matrix", rawRows, meta: matrix };
              const header = rawRows[matrix.headerRowIdx] || [];
              const sampleRows = [];
              for (let r = matrix.headerRowIdx + 1; r < rawRows.length && sampleRows.length < 6; r++) {
                const row = rawRows[r] || [];
                const nip = String(row[matrix.nikCol] == null ? "" : row[matrix.nikCol]).trim();
                if (nip) sampleRows.push(row);
              }
              const cols = [matrix.nikCol, matrix.nameCol, ...matrix.dayCols.slice(0, 6).map((d) => d.i)].filter((i) => i >= 0);
              preview.innerHTML = `<div class="between mb-8"><strong class="small">Format matriks terdeteksi</strong><span class="badge badge-success">${matrix.dataRows} karyawan · ${matrix.dayCols.length} kolom tanggal</span></div>
                ${matrix.period ? `<div class="tiny muted mb-8">${U.esc(matrix.period)}</div>` : ""}
                <div class="table-wrap" style="max-height:240px;border:1px solid var(--line);border-radius:10px"><table class="table compact"><thead><tr>${cols.map((i) => `<th>${U.esc(header[i] || "")}</th>`).join("")}${matrix.dayCols.length > 6 ? `<th>...</th>` : ""}</tr></thead>
                <tbody>${sampleRows.map((r) => `<tr>${cols.map((i) => `<td>${U.esc(r[i] == null ? "" : r[i])}</td>`).join("")}${matrix.dayCols.length > 6 ? `<td class="tiny muted">+${matrix.dayCols.length - 6} hari</td>` : ""}</tr>`).join("")}</tbody></table></div>`;
              run.disabled = false;
              return;
            }

            // flat table
            const headers = (rawRows[0] || []).map((h) => String(h === null || h === undefined ? "" : h).trim());
            const objects = rawRows.slice(1).map((r) => { const o = {}; headers.forEach((h, i) => { if (h) o[h] = r[i] === undefined || r[i] === null ? "" : r[i]; }); return o; }).filter((o) => Object.values(o).some((v) => String(v).trim() !== ""));
            payload = { kind: "flat", rawRows, objects };
            preview.innerHTML = `<div class="between mb-8"><strong class="small">Format tabel terdeteksi</strong><span class="badge badge-info">${objects.length} baris · ${headers.filter(Boolean).length} kolom</span></div>
              <div class="table-wrap" style="max-height:240px;border:1px solid var(--line);border-radius:10px"><table class="table compact"><thead><tr>${headers.slice(0, 8).map((h) => `<th>${U.esc(h)}</th>`).join("")}</tr></thead>
              <tbody>${objects.slice(0, 6).map((r) => `<tr>${headers.slice(0, 8).map((h) => `<td>${U.esc(r[h])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
            run.disabled = false;
          } catch (e) {
            preview.innerHTML = `<div class="badge badge-danger">Gagal membaca file: ${U.esc(e.message)}</div>`;
          }
        };

        run.onclick = () => {
          if (!payload) return;
          const mode = root.querySelector("#att-import-mode").value;
          const result = store.importAttendance(payload.kind === "matrix" ? payload.rawRows : payload.objects, mode);
          close();
          UI.modal({
            title: "Hasil Import Absensi",
            size: "sm",
            body: `<div class="row wrap" style="gap:8px;margin-bottom:12px">
                ${UI.badge(result.added + " ditambahkan", "success")}
                ${UI.badge(result.updated + " diperbarui", "info")}
                ${UI.badge(result.errors.length + " catatan", result.errors.length ? "warn" : "muted")}
              </div>
              ${result.errors.length ? `<div class="card" style="max-height:220px;overflow:auto;background:var(--surface-2);box-shadow:none"><div class="card-body" style="padding:12px"><ul style="padding-left:18px;color:var(--muted);font-size:12px;line-height:1.7">${result.errors.slice(0, 80).map((e) => `<li>${U.esc(e)}</li>`).join("")}</ul></div></div>` : `<p class="small muted">Semua baris berhasil diproses.</p>`}`,
            footer: `<button class="btn" data-close>Tutup</button>`,
          });
          UI.toast(`Import absensi selesai: ${result.added} ditambahkan, ${result.updated} diperbarui.`, result.errors.length ? "warn" : "success");
          if (result.added || result.updated) HR.app.refresh();
        };
      },
    });
  }

  /* ================= LEAVES ================= */
  function leavesTab() {
    const list = store.db.leaves.slice().sort((a, b) => (a.status === "Menunggu" ? -1 : 1) - (b.status === "Menunggu" ? -1 : 1) || String(b.requestedAt).localeCompare(String(a.requestedAt)));
    const pending = list.filter((l) => l.status === "Menunggu").length;
    const approved = list.filter((l) => l.status === "Disetujui").length;
    const rejected = list.filter((l) => l.status === "Ditolak").length;
    return `
      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Menunggu Persetujuan</div><div class="kpi-value">${pending}</div></div><div class="kpi-ic warn">${HR.icon("clock", 19)}</div></div><div class="kpi-sub">Perlu tindakan atasan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Disetujui</div><div class="kpi-value">${approved}</div></div><div class="kpi-ic success">${HR.icon("checkCircle", 19)}</div></div><div class="kpi-sub">Pengajuan disetujui</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Ditolak</div><div class="kpi-value">${rejected}</div></div><div class="kpi-ic danger">${HR.icon("xCircle", 19)}</div></div><div class="kpi-sub">Pengajuan ditolak</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Pengajuan</div><div class="kpi-value">${list.length}</div></div><div class="kpi-ic info">${HR.icon("calendar", 19)}</div></div><div class="kpi-sub">Tahun ${new Date().getFullYear()}</div></div>
      </div>
      <div class="card">
        <div class="tbl-toolbar"><div class="section-title" style="margin:0"><div><h3 style="font-size:14px">Pengajuan Cuti & Izin</h3><p>Riwayat dan persetujuan pengajuan</p></div></div><button class="btn sm" id="lv-add" style="margin-left:auto">${HR.icon("plus", 14)} Ajukan</button></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Karyawan</th><th>Jenis</th><th>Periode</th><th class="right">Hari</th><th>Alasan</th><th>Status</th><th>Disetujui</th><th class="right">Aksi</th></tr></thead>
          <tbody>${list.length ? list.map((l) => {
            const e = store.employee(l.employeeId) || {};
            return `<tr><td><div class="person">${U.avatar(e.name, 32)}<div class="person-meta"><strong>${U.esc(e.name || "-")}</strong><span>${U.esc(store.deptName(e.departmentId))}</span></div></div></td>
              <td>${U.esc(l.type)}</td><td class="nowrap tiny">${U.fmtDate(l.startDate, "short")} — ${U.fmtDate(l.endDate, "short")}</td><td class="right">${l.days}</td>
              <td class="tiny muted" style="max-width:220px">${U.esc(U.truncate(l.reason, 44))}</td><td>${UI.statusBadge(l.status)}</td>
              <td class="tiny">${l.approvedBy ? U.esc(store.employeeName(l.approvedBy)) : "—"}${l.approvedAt ? `<div class="muted">${U.fmtDate(l.approvedAt.slice(0, 10), "short")}</div>` : ""}</td>
              <td class="right"><div class="tbl-actions">
                ${l.status === "Menunggu" && canApprove() ? `<button class="icon-btn" title="Setujui" data-lv-approve="${l.id}" style="color:var(--success)">${HR.icon("check", 16)}</button><button class="icon-btn danger" title="Tolak" data-lv-reject="${l.id}">${HR.icon("x", 16)}</button>` : ""}
                ${store.can("settings.manage") ? `<button class="icon-btn" title="Hapus" data-lv-del="${l.id}">${HR.icon("trash", 15)}</button>` : ""}
              </div></td></tr>`;
          }).join("") : `<tr><td colspan="8">${UI.empty({ icon: "calendar", title: "Belum ada pengajuan" })}</td></tr>`}</tbody>
        </table></div>
      </div>`;
  }

  function openLeaveForm(presetEmp) {
    const self = store.currentEmployee();
    const empOptions = store.db.employees.filter((e) => e.status !== "Resign").map((e) => ({ value: e.id, label: `${e.name} — ${store.deptName(e.departmentId)}` }));
    const selected = presetEmp || (store.isEmployee() && self ? self.id : "");
    UI.modal({
      title: "Ajukan Cuti / Izin",
      subtitle: "Pengajuan akan berstatus menunggu hingga disetujui atasan.",
      size: "md",
      body: `<div class="form-grid">
        <label class="field span-2"><span class="field-label">Karyawan *</span><select class="input select" id="lv-emp" ${store.isEmployee() ? "disabled" : ""}>${empOptions.map((o) => `<option value="${o.value}" ${o.value === selected ? "selected" : ""}>${U.esc(o.label)}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Jenis pengajuan</span><select class="input select" id="lv-type">${["Cuti Tahunan", "Izin Sakit", "Izin", "Cuti Melahirkan", "Cuti Menikah"].map((x) => `<option>${x}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Durasi</span><div class="input" style="display:flex;align-items:center" id="lv-days">0 hari</div></label>
        <label class="field"><span class="field-label">Tanggal mulai *</span><input class="input" type="date" id="lv-start" value="${U.todayISO()}" /></label>
        <label class="field"><span class="field-label">Tanggal selesai *</span><input class="input" type="date" id="lv-end" value="${U.todayISO()}" /></label>
        <label class="field span-2"><span class="field-label">Alasan / keterangan</span><textarea class="input textarea" id="lv-reason" placeholder="Jelaskan alasan pengajuan…"></textarea></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="lv-save">${HR.icon("send", 15)} Kirim Pengajuan</button>`,
      onMount: (root, close) => {
        const start = root.querySelector("#lv-start");
        const end = root.querySelector("#lv-end");
        const daysEl = root.querySelector("#lv-days");
        const calc = () => {
          if (!start.value || !end.value) return (daysEl.textContent = "0 hari");
          const dates = U.rangeDates(start.value, end.value).filter((d) => !U.isWeekend(d));
          daysEl.textContent = `${dates.length} hari kerja`;
        };
        start.onchange = calc; end.onchange = calc; calc();
        root.querySelector("#lv-save").onclick = () => {
          const empId = root.querySelector("#lv-emp").value;
          const s = start.value, e = end.value;
          if (!empId) return UI.toast("Pilih karyawan.", "danger");
          if (!s || !e || e < s) return UI.toast("Rentang tanggal tidak valid.", "danger");
          const days = U.rangeDates(s, e).filter((d) => !U.isWeekend(d)).length;
          const reason = root.querySelector("#lv-reason").value.trim();
          if (!reason) return UI.toast("Alasan wajib diisi.", "danger");
          store.db.leaves.push({
            id: U.uid("lv"), employeeId: empId, type: root.querySelector("#lv-type").value,
            startDate: s, endDate: e, days: Math.max(1, days), reason, status: "Menunggu",
            requestedAt: new Date().toISOString(), approvedBy: null, approvedAt: null, note: "",
          });
          store.save();
          store.log("Cuti", `Pengajuan ${root.querySelector("#lv-type").value} oleh ${store.employeeName(empId)} (${days} hari).`);
          close(); UI.toast("Pengajuan berhasil dikirim.", "success"); HR.app.refresh();
        };
      },
    });
  }

  function approveLeave(id, status) {
    UI.confirm({
      title: status === "Disetujui" ? "Setujui pengajuan?" : "Tolak pengajuan?",
      message: status === "Disetujui" ? "Pengajuan akan disetujui dan tercatat pada rekap cuti." : "Pengajuan akan ditolak.",
      confirmText: status === "Disetujui" ? "Setujui" : "Tolak",
      danger: status !== "Disetujui",
    }).then((ok) => {
      if (!ok) return;
      const l = store.db.leaves.find((x) => x.id === id);
      if (!l) return;
      l.status = status; l.approvedBy = (store.currentEmployee() || {}).id || null; l.approvedAt = new Date().toISOString();
      store.save();
      store.log("Approval", `${status} ${l.type} — ${store.employeeName(l.employeeId)}.`);
      UI.toast(`Pengajuan ${status.toLowerCase()}.`, status === "Disetujui" ? "success" : "info");
      HR.app.refresh();
    });
  }

  function deleteLeave(id) {
    UI.confirm({ title: "Hapus pengajuan?", message: "Riwayat pengajuan akan dihapus permanen.", danger: true, confirmText: "Hapus" }).then((ok) => {
      if (!ok) return;
      store.db.leaves = store.db.leaves.filter((l) => l.id !== id);
      store.save(); UI.toast("Pengajuan dihapus.", "success"); HR.app.refresh();
    });
  }

  /* ================= EMPLOYEE SELF ================= */
  function renderSelf() {
    const emp = store.currentEmployee();
    if (!emp) return `<div class="card"><div class="empty"><h4>Profil tidak ditemukan</h4></div></div>`;
    const today = U.todayISO();
    const rec = store.todayRecord(emp.id);
    const month = U.monthKey(today);
    const sum = store.attendanceSummary(emp.id, month);
    const leave = store.leaveBalance(emp.id);
    const history = store.attendanceOf(emp.id, month).slice().sort((a, b) => b.date.localeCompare(a.date));
    const myLeaves = store.db.leaves.filter((l) => l.employeeId === emp.id).sort((a, b) => String(b.requestedAt).localeCompare(String(a.requestedAt)));

    return `
      ${UI.pageHeader({
        title: "Absensi Saya",
        subtitle: "Catat kehadiran harian, pantau rekap, dan ajukan cuti atau izin.",
        actions: `<button class="btn" id="self-leave">${HR.icon("calendar", 16)} Ajukan Cuti</button>`,
      })}
      <div class="grid split mb-16">
        <div class="card">
          <div class="card-head"><h3>Absensi Hari Ini</h3><span class="badge badge-${rec && rec.clockIn ? "success" : "muted"}">${rec && rec.clockIn ? "Sudah absen masuk" : "Belum absen"}</span></div>
          <div class="card-body">
            <div class="clock-card">
              <div class="clock-grid">
                <div>
                  <div class="clock-date">${U.fmtDateFull(today)}</div>
                  <div class="clock-time" id="live-clock">--:--:--</div>
                  <div class="mt-8"><span class="clock-status">${HR.icon("mapPin", 13)} Kantor Pusat — Jakarta</span></div>
                </div>
                <div class="right">
                  <div style="font-size:11px;color:#9fb0cf;margin-bottom:4px">Masuk</div><div style="font-size:20px;font-weight:700">${rec && rec.clockIn ? rec.clockIn : "--:--"}</div>
                  <div style="font-size:11px;color:#9fb0cf;margin:8px 0 4px">Keluar</div><div style="font-size:20px;font-weight:700">${rec && rec.clockOut ? rec.clockOut : "--:--"}</div>
                </div>
              </div>
              <div class="clock-actions">
                <button class="btn white" id="self-in" ${rec && rec.clockIn ? "disabled" : ""}>${HR.icon("checkCircle", 16)} Absen Masuk</button>
                <button class="btn ghost" id="self-out" ${!rec || !rec.clockIn || rec.clockOut ? "disabled" : ""}>${HR.icon("logout", 16)} Absen Keluar</button>
              </div>
            </div>
            <div class="row between mt-16">
              <span class="tiny muted">Jadwal kerja: ${U.esc(store.db.settings.workStart)} — ${U.esc(store.db.settings.workEnd)}</span>
              <span class="tiny muted">Toleransi ${store.db.settings.lateTolerance} menit</span>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Rekap ${U.monthLabel(month)}</h3></div>
          <div class="card-body">
            <div class="row" style="gap:18px;align-items:center">
              ${UI.ring(sum.rate, 108, "#4f46e5", "Kehadiran")}
              <div class="grow">
                ${Object.keys(TONES).map((s) => `<div class="row between tiny mb-4"><span class="muted">${s}</span><b>${sum[s]}</b></div>`).join("")}
              </div>
            </div>
            <div class="divider"></div>
            <div class="between"><div><div class="tiny muted">Sisa cuti tahunan</div><div class="strong">${leave.remaining} dari ${leave.quota} hari</div></div><span class="badge badge-brand">${leave.used} hari terpakai</span></div>
            <div class="mt-8">${UI.progress((leave.used / leave.quota) * 100, "brand")}</div>
          </div>
        </div>
      </div>

      <div class="card mb-16">
        <div class="tbl-toolbar"><div class="section-title" style="margin:0"><div><h3 style="font-size:14px">Riwayat Absensi</h3><p>${U.monthLabel(month)}</p></div></div><span class="badge badge-info" style="margin-left:auto">${history.length} catatan</span></div>
        <div class="table-wrap"><table class="table compact">
          <thead><tr><th>Tanggal</th><th>Hari</th><th>Jam Masuk</th><th>Jam Keluar</th><th>Status</th><th>Lembur</th><th>Catatan</th></tr></thead>
          <tbody>${history.length ? history.map((a) => `<tr><td class="strong">${U.fmtDate(a.date, "short")}</td><td class="tiny">${U.DAYS[U.parseISO(a.date).getDay()]}</td><td>${a.clockIn || "—"}</td><td>${a.clockOut || "—"}</td><td>${UI.statusBadge(a.status)}</td><td>${a.overtimeHours ? a.overtimeHours + " jam" : "—"}</td><td class="tiny muted">${U.esc(a.note || "—")}</td></tr>`).join("") : `<tr><td colspan="7">${UI.empty({ icon: "calendar", title: "Belum ada riwayat bulan ini" })}</td></tr>`}</tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="tbl-toolbar"><div class="section-title" style="margin:0"><div><h3 style="font-size:14px">Pengajuan Cuti & Izin</h3><p>Riwayat pengajuan Anda</p></div></div><button class="btn sm ghost" id="self-leave2" style="margin-left:auto">${HR.icon("plus", 14)} Ajukan</button></div>
        <div class="table-wrap"><table class="table compact">
          <thead><tr><th>Jenis</th><th>Periode</th><th class="right">Hari</th><th>Alasan</th><th>Status</th><th>Catatan Atasan</th></tr></thead>
          <tbody>${myLeaves.length ? myLeaves.map((l) => `<tr><td class="strong">${U.esc(l.type)}</td><td class="tiny nowrap">${U.fmtDate(l.startDate, "short")} — ${U.fmtDate(l.endDate, "short")}</td><td class="right">${l.days}</td><td class="tiny">${U.esc(U.truncate(l.reason, 36))}</td><td>${UI.statusBadge(l.status)}</td><td class="tiny muted">${U.esc(l.note || "—")}</td></tr>`).join("") : `<tr><td colspan="6">${UI.empty({ icon: "calendar", title: "Belum ada pengajuan", text: "Ajukan cuti atau izin melalui tombol di atas." })}</td></tr>`}</tbody>
        </table></div>
      </div>`;
  }

  function mountSelf(root) {
    const emp = store.currentEmployee();
    if (!emp) return;
    const tick = () => {
      const el = document.getElementById("live-clock");
      if (!el) { clearInterval(HR._clockTimer); return; }
      const d = new Date();
      el.textContent = `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}:${U.pad(d.getSeconds())}`;
    };
    clearInterval(HR._clockTimer);
    tick();
    HR._clockTimer = setInterval(tick, 1000);
    const inBtn = root.querySelector("#self-in");
    if (inBtn) inBtn.onclick = () => { const r = store.clockIn(emp.id); if (!r.ok) return UI.toast(r.error, "danger"); UI.toast(`Absen masuk pukul ${r.record.clockIn}.`, "success"); HR.app.refresh(); };
    const outBtn = root.querySelector("#self-out");
    if (outBtn) outBtn.onclick = () => { const r = store.clockOut(emp.id); if (!r.ok) return UI.toast(r.error, "danger"); UI.toast(`Absen keluar pukul ${r.record.clockOut}.`, "success"); HR.app.refresh(); };
    const lv = root.querySelector("#self-leave");
    if (lv) lv.onclick = () => openLeaveForm(emp.id);
    const lv2 = root.querySelector("#self-leave2");
    if (lv2) lv2.onclick = () => openLeaveForm(emp.id);
  }
})();
