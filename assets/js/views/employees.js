/* =========================================================
   NusaHR — Employees
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const state = (HR.viewState.employees = Object.assign(
    { q: "", dept: "", status: "", type: "", page: 1, perPage: 10 },
    HR.viewState.employees || {}
  ));

  const canManage = () => store.can("employees.manage");

  function filtered() {
    let list = store.allEmployees();
    const q = state.q.trim().toLowerCase();
    if (q) list = list.filter((e) => [e.name, e.nip, e.email, e.phone, e.religion, store.posName(e.positionId), store.deptName(e.departmentId)].join(" ").toLowerCase().includes(q));
    if (state.dept) list = list.filter((e) => e.departmentId === state.dept);
    if (state.status) list = list.filter((e) => e.status === state.status);
    if (state.type) list = list.filter((e) => e.employmentType === state.type);
    return U.sortBy(list, (e) => e.name.toLowerCase(), 1);
  }

  const view = (HR.views.employees = {
    title: "Karyawan",
    render(params) {
      const q = (params && params.query) || {};
      if (q.q && !state._fromQuery) { state.q = q.q; state.page = 1; }
      if (q.status) { state.status = q.status; state.page = 1; }
      state._fromQuery = true;
      const all = filtered();
      const pages = Math.max(1, Math.ceil(all.length / state.perPage));
      if (state.page > pages) state.page = pages;
      const rows = all.slice((state.page - 1) * state.perPage, state.page * state.perPage);
      const total = store.db.employees.length;
      const counts = {
        tetap: store.db.employees.filter((e) => e.status === "Tetap").length,
        kontrak: store.db.employees.filter((e) => e.status === "Kontrak").length,
        resign: store.db.employees.filter((e) => e.status === "Resign" || e.status === "PHK").length,
      };

      return `
      ${UI.pageHeader({
        title: "Manajemen Karyawan",
        subtitle: "Kelola profil, data kepegawaian, dan riwayat seluruh karyawan dalam satu tempat.",
        actions: `${canManage() ? `<button class="btn ghost" id="btn-import">${HR.icon("upload", 16)} Import</button>` : ""}
          <button class="btn ghost" id="btn-export">${HR.icon("download", 16)} Export Excel</button>
          ${canManage() ? `<button class="btn" id="btn-add">${HR.icon("plus", 16)} Tambah Karyawan</button>` : ""}`,
      })}

      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Karyawan</div><div class="kpi-value">${total}</div></div><div class="kpi-ic">${HR.icon("users", 19)}</div></div><div class="kpi-sub">${store.activeEmployees().length} aktif · ${counts.resign} nonaktif</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Karyawan Tetap</div><div class="kpi-value">${counts.tetap}</div></div><div class="kpi-ic success">${HR.icon("shield", 19)}</div></div><div class="kpi-sub">${U.pct(counts.tetap, total)}% dari total karyawan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Karyawan Kontrak</div><div class="kpi-value">${counts.kontrak}</div></div><div class="kpi-ic warn">${HR.icon("briefcase", 19)}</div></div><div class="kpi-sub">Perlu pantau masa berlaku kontrak</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Departemen</div><div class="kpi-value">${store.db.departments.length}</div></div><div class="kpi-ic info">${HR.icon("building", 19)}</div></div><div class="kpi-sub">${store.db.positions.length} jabatan terdaftar</div></div>
      </div>

      <div class="card">
        <div class="tbl-toolbar">
          <div class="search-inline">${HR.icon("search", 16)}<input class="input" id="emp-search" placeholder="Cari nama, NIP, jabatan…" value="${U.esc(state.q)}" /></div>
          <select class="input select" id="emp-dept"><option value="">Semua Departemen</option>${store.db.departments.map((d) => `<option value="${d.id}" ${state.dept === d.id ? "selected" : ""}>${U.esc(d.name)}</option>`).join("")}</select>
          <select class="input select" id="emp-status"><option value="">Semua Status</option>${["Tetap", "Kontrak", "Magang", "Resign"].map((s) => `<option ${state.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          <select class="input select" id="emp-type"><option value="">Semua Tipe</option>${["PKWTT", "PKWT", "Magang"].map((s) => `<option ${state.type === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          ${state.q || state.dept || state.status || state.type ? `<button class="btn sm ghost" id="emp-reset">${HR.icon("refresh", 14)} Reset</button>` : ""}
          <span class="tiny muted" style="margin-left:auto">${all.length} karyawan</span>
        </div>
        <div class="table-wrap">
          <table class="table table-click">
            <thead><tr><th>Karyawan</th><th>Jabatan</th><th>Departemen</th><th>Agama</th><th>Status</th><th>Tanggal Masuk</th><th>Masa Kerja</th><th class="right">Aksi</th></tr></thead>
            <tbody>
              ${rows.length ? rows.map((e) => `<tr data-emp="${e.id}">
                <td><div class="person">${U.avatar(e.name, 36)}<div class="person-meta"><strong>${U.esc(e.name)}</strong><span>${U.esc(e.nip)} · ${U.esc(e.email)}</span></div></div></td>
                <td class="strong">${U.esc(store.posName(e.positionId))}</td>
                <td>${U.esc(store.deptName(e.departmentId))}</td>
                <td>${U.esc(e.religion || "—")}</td>
                <td>${UI.statusBadge(e.status)}<div class="tiny muted" style="margin-top:3px">${U.esc(e.employmentType)}</div></td>
                <td class="nowrap">${U.fmtDate(e.joinDate, "short")}</td>
                <td class="nowrap">${U.tenure(e.joinDate, e.endDate)}</td>
                <td>
                  <div class="tbl-actions">
                    <button class="icon-btn" title="Lihat profil" data-view="${e.id}">${HR.icon("eye", 16)}</button>
                    ${canManage() ? `<button class="icon-btn" title="Edit" data-edit="${e.id}">${HR.icon("edit", 16)}</button><button class="icon-btn danger" title="Hapus" data-del="${e.id}">${HR.icon("trash", 16)}</button>` : ""}
                  </div>
                </td>
              </tr>`).join("") : `<tr><td colspan="8">${UI.empty({ icon: "users", title: "Karyawan tidak ditemukan", text: "Coba ubah kata kunci atau filter pencarian." })}</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="tbl-foot">
          <span class="tiny muted">Menampilkan ${rows.length ? (state.page - 1) * state.perPage + 1 : 0}–${(state.page - 1) * state.perPage + rows.length} dari ${all.length}</span>
          <div class="pagination" id="emp-pager">
            <button class="page-btn" data-page="prev" ${state.page === 1 ? "disabled" : ""}>${HR.icon("chevronLeft", 13)}</button>
            ${pageBtns(state.page, pages)}
            <button class="page-btn" data-page="next" ${state.page === pages ? "disabled" : ""}>${HR.icon("chevronRight", 13)}</button>
          </div>
        </div>
      </div>`;
    },

    mount(root) {
      const search = root.querySelector("#emp-search");
      search.oninput = U.debounce(() => { state.q = search.value; state.page = 1; rerender(root); }, 220);
      root.querySelector("#emp-dept").onchange = (e) => { state.dept = e.target.value; state.page = 1; rerender(root); };
      root.querySelector("#emp-status").onchange = (e) => { state.status = e.target.value; state.page = 1; rerender(root); };
      root.querySelector("#emp-type").onchange = (e) => { state.type = e.target.value; state.page = 1; rerender(root); };
      const reset = root.querySelector("#emp-reset");
      if (reset) reset.onclick = () => { state.q = ""; state.dept = ""; state.status = ""; state.type = ""; state.page = 1; rerender(root); };
      const add = root.querySelector("#btn-add");
      if (add) add.onclick = () => view.openForm(null);
      const imp = root.querySelector("#btn-import");
      if (imp) imp.onclick = openImport;
      const exp = root.querySelector("#btn-export");
      if (exp) exp.onclick = exportEmployees;
      U.$$("[data-emp]", root).forEach((tr) => {
        tr.onclick = (e) => { if (e.target.closest("button")) return; view.openDetail(tr.dataset.emp); };
      });
      U.$$("[data-view]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); view.openDetail(b.dataset.view); }));
      U.$$("[data-edit]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); view.openForm(b.dataset.edit); }));
      U.$$("[data-del]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); confirmDelete(b.dataset.del); }));
      U.$$("[data-page]", root).forEach((b) => (b.onclick = () => {
        const p = b.dataset.page;
        if (p === "prev") state.page = Math.max(1, state.page - 1);
        else if (p === "next") state.page++;
        else state.page = Number(p);
        rerender(root);
      }));
    },

    openDetail,
    openForm: openForm,
    importDialog: openImport,
  });

  function rerender(root) {
    const v = HR.views.employees;
    root.innerHTML = v.render({ query: {} });
    v.mount(root);
  }

  function pageBtns(page, pages) {
    let out = "";
    const start = Math.max(1, Math.min(page - 2, pages - 4));
    const end = Math.min(pages, start + 4);
    for (let i = start; i <= end; i++) out += `<button class="page-btn ${i === page ? "active" : ""}" data-page="${i}">${i}</button>`;
    return out;
  }

  /* ---------------- export / import ---------------- */
  function exportEmployees() {
    const list = filtered();
    U.downloadXlsx(`Data-Karyawan-${U.todayISO()}`, [{ name: "Karyawan", rows: store.employeeRows(list), widths: [16, 24, 14, 14, 30, 16, 34, 16, 20, 22, 12, 12, 14, 14, 22, 14, 14, 16, 14, 10, 18, 24] }]);
    UI.toast(`${list.length} data karyawan diekspor ke Excel.`, "success");
    store.log("Karyawan", `Export ${list.length} data karyawan ke Excel.`);
  }

  function openImport() {
    let parsed = [];
    UI.modal({
      title: "Import Data Karyawan",
      subtitle: "Unggah file Excel (.xlsx) atau CSV (UTF-8).",
      size: "lg",
      body: `
        <div class="card" style="background:var(--surface-2);box-shadow:none;margin-bottom:16px">
          <div class="card-body" style="padding:14px 16px">
            <div class="row between wrap">
              <div><strong class="small">1. Gunakan template agar format kolom sesuai</strong><p class="tiny muted">Kolom wajib: Nama. Disarankan: NIP, Agama, Departemen, Jabatan, Gaji Pokok.</p></div>
              <button class="btn sm ghost" id="dl-template">${HR.icon("download", 14)} Unduh Template</button>
            </div>
          </div>
        </div>
        <div class="form-grid">
          <label class="field span-2"><span class="field-label">2. Pilih file Excel / CSV</span><input class="input" type="file" id="import-file" accept=".xlsx,.xlsm,.csv,.txt" /></label>
          <label class="field"><span class="field-label">Mode import</span>
            <select class="input select" id="import-mode"><option value="update">Tambah & perbarui (berdasarkan NIP)</option><option value="add">Tambah saja</option></select>
          </label>
          <div class="field"><span class="field-label">Format</span><div class="chip" style="height:40px">Excel .xlsx atau CSV</div></div>
        </div>
        <div id="import-preview" class="mt-16"></div>
        <div class="divider"></div>
        <div class="tiny muted">Departemen: ${store.db.departments.map((d) => d.name).join(", ")}.<br/>Jabatan: ${store.db.positions.map((p) => p.name).join(", ")}.</div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="import-run" disabled>${HR.icon("upload", 15)} Import Sekarang</button>`,
      onMount: (root, close) => {
        const file = root.querySelector("#import-file");
        const preview = root.querySelector("#import-preview");
        const run = root.querySelector("#import-run");
        root.querySelector("#dl-template").onclick = () => {
          U.downloadXlsx("Template-Import-Karyawan", [{
            name: "Template",
            rows: [
              ["Nama", "NIP", "Email", "Telepon", "Jenis Kelamin", "Agama", "Departemen", "Jabatan", "Status", "Tanggal Masuk", "Gaji Pokok", "Bank", "No Rekening"],
              ["Contoh Karyawan", "NDP-2026-099", "contoh@nusadigital.co.id", "081234567890", "Laki-laki", "Islam", "Teknologi Informasi", "Software Engineer", "Tetap", U.todayISO(), 10000000, "BCA", "0141234567"],
            ],
            widths: [24, 16, 30, 16, 14, 12, 22, 22, 10, 14, 14, 10, 16],
          }]);
          UI.toast("Template Excel diunduh.", "success");
        };
        file.onchange = async () => {
          const f = file.files[0];
          preview.innerHTML = "";
          run.disabled = true;
          parsed = [];
          if (!f) return;
          if (/\.xls$/i.test(f.name)) {
            preview.innerHTML = `<div class="badge badge-warn">Format .xls lama belum didukung. Simpan ulang sebagai .xlsx atau CSV UTF-8.</div>`;
            return;
          }
          try {
            const rows = /\.(xlsx|xlsm)$/i.test(f.name)
              ? await U.readXlsx(f)
              : U.parseCSV(await U.readFile(f));
            if (!rows || rows.length < 2) { preview.innerHTML = `<div class="badge badge-danger">File kosong atau tidak memiliki data.</div>`; return; }
            const headers = rows[0].map((h) => String(h === null || h === undefined ? "" : h).trim());
            parsed = rows.slice(1).map((r) => { const o = {}; headers.forEach((h, i) => { if (h) o[h] = r[i] === undefined || r[i] === null ? "" : r[i]; }); return o; });
            preview.innerHTML = `<div class="between mb-8"><strong class="small">Pratinjau ${parsed.length} baris</strong><span class="badge badge-info">${headers.filter(Boolean).length} kolom terdeteksi</span></div>
              <div class="table-wrap" style="max-height:240px;border:1px solid var(--line);border-radius:10px"><table class="table compact"><thead><tr>${headers.slice(0, 8).map((h) => `<th>${U.esc(h)}</th>`).join("")}</tr></thead>
              <tbody>${parsed.slice(0, 5).map((r) => `<tr>${headers.slice(0, 8).map((h) => `<td>${U.esc(r[h])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
            run.disabled = false;
          } catch (e) {
            preview.innerHTML = `<div class="badge badge-danger">Gagal membaca file: ${U.esc(e.message)}</div>`;
          }
        };
        run.onclick = () => {
          const mode = root.querySelector("#import-mode").value;
          const res = store.importEmployees(parsed, mode);
          if (res.errors.length && !res.added && !res.updated) {
            preview.innerHTML = `<div class="badge badge-danger mb-8">Import gagal</div><ul class="tiny" style="color:var(--danger);padding-left:18px">${res.errors.slice(0, 8).map((x) => `<li>${U.esc(x)}</li>`).join("")}</ul>`;
            return;
          }
          close();
          UI.toast(`Import selesai: ${res.added} ditambahkan, ${res.updated} diperbarui.`, "success", 5000);
          if (res.errors.length) setTimeout(() => UI.toast(`${res.errors.length} baris dilewati karena tidak valid.`, "warn", 5000), 400);
          rerender(document.getElementById("view"));
        };
      },
    });
  }

  /* ---------------- detail drawer ---------------- */
  function openDetail(id) {
    const emp = store.employee(id);
    if (!emp) return UI.toast("Karyawan tidak ditemukan.", "danger");
    const month = U.monthKey(U.todayISO());
    const sum = store.attendanceSummary(emp.id, month);
    const trainings = store.db.participants.filter((p) => p.employeeId === emp.id);
    const docs = store.db.documents.filter((d) => d.employeeId === emp.id);
    const payrolls = store.db.payrolls.filter((r) => r.items.some((i) => i.employeeId === emp.id)).sort((a, b) => b.period.localeCompare(a.period));

    const header = `<div class="profile-hero">
      ${U.avatar(emp.name, 74)}
      <div class="grow">
        <div class="between" style="align-items:flex-start">
          <div><h2>${U.esc(emp.name)}</h2>
            <div class="sub">${U.esc(store.posName(emp.positionId))} · ${U.esc(store.deptName(emp.departmentId))}</div>
            <div class="profile-meta">${UI.statusBadge(emp.status)}<span class="chip">${U.esc(emp.nip)}</span><span class="chip">${U.esc(emp.employmentType)}</span>${emp.managerId ? `<span class="chip">Atasan: ${U.esc(store.employeeName(emp.managerId))}</span>` : ""}</div>
          </div>
          <div class="row" style="gap:4px">
            ${canManage() ? `<button class="btn sm ghost" id="d-edit">${HR.icon("edit", 14)} Edit</button>` : ""}
            <button class="icon-btn bordered" id="d-print" title="Cetak profil">${HR.icon("printer", 16)}</button>
            ${canManage() ? `<button class="icon-btn danger" id="d-del" title="Hapus">${HR.icon("trash", 16)}</button>` : ""}
          </div>
        </div>
        <div class="detail-stats">
          <div class="detail-stat"><span>Masa Kerja</span><strong>${U.tenure(emp.joinDate, emp.endDate)}</strong></div>
          <div class="detail-stat"><span>Kehadiran (30 hr)</span><strong>${sum.rate}%</strong></div>
          <div class="detail-stat"><span>Training</span><strong>${trainings.length}</strong></div>
          <div class="detail-stat"><span>Dokumen</span><strong>${docs.length}</strong></div>
        </div>
      </div>
    </div>`;

    const drawer = UI.drawer({
      title: "Profil Karyawan",
      subtitle: emp.nip,
      size: "lg",
      body: header + `<div id="d-tabs"></div><div id="d-panel"></div>`,
      onMount: (root, close) => {
        const tabsWrap = root.querySelector("#d-tabs");
        const panel = root.querySelector("#d-panel");
        const tabs = [
          { id: "profile", label: "Profil" },
          { id: "attendance", label: "Absensi" },
          { id: "documents", label: "Dokumen", count: docs.length },
          { id: "training", label: "Training", count: trainings.length },
          { id: "payroll", label: "Payroll", count: payrolls.length },
        ];
        tabsWrap.innerHTML = UI.tabs(tabs, "profile", "emp-detail");
        const show = (tab) => {
          panel.innerHTML = detailTab(emp, tab, { sum, trainings, docs, payrolls });
          bindDetailTab(panel, emp, tab, show);
        };
        UI.bindTabs(tabsWrap, show);
        show("profile");
        const edit = root.querySelector("#d-edit");
        if (edit) edit.onclick = () => { close(); openForm(emp.id); };
        const del = root.querySelector("#d-del");
        if (del) del.onclick = () => { close(); confirmDelete(emp.id); };
        root.querySelector("#d-print").onclick = () => printProfile(emp);
      },
    });
    return drawer;
  }

  function infoBlock(title, icon, rows) {
    return `<div class="info-block"><h4>${HR.icon(icon, 13)} ${U.esc(title)}</h4>
      <div class="info-grid">${rows.filter((r) => r[1] !== undefined).map(([k, v]) => `<div class="info-item"><span>${U.esc(k)}</span><div>${v || "-"}</div></div>`).join("")}</div></div>`;
  }

  function detailTab(emp, tab, data) {
    if (tab === "profile") {
      const edu = (emp.education || []).map((x) => `<div class="info-item"><span>${U.esc(x.level || "Pendidikan")}</span><div>${U.esc(x.institution || "-")}<div class="tiny muted">${U.esc(x.major || "")}${x.year ? " · " + U.esc(x.year) : ""}</div></div></div>`).join("");
      return `<div class="grid" style="gap:14px">
        ${infoBlock("Data Pribadi", "user", [
          ["Nama Lengkap", U.esc(emp.name)], ["NIP", U.esc(emp.nip)],
          ["Jenis Kelamin", emp.gender === "L" ? "Laki-laki" : "Perempuan"],
          ["Tempat, Tanggal Lahir", `${U.esc(emp.birthPlace || "-")}, ${U.fmtDate(emp.birthDate)}`],
          ["Usia", emp.birthDate ? U.age(emp.birthDate) + " tahun" : "-"],
          ["Agama", U.esc(emp.religion || "-")], ["Status Pernikahan", U.esc(emp.maritalStatus || "-")], ["Golongan Darah", U.esc(emp.bloodType || "-")],
        ])}
        ${infoBlock("Kontak & Alamat", "phone", [
          ["Email", U.esc(emp.email || "-")], ["Telepon", U.esc(emp.phone || "-")],
          ["Alamat", U.esc(emp.address || "-")], ["Kota", U.esc(emp.city || "-")],
          ["Provinsi", U.esc(emp.province || "-")], ["Kode Pos", U.esc(emp.postalCode || "-")],
        ])}
        ${infoBlock("Kepegawaian", "briefcase", [
          ["Departemen", U.esc(store.deptName(emp.departmentId))], ["Jabatan", U.esc(store.posName(emp.positionId))],
          ["Atasan Langsung", U.esc(emp.managerId ? store.employeeName(emp.managerId) : "-")], ["Status", UI.statusBadge(emp.status)],
          ["Tipe Kerja", U.esc(emp.employmentType)], ["Tanggal Masuk", U.fmtDate(emp.joinDate)],
          ["Tanggal Selesai", emp.endDate ? U.fmtDate(emp.endDate) : "-"], ["Masa Kerja", U.tenure(emp.joinDate, emp.endDate)],
        ])}
        ${infoBlock("Bank & Pajak", "creditCard", [
          ["Bank", U.esc(emp.bankName || "-")], ["No. Rekening", U.esc(emp.bankAccount || "-")],
          ["Atas Nama", U.esc(emp.bankHolder || "-")], ["NPWP", U.esc(emp.npwp || "-")],
          ["BPJS Kesehatan", U.esc(emp.bpjsKes || "-")], ["BPJS Ketenagakerjaan", U.esc(emp.bpjsTk || "-")],
          ["Gaji Pokok", U.money(emp.basicSalary)], ["Tunjangan Jabatan", U.money(emp.allowancePosition)],
          ["Uang Makan / Hari", emp.mealPerDay ? U.money(emp.mealPerDay) : "-"], ["Uang Transport / Hari", emp.transportPerDay ? U.money(emp.transportPerDay) : "-"],
        ])}
        ${infoBlock("Kontak Darurat", "alert", [
          ["Nama", U.esc(emp.emergencyName || "-")], ["Hubungan", U.esc(emp.emergencyRelation || "-")], ["Telepon", U.esc(emp.emergencyPhone || "-")],
        ])}
        <div class="info-block"><h4>${HR.icon("graduation", 13)} Pendidikan</h4><div class="info-grid">${edu || `<div class="tiny muted">Belum ada data pendidikan.</div>`}</div></div>
        <div class="info-block"><h4>${HR.icon("sparkles", 13)} Keahlian</h4><div class="row wrap" style="gap:6px">${(emp.skills || []).length ? emp.skills.map((s) => `<span class="chip">${U.esc(s)}</span>`).join("") : `<span class="tiny muted">Belum ada keahlian tercatat.</span>`}</div></div>
      </div>`;
    }
    if (tab === "attendance") {
      const recs = store.attendanceOf(emp.id).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 24);
      return `<div class="row wrap mb-16" style="gap:7px">
          ${UI.badge("Hadir " + data.sum.Hadir, "success")}${UI.badge("Terlambat " + data.sum.Terlambat, "warn")}${UI.badge("Izin " + data.sum.Izin, "info")}${UI.badge("Sakit " + data.sum.Sakit, "violet")}${UI.badge("Cuti " + data.sum.Cuti, "brand")}${UI.badge("Alpha " + data.sum.Alpha, "danger")}
        </div>
        <div class="table-wrap"><table class="table compact"><thead><tr><th>Tanggal</th><th>Masuk</th><th>Keluar</th><th>Status</th><th>Lembur</th></tr></thead><tbody>
        ${recs.length ? recs.map((a) => `<tr><td>${U.fmtDate(a.date, "short")}<div class="tiny muted">${U.DAYS[U.parseISO(a.date).getDay()]}</div></td><td>${a.clockIn || "-"}</td><td>${a.clockOut || "-"}</td><td>${UI.statusBadge(a.status)}</td><td>${a.overtimeHours ? a.overtimeHours + " jam" : "-"}</td></tr>`).join("") : `<tr><td colspan="5">${UI.empty({ icon: "calendar", title: "Belum ada riwayat absensi" })}</td></tr>`}
        </tbody></table></div>`;
    }
    if (tab === "documents") {
      return `<div class="between mb-12"><span class="small muted">${data.docs.length} dokumen terarsip</span>${store.can("documents.manage") ? `<button class="btn sm" id="d-doc-add">${HR.icon("plus", 14)} Tambah Dokumen</button>` : ""}</div>
        <div class="table-wrap"><table class="table compact"><thead><tr><th>Dokumen</th><th>Kategori</th><th>Berlaku</th><th>Status</th><th class="right">Aksi</th></tr></thead><tbody>
        ${data.docs.length ? data.docs.map((d) => {
          const exp = d.expiryDate ? U.diffDays(U.todayISO(), d.expiryDate) : null;
          const tone = exp === null ? "muted" : exp < 0 ? "danger" : exp <= 60 ? "warn" : "success";
          const label = exp === null ? "Seumur hidup" : exp < 0 ? "Kedaluwarsa" : exp <= 60 ? exp + " hari lagi" : "Berlaku";
          return `<tr><td><div class="row" style="gap:8px"><div class="doc-ic doc" style="width:28px;height:28px">${HR.icon("fileText", 14)}</div><div><strong class="small">${U.esc(d.name)}</strong><div class="tiny muted">${U.esc(d.fileType || "PDF")} · ${U.fileSize(d.fileSize)}</div></div></div></td><td>${U.esc(d.category)}</td><td class="tiny nowrap">${d.expiryDate ? U.fmtDate(d.expiryDate, "short") : "—"}</td><td>${UI.badge(label, tone)}</td><td class="right"><button class="icon-btn" title="Unduh" data-doc="${d.id}">${HR.icon("download", 15)}</button></td></tr>`;
        }).join("") : `<tr><td colspan="5">${UI.empty({ icon: "folder", title: "Belum ada dokumen" })}</td></tr>`}
        </tbody></table></div>`;
    }
    if (tab === "training") {
      return `<div class="table-wrap"><table class="table compact"><thead><tr><th>Pelatihan</th><th>Jadwal</th><th>Status</th><th>Nilai</th><th>Sertifikat</th></tr></thead><tbody>
        ${data.trainings.length ? data.trainings.map((p) => {
          const t = store.db.trainings.find((x) => x.id === p.trainingId) || {};
          return `<tr><td><strong class="small">${U.esc(t.title || "-")}</strong><div class="tiny muted">${U.esc(t.provider || "")}</div></td><td class="tiny nowrap">${U.fmtDate(t.startDate, "short")}</td><td>${UI.statusBadge(p.status)}</td><td>${p.score || "-"}</td><td class="tiny">${U.esc(p.certificate || "—")}</td></tr>`;
        }).join("") : `<tr><td colspan="5">${UI.empty({ icon: "graduation", title: "Belum mengikuti training" })}</td></tr>`}
      </tbody></table></div>`;
    }
    if (tab === "payroll") {
      return `<div class="table-wrap"><table class="table compact"><thead><tr><th>Periode</th><th class="right">Bruto</th><th class="right">Potongan</th><th class="right">Take Home Pay</th><th>Status</th><th class="right">Slip</th></tr></thead><tbody>
        ${data.payrolls.length ? data.payrolls.map((run) => {
          const it = run.items.find((i) => i.employeeId === emp.id);
          return `<tr><td class="strong">${U.monthLabel(run.period)}</td><td class="right">${U.money(it.gross)}</td><td class="right">${U.money(it.totalDeduction)}</td><td class="right strong">${U.money(it.net)}</td><td>${UI.statusBadge(run.status)}</td><td class="right"><button class="icon-btn" data-slip="${run.period}">${HR.icon("fileText", 15)}</button></td></tr>`;
        }).join("") : `<tr><td colspan="6">${UI.empty({ icon: "wallet", title: "Belum ada slip gaji" })}</td></tr>`}
      </tbody></table></div>`;
    }
    return "";
  }

  function bindDetailTab(panel, emp, tab, show) {
    const docAdd = panel.querySelector("#d-doc-add");
    if (docAdd) docAdd.onclick = () => { HR.views.documents.openUpload(emp.id, () => { HR.views.employees.openDetail(emp.id); }); };
    U.$$("[data-doc]", panel).forEach((b) => {
      b.onclick = () => {
        const d = store.db.documents.find((x) => x.id === b.dataset.doc);
        if (d) HR.views.documents.download(d);
      };
    });
    U.$$("[data-slip]", panel).forEach((b) => {
      b.onclick = () => HR.views.payroll && HR.views.payroll.openSlip && HR.views.payroll.openSlip(emp.id, b.dataset.slip);
    });
  }

  function printProfile(emp) {
    const rows = [
      ["Nama Lengkap", emp.name], ["NIP", emp.nip], ["Jenis Kelamin", emp.gender === "L" ? "Laki-laki" : "Perempuan"],
      ["Tempat / Tgl Lahir", `${emp.birthPlace || "-"}, ${U.fmtDate(emp.birthDate)}`], ["Agama", emp.religion || "-"], ["Status Pernikahan", emp.maritalStatus || "-"],
      ["Email", emp.email || "-"], ["Telepon", emp.phone || "-"], ["Alamat", emp.address || "-"], ["Kota / Provinsi", `${emp.city || "-"} / ${emp.province || "-"}`],
      ["Departemen", store.deptName(emp.departmentId)], ["Jabatan", store.posName(emp.positionId)], ["Status Karyawan", emp.status], ["Tipe Kerja", emp.employmentType],
      ["Tanggal Masuk", U.fmtDate(emp.joinDate)], ["Masa Kerja", U.tenure(emp.joinDate, emp.endDate)], ["Atasan Langsung", emp.managerId ? store.employeeName(emp.managerId) : "-"],
      ["Bank", `${emp.bankName || "-"} · ${emp.bankAccount || "-"}`], ["NPWP", emp.npwp || "-"], ["Gaji Pokok", U.money(emp.basicSalary)],
      ["Kontak Darurat", `${emp.emergencyName || "-"} (${emp.emergencyRelation || "-"}) · ${emp.emergencyPhone || "-"}`],
    ];
    const html = `${UI.printHeader("Profil Karyawan", `Data lengkap kepegawaian — ${emp.nip}`)}
      <table class="pr-table"><tbody>${rows.map(([k, v]) => `<tr><td style="width:32%;background:#f8fafc;font-weight:600">${U.esc(k)}</td><td>${U.esc(v)}</td></tr>`).join("")}</tbody></table>
      <div class="pr-note">Pendidikan: ${(emp.education || []).map((x) => `${U.esc(x.level)}${x.institution ? " " + U.esc(x.institution) : ""}${x.year ? " (" + U.esc(x.year) + ")" : ""}`).join("; ") || "-"}</div>
      ${UI.printSign("Dibuat oleh", "Disetujui oleh", store.currentEmployee() ? store.currentEmployee().name : "Administrator", store.employeeName(emp.managerId) || emp.name)}
      ${UI.printFooter()}`;
    UI.print(html, "Profil " + emp.name);
  }

  /* ---------------- form ---------------- */
  function openForm(id) {
    if (!canManage()) return UI.toast("Anda tidak memiliki izin mengubah data karyawan.", "danger");
    const emp = id ? store.employee(id) : null;
    const d = emp || {
      name: "", nip: "", gender: "L", birthDate: "", birthPlace: "", religion: "Islam", maritalStatus: "Belum Menikah", bloodType: "",
      phone: "", email: "", address: "", city: "", province: "DKI Jakarta", postalCode: "",
      joinDate: U.todayISO(), endDate: "", status: "Tetap", employmentType: "PKWTT",
      departmentId: store.db.departments[0].id, positionId: store.db.positions[0].id, managerId: "",
      basicSalary: 5000000, allowancePosition: 600000, allowanceTransport: 750000, allowanceMeal: 600000,
      bankName: "BCA", bankAccount: "", bankHolder: emp ? emp.name : "", npwp: "", bpjsKes: "", bpjsTk: "",
      emergencyName: "", emergencyRelation: "", emergencyPhone: "", skills: [], education: [],
    };
    const edu = (d.education && d.education[0]) || { level: "S1", institution: "", major: "", year: "" };
    const deptOptions = store.db.departments.map((x) => ({ value: x.id, label: x.name }));
    const posOptions = store.db.positions.map((x) => ({ value: x.id, label: `${x.name} — ${store.deptName(x.departmentId)}` }));
    const empOptions = [{ value: "", label: "— Tanpa atasan —" }].concat(store.db.employees.filter((e) => !emp || e.id !== emp.id).map((e) => ({ value: e.id, label: `${e.name} (${store.posName(e.positionId)})` })));

    UI.modal({
      title: emp ? "Edit Data Karyawan" : "Tambah Karyawan Baru",
      subtitle: emp ? `${emp.name} · ${emp.nip}` : "Lengkapi data profil dan kepegawaian karyawan.",
      size: "xl",
      body: `<form id="emp-form" autocomplete="off">
        <div class="form-section">
          <div class="form-section-title">${HR.icon("user", 13)} Data Pribadi</div>
          <div class="form-grid cols-3">
            <label class="field span-2"><span class="field-label">Nama lengkap *</span><input class="input" name="name" value="${U.esc(d.name)}" required /></label>
            <label class="field"><span class="field-label">NIP / ID Karyawan *</span><input class="input" name="nip" value="${U.esc(d.nip)}" placeholder="NDP-2026-001" required /></label>
            <label class="field"><span class="field-label">Jenis kelamin</span><select class="input select" name="gender"><option value="L" ${d.gender === "L" ? "selected" : ""}>Laki-laki</option><option value="P" ${d.gender === "P" ? "selected" : ""}>Perempuan</option></select></label>
            <label class="field"><span class="field-label">Tempat lahir</span><input class="input" name="birthPlace" value="${U.esc(d.birthPlace)}" /></label>
            <label class="field"><span class="field-label">Tanggal lahir</span><input class="input" type="date" name="birthDate" value="${U.esc(d.birthDate)}" /></label>
            <label class="field"><span class="field-label">Agama</span><select class="input select" name="religion">${["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"].map((x) => `<option ${d.religion === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Status pernikahan</span><select class="input select" name="maritalStatus">${["Belum Menikah", "Menikah", "Cerai"].map((x) => `<option ${d.maritalStatus === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Golongan darah</span><select class="input select" name="bloodType"><option value="">—</option>${["A", "B", "O", "AB"].map((x) => `<option ${d.bloodType === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">${HR.icon("phone", 13)} Kontak & Alamat</div>
          <div class="form-grid cols-3">
            <label class="field"><span class="field-label">Email</span><input class="input" type="email" name="email" value="${U.esc(d.email)}" /></label>
            <label class="field"><span class="field-label">Telepon / WhatsApp</span><input class="input" name="phone" value="${U.esc(d.phone)}" /></label>
            <label class="field"><span class="field-label">Kota</span><input class="input" name="city" value="${U.esc(d.city)}" /></label>
            <label class="field span-2"><span class="field-label">Alamat domisili</span><input class="input" name="address" value="${U.esc(d.address)}" /></label>
            <label class="field"><span class="field-label">Provinsi</span><input class="input" name="province" value="${U.esc(d.province)}" /></label>
            <label class="field"><span class="field-label">Kode pos</span><input class="input" name="postalCode" value="${U.esc(d.postalCode)}" /></label>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">${HR.icon("briefcase", 13)} Data Kepegawaian</div>
          <div class="form-grid cols-3">
            <label class="field"><span class="field-label">Departemen *</span><select class="input select" name="departmentId">${deptOptions.map((o) => `<option value="${o.value}" ${d.departmentId === o.value ? "selected" : ""}>${U.esc(o.label)}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Jabatan *</span><select class="input select" name="positionId">${posOptions.map((o) => `<option value="${o.value}" ${d.positionId === o.value ? "selected" : ""}>${U.esc(o.label)}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Atasan langsung</span><select class="input select" name="managerId">${empOptions.map((o) => `<option value="${o.value}" ${d.managerId === o.value ? "selected" : ""}>${U.esc(o.label)}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Status karyawan</span><select class="input select" name="status">${["Tetap", "Kontrak", "Magang", "Resign", "PHK"].map((x) => `<option ${d.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Tipe kerja</span><select class="input select" name="employmentType">${["PKWTT", "PKWT", "Magang", "Harian"].map((x) => `<option ${d.employmentType === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Tanggal masuk *</span><input class="input" type="date" name="joinDate" value="${U.esc(d.joinDate)}" required /></label>
            <label class="field"><span class="field-label">Tanggal selesai (kontrak)</span><input class="input" type="date" name="endDate" value="${U.esc(d.endDate)}" /></label>
            <label class="field"><span class="field-label">Gaji pokok (Rp) *</span><input class="input" type="number" min="0" step="50000" name="basicSalary" value="${d.basicSalary}" required /></label>
            <label class="field"><span class="field-label">Tunjangan jabatan (Rp)</span><input class="input" type="number" min="0" step="50000" name="allowancePosition" value="${d.allowancePosition}" /></label>
            <label class="field"><span class="field-label">Tunjangan transport (Rp)</span><input class="input" type="number" min="0" step="50000" name="allowanceTransport" value="${d.allowanceTransport}" /></label>
            <label class="field"><span class="field-label">Tunjangan makan (Rp)</span><input class="input" type="number" min="0" step="50000" name="allowanceMeal" value="${d.allowanceMeal}" /></label>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">${HR.icon("creditCard", 13)} Bank, Pajak & BPJS</div>
          <div class="form-grid cols-3">
            <label class="field"><span class="field-label">Nama bank</span><input class="input" name="bankName" value="${U.esc(d.bankName)}" /></label>
            <label class="field"><span class="field-label">No. rekening</span><input class="input" name="bankAccount" value="${U.esc(d.bankAccount)}" /></label>
            <label class="field"><span class="field-label">Atas nama</span><input class="input" name="bankHolder" value="${U.esc(d.bankHolder)}" /></label>
            <label class="field"><span class="field-label">NPWP</span><input class="input" name="npwp" value="${U.esc(d.npwp)}" /></label>
            <label class="field"><span class="field-label">BPJS Kesehatan</span><input class="input" name="bpjsKes" value="${U.esc(d.bpjsKes)}" /></label>
            <label class="field"><span class="field-label">BPJS Ketenagakerjaan</span><input class="input" name="bpjsTk" value="${U.esc(d.bpjsTk)}" /></label>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">${HR.icon("alert", 13)} Kontak Darurat & Pendidikan</div>
          <div class="form-grid cols-3">
            <label class="field"><span class="field-label">Nama kontak darurat</span><input class="input" name="emergencyName" value="${U.esc(d.emergencyName)}" /></label>
            <label class="field"><span class="field-label">Hubungan</span><input class="input" name="emergencyRelation" value="${U.esc(d.emergencyRelation)}" /></label>
            <label class="field"><span class="field-label">Telepon darurat</span><input class="input" name="emergencyPhone" value="${U.esc(d.emergencyPhone)}" /></label>
            <label class="field"><span class="field-label">Jenjang pendidikan</span><select class="input select" name="edu_level">${["SMA/SMK", "SMA", "D3", "S1", "S2", "S3"].map((x) => `<option ${edu.level === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
            <label class="field"><span class="field-label">Institusi</span><input class="input" name="edu_institution" value="${U.esc(edu.institution || "")}" /></label>
            <label class="field"><span class="field-label">Jurusan / tahun</span><input class="input" name="edu_major" value="${U.esc(edu.major || "")}" placeholder="Teknik Informatika · 2018" /></label>
          </div>
          <div class="form-grid mt-16">
            <label class="field span-2"><span class="field-label">Keahlian (pisahkan dengan koma)</span><input class="input" name="skills" value="${U.esc((d.skills || []).join(", "))}" placeholder="React, Node.js, PostgreSQL" /></label>
          </div>
        </div>
      </form>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="emp-save">${HR.icon("check", 15)} ${emp ? "Simpan Perubahan" : "Tambah Karyawan"}</button>`,
      onMount: (root, close) => {
        root.querySelector("#emp-save").onclick = () => {
          const form = root.querySelector("#emp-form");
          const f = UI.formData(form);
          const missing = [];
          if (!f.name.trim()) missing.push("name");
          if (!f.nip.trim()) missing.push("nip");
          if (!f.joinDate) missing.push("joinDate");
          if (!Number(f.basicSalary)) missing.push("basicSalary");
          const dup = store.db.employees.find((e) => e.nip.toLowerCase() === f.nip.trim().toLowerCase() && (!emp || e.id !== emp.id));
          if (dup) { UI.shake(root, ["nip"]); return UI.toast("NIP sudah digunakan karyawan lain.", "danger"); }
          if (missing.length) { UI.shake(root, missing); return UI.toast("Lengkapi field wajib terlebih dahulu.", "danger"); }
          const data = {
            id: emp ? emp.id : U.uid("emp"),
            nip: f.nip.trim(), name: f.name.trim(), gender: f.gender,
            birthDate: f.birthDate, birthPlace: f.birthPlace.trim(), religion: f.religion, maritalStatus: f.maritalStatus, bloodType: f.bloodType,
            phone: f.phone.trim(), email: f.email.trim(), address: f.address.trim(), city: f.city.trim(), province: f.province.trim(), postalCode: f.postalCode.trim(),
            joinDate: f.joinDate, endDate: f.endDate, status: f.status, employmentType: f.employmentType,
            departmentId: f.departmentId, positionId: f.positionId, managerId: f.managerId,
            basicSalary: Number(f.basicSalary) || 0, allowancePosition: Number(f.allowancePosition) || 0,
            allowanceTransport: Number(f.allowanceTransport) || 0, allowanceMeal: Number(f.allowanceMeal) || 0,
            bankName: f.bankName.trim(), bankAccount: f.bankAccount.trim(), bankHolder: f.bankHolder.trim() || f.name.trim(),
            npwp: f.npwp.trim(), bpjsKes: f.bpjsKes.trim(), bpjsTk: f.bpjsTk.trim(),
            emergencyName: f.emergencyName.trim(), emergencyRelation: f.emergencyRelation.trim(), emergencyPhone: f.emergencyPhone.trim(),
            skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean),
            education: [{ level: f.edu_level, institution: f.edu_institution.trim(), major: f.edu_major.trim(), year: "" }],
            photo: emp ? emp.photo : "", notes: emp ? emp.notes : "",
          };
          if (emp) Object.assign(emp, data);
          else store.db.employees.push(Object.assign({ religion: "", createdAt: new Date().toISOString() }, data));
          store.save();
          store.log("Karyawan", emp ? `Memperbarui data karyawan ${data.name}.` : `Menambahkan karyawan baru ${data.name}.`);
          close();
          UI.toast(emp ? "Data karyawan diperbarui." : "Karyawan baru berhasil ditambahkan.", "success");
          HR.app.refresh();
        };
      },
    });
  }

  function confirmDelete(id) {
    const emp = store.employee(id);
    if (!emp) return;
    if (store.db.users.some((u) => u.employeeId === id)) {
      return UI.modal({ title: "Tidak dapat menghapus", size: "sm", body: `<p class="confirm-msg">Karyawan <b>${U.esc(emp.name)}</b> tertaut ke akun pengguna. Nonaktifkan atau hapus akun pengguna tersebut terlebih dahulu di menu Pengaturan → Pengguna.</p>`, footer: `<button class="btn" data-close>Mengerti</button>` });
    }
    UI.confirm({
      title: "Hapus data karyawan?",
      message: `Data <b>${U.esc(emp.name)}</b> beserta riwayat absensi, dokumen, training, dan slip gaji akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      confirmText: "Hapus permanen",
      danger: true,
    }).then((ok) => {
      if (!ok) return;
      store.db.employees = store.db.employees.filter((e) => e.id !== id);
      store.db.attendance = store.db.attendance.filter((a) => a.employeeId !== id);
      store.db.documents = store.db.documents.filter((d) => d.employeeId !== id);
      store.db.participants = store.db.participants.filter((p) => p.employeeId !== id);
      store.db.leaves = store.db.leaves.filter((l) => l.employeeId !== id);
      store.db.payrolls.forEach((r) => (r.items = r.items.filter((i) => i.employeeId !== id)));
      store.save();
      store.log("Karyawan", `Menghapus karyawan ${emp.name}.`);
      UI.toast("Data karyawan dihapus.", "success");
      HR.app.refresh();
    });
  }
})();
