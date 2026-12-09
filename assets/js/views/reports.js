/* =========================================================
   NusaHR — Reports & Recaps
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const REPORTS = [
    { id: "employees", label: "Data Karyawan", icon: "users", desc: "Profil & status kepegawaian" },
    { id: "attendance", label: "Rekap Absensi", icon: "calendarCheck", desc: "Kehadiran bulanan per karyawan" },
    { id: "payroll", label: "Rekap Payroll", icon: "wallet", desc: "Rincian gaji per periode" },
    { id: "training", label: "Rekap Training", icon: "graduation", desc: "Program & partisipasi pelatihan" },
    { id: "documents", label: "Rekap Dokumen", icon: "folder", desc: "Arsip & masa berlaku" },
    { id: "leaves", label: "Rekap Cuti", icon: "calendar", desc: "Cuti & izin karyawan" },
    { id: "turnover", label: "Turnover", icon: "trendingUp", desc: "Masuk & keluar karyawan" },
  ];

  const state = (HR.viewState.reports = Object.assign(
    { type: "employees", dept: "", month: U.monthKey(U.todayISO()), period: "", year: String(new Date().getFullYear()), category: "" },
    HR.viewState.reports || {}
  ));

  const view = (HR.views.reports = {
    title: "Laporan & Rekap",
    render() {
      if (!state.period && store.db.payrolls.length) {
        state.period = store.db.payrolls.slice().sort((a, b) => b.period.localeCompare(a.period))[0].period;
      }
      const data = buildReport();
      return `
      ${UI.pageHeader({
        title: "Laporan & Rekap",
        subtitle: "Hasilkan laporan SDM siap cetak dan ekspor data ke Excel untuk analisis lebih lanjut.",
        actions: `<button class="btn ghost" id="rep-export">${HR.icon("download", 16)} Export Excel</button><button class="btn" id="rep-print">${HR.icon("printer", 16)} Cetak Laporan</button>`,
      })}
      <div class="settings-layout">
        <div class="settings-nav" id="rep-nav">
          ${REPORTS.map((r) => `<button data-rep="${r.id}" class="${state.type === r.id ? "active" : ""}" style="align-items:flex-start;padding:10px">
            <span style="margin-top:2px">${HR.icon(r.icon, 16)}</span>
            <span><b style="display:block;font-size:12px">${r.label}</b><span class="tiny muted" style="font-weight:400">${r.desc}</span></span>
          </button>`).join("")}
        </div>
        <div class="settings-panel">
          <div class="card">
            <div class="tbl-toolbar">
              ${filterFields()}
              <span class="tiny muted" style="margin-left:auto">${data.rows.length} baris</span>
            </div>
            <div class="card-body">
              <div class="between mb-16 wrap">
                <div>
                  <div class="eyebrow">${U.esc(data.eyebrow || "Laporan")}</div>
                  <h2 style="font-size:19px">${U.esc(data.title)}</h2>
                  <p class="small muted">${U.esc(data.subtitle)}</p>
                </div>
                <div class="row" style="gap:14px">${(data.summary || []).map((s) => `<div class="right"><div class="tiny muted">${U.esc(s.label)}</div><div class="strong" style="font-size:16px">${U.esc(s.value)}</div></div>`).join("")}</div>
              </div>
              ${data.rows.length ? `<div class="table-wrap" style="border:1px solid var(--line);border-radius:10px">
                <table class="table compact"><thead><tr>${data.head.map((h, i) => `<th class="${data.align && data.align[i] === "right" ? "right" : ""}">${U.esc(h)}</th>`).join("")}</tr></thead>
                <tbody>${data.rows.map((r) => `<tr>${r.map((c, i) => `<td class="${data.align && data.align[i] === "right" ? "right num" : ""}">${c === null || c === undefined ? "" : c}</td>`).join("")}</tr>`).join("")}</tbody>
                ${data.foot ? `<tfoot><tr>${data.foot.map((c, i) => `<td class="${data.align && data.align[i] === "right" ? "right num" : ""} strong">${c}</td>`).join("")}</tr></tfoot>` : ""}
                </table></div>` : UI.empty({ icon: "chart", title: "Tidak ada data untuk filter ini", text: "Ubah periode atau filter untuk melihat data." })}
            </div>
          </div>
          <div class="card"><div class="card-body" style="padding:12px 18px"><div class="row tiny muted" style="gap:8px">${HR.icon("info", 14)} Laporan mengikuti hak akses peran Anda. Gunakan tombol cetak untuk menghasilkan dokumen A4 dengan kop perusahaan.</div></div></div>
        </div>
      </div>`;
    },

    mount(root) {
      U.$$("[data-rep]", root).forEach((b) => b.onclick = () => { state.type = b.dataset.rep; HR.app.refresh(); });
      bindFilters(root);
      const pr = root.querySelector("#rep-print");
      if (pr) pr.onclick = printReport;
      const ex = root.querySelector("#rep-export");
      if (ex) ex.onclick = exportReport;
    },
  });

  function filterFields() {
    let html = "";
    if (["employees", "attendance"].includes(state.type)) {
      html += `<select class="input select" id="rf-dept"><option value="">Semua Departemen</option>${store.db.departments.map((d) => `<option value="${d.id}" ${state.dept === d.id ? "selected" : ""}>${U.esc(d.name)}</option>`).join("")}</select>`;
    }
    if (state.type === "attendance" || state.type === "training") {
      html += `<input type="month" class="input" id="rf-month" value="${state.month}" style="width:150px" />`;
    }
    if (state.type === "payroll") {
      html += `<select class="input select" id="rf-period">${store.db.payrolls.slice().sort((a, b) => b.period.localeCompare(a.period)).map((r) => `<option value="${r.period}" ${state.period === r.period ? "selected" : ""}>${U.monthLabel(r.period)}</option>`).join("")}</select>`;
    }
    if (state.type === "documents") {
      html += `<select class="input select" id="rf-cat"><option value="">Semua Kategori</option>${["KTP", "NPWP", "Kontrak Kerja", "Ijazah", "Sertifikat", "BPJS", "Lainnya"].map((c) => `<option ${state.category === c ? "selected" : ""}>${c}</option>`).join("")}</select>`;
    }
    if (state.type === "turnover" || state.type === "leaves") {
      html += `<select class="input select" id="rf-year">${[2024, 2025, 2026, 2027].map((y) => `<option ${String(y) === state.year ? "selected" : ""}>${y}</option>`).join("")}</select>`;
    }
    if (state.type === "employees") {
      html += `<button class="btn sm ghost" id="rf-reset">${HR.icon("refresh", 14)} Reset</button>`;
    }
    return html || `<span class="chip">Semua data</span>`;
  }

  function bindFilters(root) {
    const map = [
      ["#rf-dept", "dept"], ["#rf-month", "month"], ["#rf-period", "period"], ["#rf-cat", "category"], ["#rf-year", "year"],
    ];
    map.forEach(([sel, key]) => {
      const el = root.querySelector(sel);
      if (el) el.onchange = () => { state[key] = el.value; HR.app.refresh(); };
    });
    const reset = root.querySelector("#rf-reset");
    if (reset) reset.onclick = () => { state.dept = ""; HR.app.refresh(); };
  }

  function buildReport() {
    const deptName = state.dept ? store.deptName(state.dept) : "Seluruh Departemen";
    if (state.type === "employees") {
      let list = store.db.employees.filter((e) => !state.dept || e.departmentId === state.dept);
      list = U.sortBy(list, (e) => e.name);
      const head = ["NIP", "Nama", "Departemen", "Jabatan", "Agama", "Status", "Masuk", "Masa Kerja", "Gaji Pokok"];
      const rows = list.map((e) => [U.esc(e.nip), `<b>${U.esc(e.name)}</b>`, U.esc(store.deptName(e.departmentId)), U.esc(store.posName(e.positionId)), U.esc(e.religion || "-"), UI.statusBadge(e.status), U.fmtDate(e.joinDate, "short"), U.tenure(e.joinDate, e.endDate), U.money(e.basicSalary)]);
      return {
        title: "Laporan Data Karyawan", subtitle: `${deptName} · Dicetak ${U.fmtDate(U.todayISO())}`, eyebrow: "Kepegawaian",
        summary: [{ label: "Total", value: list.length }, { label: "Aktif", value: list.filter((e) => e.status !== "Resign").length }, { label: "Tetap", value: list.filter((e) => e.status === "Tetap").length }],
        head, rows, align: ["left", "left", "left", "left", "left", "left", "left", "left", "right"],
      };
    }
    if (state.type === "attendance") {
      const list = store.activeEmployees().filter((e) => !state.dept || e.departmentId === state.dept).sort((a, b) => a.name.localeCompare(b.name));
      const rows = [], totals = { H: 0, T: 0, I: 0, S: 0, C: 0, A: 0, total: 0 };
      list.forEach((e) => {
        const s = store.attendanceSummary(e.id, state.month);
        ["H", "T", "I", "S", "C", "A"].forEach((k, i) => (totals[k] += [s.Hadir, s.Terlambat, s.Izin, s.Sakit, s.Cuti, s.Alpha][i]));
        totals.total += s.total;
        rows.push([U.esc(e.nip), `<b>${U.esc(e.name)}</b>`, U.esc(store.deptName(e.departmentId)), s.Hadir, s.Terlambat, s.Izin, s.Sakit, s.Cuti, s.Alpha, s.total, s.rate + "%"]);
      });
      const head = ["NIP", "Nama", "Departemen", "H", "T", "I", "S", "C", "A", "Total", "%"];
      return {
        title: `Rekap Absensi ${U.monthLabel(state.month)}`, subtitle: `${deptName} · ${U.workdaysInMonth(state.month)} hari kerja`, eyebrow: "Kehadiran",
        summary: [{ label: "Karyawan", value: list.length }, { label: "Hadir", value: totals.H }, { label: "Alpha", value: totals.A }],
        head, rows, align: ["left", "left", "left", "right", "right", "right", "right", "right", "right", "right", "right"],
        foot: ["", "TOTAL", "", totals.H, totals.T, totals.I, totals.S, totals.C, totals.A, totals.total, totals.total ? Math.round(((totals.H + totals.T) / totals.total) * 100) + "%" : "0%"],
      };
    }
    if (state.type === "payroll") {
      const run = store.payroll(state.period);
      if (!run) return { title: "Rekap Payroll", subtitle: "Belum ada data payroll", eyebrow: "Penggajian", head: [], rows: [] };
      const t = HR.payrollTotals(run);
      const rows = run.items.slice().sort((a, b) => store.employeeName(a.employeeId).localeCompare(store.employeeName(b.employeeId))).map((i) => {
        const e = store.employee(i.employeeId) || {};
        return [U.esc(e.nip || "-"), `<b>${U.esc(e.name || "-")}</b>`, U.esc(store.deptName(e.departmentId)), U.money(i.gross), U.money(i.totalDeduction), U.money(i.pph21), U.money(i.net)];
      });
      return {
        title: `Rekap Payroll ${U.monthLabel(run.period)}`, subtitle: `Status: ${run.status} · ${run.items.length} karyawan`, eyebrow: "Penggajian",
        summary: [{ label: "Bruto", value: U.moneyShort(t.gross) }, { label: "Potongan", value: U.moneyShort(t.deductions) }, { label: "Net", value: U.moneyShort(t.net) }],
        head: ["NIP", "Nama", "Departemen", "Bruto", "Potongan", "PPh 21", "Take Home Pay"],
        rows, align: ["left", "left", "left", "right", "right", "right", "right"],
        foot: ["", "TOTAL", "", U.money(t.gross), U.money(t.deductions), U.money(t.tax), U.money(t.net)],
      };
    }
    if (state.type === "training") {
      const list = store.db.trainings.filter((t) => U.monthKey(t.startDate) === state.month);
      const rows = list.map((t) => [U.esc(t.code), `<b>${U.esc(t.title)}</b>`, U.esc(t.category), U.esc(t.trainer), U.fmtDate(t.startDate, "short"), store.db.participants.filter((p) => p.trainingId === t.id).length, UI.badge(t.status, U.statusTone(t.status)), U.money(t.cost)]);
      return {
        title: `Rekap Training ${U.monthLabel(state.month)}`, subtitle: `${list.length} program pelatihan`, eyebrow: "Pengembangan SDM",
        summary: [{ label: "Program", value: list.length }, { label: "Peserta", value: U.sum(list, (t) => store.db.participants.filter((p) => p.trainingId === t.id).length) }, { label: "Biaya", value: U.moneyShort(U.sum(list, (t) => t.cost)) }],
        head: ["Kode", "Program", "Kategori", "Trainer", "Mulai", "Peserta", "Status", "Biaya"], rows, align: ["left", "left", "left", "left", "left", "right", "left", "right"],
      };
    }
    if (state.type === "documents") {
      let list = store.db.documents.slice().filter((d) => !state.category || d.category === state.category);
      list = U.sortBy(list, (d) => d.name);
      const rows = list.map((d) => {
        const days = d.expiryDate ? U.diffDays(U.todayISO(), d.expiryDate) : null;
        const st = days === null ? "Seumur hidup" : days < 0 ? "Kedaluwarsa" : days <= 60 ? "Segera berakhir" : "Berlaku";
        return [`<b>${U.esc(U.truncate(d.name, 42))}</b>`, U.esc(store.employeeName(d.employeeId)), U.esc(d.category), d.issuedDate ? U.fmtDate(d.issuedDate, "short") : "—", d.expiryDate ? U.fmtDate(d.expiryDate, "short") : "—", UI.badge(st, days === null ? "muted" : days < 0 ? "danger" : days <= 60 ? "warn" : "success")];
      });
      return {
        title: "Rekap Arsip Dokumen", subtitle: state.category ? "Kategori: " + state.category : "Seluruh kategori dokumen", eyebrow: "Arsip",
        summary: [{ label: "Dokumen", value: list.length }, { label: "Kedaluwarsa", value: list.filter((d) => d.expiryDate && U.diffDays(U.todayISO(), d.expiryDate) < 0).length }],
        head: ["Dokumen", "Karyawan", "Kategori", "Terbit", "Berlaku s/d", "Status"], rows,
      };
    }
    if (state.type === "leaves") {
      const list = store.db.leaves.filter((l) => String(l.startDate).slice(0, 4) === state.year).sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
      const rows = list.map((l) => [`<b>${U.esc(store.employeeName(l.employeeId))}</b>`, U.esc(l.type), U.fmtDate(l.startDate, "short"), U.fmtDate(l.endDate, "short"), l.days, U.esc(U.truncate(l.reason, 34)), UI.statusBadge(l.status)]);
      return {
        title: `Rekap Cuti & Izin ${state.year}`, subtitle: `${list.length} pengajuan`, eyebrow: "Cuti",
        summary: [{ label: "Pengajuan", value: list.length }, { label: "Disetujui", value: list.filter((l) => l.status === "Disetujui").length }, { label: "Hari", value: U.sum(list.filter((l) => l.status === "Disetujui"), (l) => l.days) }],
        head: ["Karyawan", "Jenis", "Mulai", "Selesai", "Hari", "Alasan", "Status"], rows, align: ["left", "left", "left", "left", "right", "left", "left"],
      };
    }
    if (state.type === "turnover") {
      const year = state.year;
      const joined = store.db.employees.filter((e) => String(e.joinDate).slice(0, 4) === year);
      const exited = store.db.employees.filter((e) => e.endDate && String(e.endDate).slice(0, 4) === year);
      const rows = store.db.employees
        .filter((e) => String(e.joinDate).slice(0, 4) === year || (e.endDate && String(e.endDate).slice(0, 4) === year))
        .sort((a, b) => String(a.joinDate).localeCompare(String(b.joinDate)))
        .map((e) => [U.esc(e.nip), `<b>${U.esc(e.name)}</b>`, U.esc(store.deptName(e.departmentId)), U.fmtDate(e.joinDate, "short"), e.endDate ? U.fmtDate(e.endDate, "short") : "—", UI.statusBadge(e.status)]);
      return {
        title: `Analisis Turnover ${year}`, subtitle: "Karyawan masuk dan keluar pada tahun berjalan", eyebrow: "Turnover",
        summary: [{ label: "Masuk", value: joined.length }, { label: "Keluar", value: exited.length }, { label: "Net", value: (joined.length - exited.length > 0 ? "+" : "") + (joined.length - exited.length) }],
        head: ["NIP", "Nama", "Departemen", "Tanggal Masuk", "Tanggal Keluar", "Status"], rows,
      };
    }
    return { title: "Laporan", subtitle: "", head: [], rows: [] };
  }

  function printReport() {
    const data = buildReport();
    if (!data.rows.length) return UI.toast("Tidak ada data untuk dicetak.", "warn");
    const html = `${UI.printHeader(data.title, data.subtitle, `<div class="pr-summary">${(data.summary || []).map((s) => `<div>${U.esc(s.label)}<b>${U.esc(s.value)}</b></div>`).join("")}</div>`)}
      <table class="pr-table"><thead><tr>${data.head.map((h, i) => `<th class="${data.align && data.align[i] === "right" ? "num" : ""}">${U.esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${data.rows.map((r) => `<tr>${r.map((c, i) => `<td class="${data.align && data.align[i] === "right" ? "num" : ""}">${c}</td>`).join("")}</tr>`).join("")}</tbody>
      ${data.foot ? `<tfoot><tr>${data.foot.map((c, i) => `<td class="${data.align && data.align[i] === "right" ? "num" : ""}">${c}</td>`).join("")}</tr></tfoot>` : ""}</table>
      <div class="pr-note">Laporan dihasilkan dari ${U.esc(store.db.settings.appName)} pada ${U.fmtDateFull(U.todayISO())}.</div>
      ${UI.printSign("Dibuat oleh", "Disetujui oleh", store.currentEmployee() ? store.currentEmployee().name : "Administrator", store.employeeName("emp_005"))}
      ${UI.printFooter()}`;
    UI.print(html, data.title);
    store.log("Laporan", `Mencetak ${data.title}.`);
  }

  function exportReport() {
    const data = buildReport();
    const rows = [data.head].concat(data.rows.map((r) => r.map((c) => String(c).replace(/<[^>]+>/g, "").trim())));
    if (data.foot) rows.push(data.foot);
    U.downloadXlsx(data.title.replace(/\s+/g, "-"), [{ name: "Laporan", rows, widths: data.head.map((h) => (h.length > 12 ? 26 : 14)) }]);
    UI.toast("Laporan diekspor ke Excel.", "success");
    store.log("Laporan", `Export ${data.title}.`);
  }
})();
