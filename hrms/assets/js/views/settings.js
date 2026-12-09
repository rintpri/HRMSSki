/* =========================================================
   NusaHR — Settings
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const state = (HR.viewState.settings = Object.assign({ tab: "profile", logQ: "" }, HR.viewState.settings || {}));

  const PERMS = [
    { group: "Karyawan", items: [["employees.view", "Melihat data karyawan"], ["employees.manage", "Menambah / mengubah / menghapus karyawan"]] },
    { group: "Absensi", items: [["attendance.view", "Melihat absensi & rekap"], ["attendance.manage", "Koreksi absensi"], ["attendance.approve", "Menyetujui cuti & izin"]] },
    { group: "Dokumen", items: [["documents.view", "Melihat arsip dokumen"], ["documents.manage", "Mengunggah / menghapus dokumen"]] },
    { group: "Training", items: [["training.view", "Melihat program training"], ["training.manage", "Mengelola training & peserta"]] },
    { group: "Payroll", items: [["payroll.view", "Melihat payroll & slip"], ["payroll.manage", "Generate, setujui, bayar payroll"]] },
    { group: "Laporan & Sistem", items: [["reports.view", "Mengakses laporan"], ["users.manage", "Mengelola akun pengguna"], ["settings.manage", "Mengubah pengaturan sistem"]] },
  ];

  const TABS = [
    { id: "profile", label: "Profil Aplikasi", icon: "building" },
    { id: "access", label: "Hak Akses", icon: "shield" },
    { id: "users", label: "Pengguna", icon: "users" },
    { id: "departments", label: "Departemen", icon: "layers" },
    { id: "positions", label: "Jabatan", icon: "briefcase" },
    { id: "database", label: "Database & Excel", icon: "database" },
    { id: "preferences", label: "Preferensi", icon: "sliders" },
    { id: "logs", label: "Log Aktivitas", icon: "list" },
    { id: "about", label: "Tentang", icon: "info" },
  ];

  const view = (HR.views.settings = {
    title: "Pengaturan",
    render(params) {
      if (params && params.query && params.query.tab) state.tab = params.query.tab;
      const s = store.db.settings;
      return `
      ${UI.pageHeader({ title: "Pengaturan Sistem", subtitle: "Konfigurasi aplikasi, hak akses, data master, dan koneksi database.", eyebrow: "Administrator" })}
      <div class="settings-layout">
        <div class="settings-nav">${TABS.map((t) => `<button data-stab="${t.id}" class="${state.tab === t.id ? "active" : ""}">${HR.icon(t.icon, 16)} ${t.label}</button>`).join("")}</div>
        <div class="settings-panel" id="settings-panel">${panel()}</div>
      </div>`;
    },
    mount(root) {
      U.$$("[data-stab]", root).forEach((b) => b.onclick = () => { state.tab = b.dataset.stab; HR.app.refresh(); });
      bindPanel(root);
    },
  });

  function panel() {
    const s = store.db.settings;
    if (state.tab === "profile") {
      return `<div class="card">
        <div class="card-head"><div><h3>Profil Aplikasi</h3><p>Identitas perusahaan yang tampil pada aplikasi dan dokumen cetak.</p></div></div>
        <div class="card-body">
          <div class="row mb-24" style="gap:16px">
            <div class="brand-logo" style="width:62px;height:62px;font-size:28px;border-radius:16px">${U.esc(s.logoInitial || "N")}</div>
            <div><div class="strong">${U.esc(s.appName)}</div><div class="tiny muted">Logo inisial digunakan pada sidebar, slip, dan sertifikat.</div></div>
          </div>
          <form id="set-profile">
            <div class="form-grid">
              <label class="field"><span class="field-label">Nama aplikasi</span><input class="input" name="appName" value="${U.esc(s.appName)}" /></label>
              <label class="field"><span class="field-label">Inisial logo (1–2 huruf)</span><input class="input" name="logoInitial" maxlength="2" value="${U.esc(s.logoInitial)}" /></label>
              <label class="field"><span class="field-label">Nama perusahaan</span><input class="input" name="company" value="${U.esc(s.company)}" /></label>
              <label class="field"><span class="field-label">Tagline</span><input class="input" name="tagline" value="${U.esc(s.tagline)}" /></label>
              <label class="field span-2"><span class="field-label">Alamat kantor</span><input class="input" name="address" value="${U.esc(s.address)}" /></label>
              <label class="field"><span class="field-label">Telepon</span><input class="input" name="phone" value="${U.esc(s.phone)}" /></label>
              <label class="field"><span class="field-label">Email</span><input class="input" name="email" value="${U.esc(s.email)}" /></label>
              <label class="field"><span class="field-label">Website</span><input class="input" name="website" value="${U.esc(s.website)}" /></label>
              <label class="field"><span class="field-label">Versi aplikasi</span><input class="input" name="version" value="${U.esc(s.version)}" /></label>
              <label class="field"><span class="field-label">Tema tampilan</span><select class="input select" name="theme"><option value="light" ${s.theme === "light" ? "selected" : ""}>Terang</option><option value="dark" ${s.theme === "dark" ? "selected" : ""}>Gelap</option></select></label>
            </div>
            <div class="form-actions mt-16"><button type="submit" class="btn">${HR.icon("check", 15)} Simpan Profil</button></div>
          </form>
        </div>
      </div>`;
    }

    if (state.tab === "access") {
      return `<div class="card">
        <div class="card-head"><div><h3>Matriks Hak Akses</h3><p>Atur izin setiap peran. Administrator selalu memiliki akses penuh.</p></div><span class="badge badge-info">3 peran</span></div>
        <div class="card-body">
          <div class="table-wrap" style="border:1px solid var(--line);border-radius:10px">
            <table class="table perm-table">
              <thead><tr><th>Izin</th><th class="center">Administrator</th><th class="center">Atasan / Manager</th><th class="center">Karyawan</th></tr></thead>
              <tbody>
                ${PERMS.map((g) => `<tr><td colspan="4" style="background:var(--surface-2);font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--muted)">${U.esc(g.group)}</td></tr>
                  ${g.items.map(([key, label]) => `<tr>
                    <td><div><b style="font-size:12.5px">${U.esc(label)}</b><div class="tiny muted" style="font-family:monospace">${key}</div></div></td>
                    <td class="center"><input type="checkbox" checked disabled style="accent-color:var(--brand)" /></td>
                    <td class="center"><input type="checkbox" data-role="manager" data-perm="${key}" ${(store.db.perms.manager || []).includes(key) ? "checked" : ""} style="accent-color:var(--brand)" /></td>
                    <td class="center"><input type="checkbox" data-role="employee" data-perm="${key}" ${(store.db.perms.employee || []).includes(key) ? "checked" : ""} style="accent-color:var(--brand)" /></td>
                  </tr>`).join("")}`).join("")}
              </tbody>
            </table>
          </div>
          <div class="row between mt-16 wrap">
            <p class="tiny muted" style="max-width:520px">Karyawan selalu memiliki akses self-service ke absensi, dokumen, training, payslip, dan profil pribadinya. Centang izin tambahan bila karyawan perlu mengakses menu manajemen.</p>
            <button class="btn" id="perm-save">${HR.icon("check", 15)} Simpan Hak Akses</button>
          </div>
        </div>
      </div>`;
    }

    if (state.tab === "users") {
      return `<div class="card">
        <div class="card-head"><div><h3>Akun Pengguna</h3><p>Kelola kredensial dan peran pengguna aplikasi.</p></div><button class="btn sm" id="user-add">${HR.icon("plus", 14)} Tambah Pengguna</button></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Pengguna</th><th>Username</th><th>Tertaut Karyawan</th><th>Peran</th><th>Status</th><th>Terakhir Login</th><th class="right">Aksi</th></tr></thead>
          <tbody>${store.db.users.map((u) => {
            const e = store.employee(u.employeeId);
            return `<tr><td><div class="person">${U.avatar(e ? e.name : u.username, 32)}<div class="person-meta"><strong>${U.esc(e ? e.name : u.username)}</strong><span>${U.esc(e ? store.posName(e.positionId) : "—")}</span></div></div></td>
              <td class="strong">${U.esc(u.username)}</td><td class="tiny">${U.esc(e ? e.nip : "—")}</td>
              <td>${UI.badge(store.roleLabel(u.role), u.role === "admin" ? "brand" : u.role === "manager" ? "info" : "muted")}</td>
              <td>${UI.statusBadge(u.status)}</td>
              <td class="tiny muted">${u.lastLogin ? U.fmtDate(u.lastLogin.slice(0, 10)) + " " + new Date(u.lastLogin).toTimeString().slice(0, 5) : "Belum pernah"}</td>
              <td class="right"><div class="tbl-actions"><button class="icon-btn" title="Edit" data-user-edit="${u.id}">${HR.icon("edit", 15)}</button>${u.id !== store.currentUser().id ? `<button class="icon-btn danger" title="Nonaktifkan / hapus" data-user-del="${u.id}">${HR.icon("trash", 15)}</button>` : ""}</div></td></tr>`;
          }).join("")}</tbody>
        </table></div>
      </div>`;
    }

    if (state.tab === "departments") {
      return `<div class="card">
        <div class="card-head"><div><h3>Departemen</h3><p>Struktur unit kerja organisasi.</p></div><button class="btn sm" id="dept-add">${HR.icon("plus", 14)} Tambah Departemen</button></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Kode</th><th>Nama Departemen</th><th>Kepala</th><th class="right">Karyawan</th><th>Deskripsi</th><th class="right">Aksi</th></tr></thead>
          <tbody>${store.db.departments.map((d) => `<tr>
            <td><span class="chip"><b>${U.esc(d.code)}</b></span></td><td class="strong">${U.esc(d.name)}</td>
            <td>${d.headId ? `<div class="person">${U.avatar(store.employeeName(d.headId), 26)}<span class="small">${U.esc(store.employeeName(d.headId))}</span></div>` : "—"}</td>
            <td class="right">${store.employeesOf(d.id).length}</td><td class="tiny muted">${U.esc(U.truncate(d.description || "", 48))}</td>
            <td class="right"><div class="tbl-actions"><button class="icon-btn" data-dept-edit="${d.id}">${HR.icon("edit", 15)}</button><button class="icon-btn danger" data-dept-del="${d.id}">${HR.icon("trash", 15)}</button></div></td>
          </tr>`).join("")}</tbody>
        </table></div>
      </div>`;
    }

    if (state.tab === "positions") {
      return `<div class="card">
        <div class="card-head"><div><h3>Jabatan</h3><p>Daftar jabatan dan level pada setiap departemen.</p></div><button class="btn sm" id="pos-add">${HR.icon("plus", 14)} Tambah Jabatan</button></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Jabatan</th><th>Departemen</th><th>Level</th><th>Grade</th><th class="right">Karyawan</th><th class="right">Aksi</th></tr></thead>
          <tbody>${store.db.positions.map((p) => `<tr>
            <td class="strong">${U.esc(p.name)}</td><td>${U.esc(store.deptName(p.departmentId))}</td>
            <td><span class="badge badge-muted">Level ${p.level}</span></td><td class="tiny">${U.esc(p.grade || "—")}</td>
            <td class="right">${store.db.employees.filter((e) => e.positionId === p.id).length}</td>
            <td class="right"><div class="tbl-actions"><button class="icon-btn" data-pos-edit="${p.id}">${HR.icon("edit", 15)}</button><button class="icon-btn danger" data-pos-del="${p.id}">${HR.icon("trash", 15)}</button></div></td>
          </tr>`).join("")}</tbody>
        </table></div>
      </div>`;
    }

    if (state.tab === "database") {
      const bytes = store.storageBytes();
      const pct = Math.min(100, (bytes / (5 * 1024 * 1024)) * 100);
      const docsWithFile = store.db.documents.filter((d) => d.dataUrl).length;
      return `<div class="card">
        <div class="card-head"><div><h3>Database & Excel</h3><p>Aplikasi berjalan offline dengan penyimpanan lokal dan kompatibel dengan Excel.</p></div><span class="badge badge-success">${HR.icon("database", 12)} Terhubung</span></div>
        <div class="card-body">
          <div class="grid cols-2 mb-16" style="gap:12px">
            <div class="db-card"><div class="kpi-ic" style="width:36px;height:36px">${HR.icon("database", 18)}</div><div class="grow"><h4>Penyimpanan Lokal</h4><p>${U.esc(s.dbMode)}</p><div class="storage-bar"><span style="width:${pct}%"></span></div><div class="between tiny muted"><span>${U.fileSize(bytes)} terpakai</span><span>${pct.toFixed(1)}% dari 5 MB</span></div></div></div>
            <div class="db-card"><div class="kpi-ic success" style="width:36px;height:36px">${HR.icon("fileText", 18)}</div><div class="grow"><h4>File Dokumen</h4><p>${docsWithFile} file tersimpan sebagai data lokal.</p><div class="row between tiny muted"><span>Total arsip: ${store.db.documents.length}</span><span>${docsWithFile ? UI.badge("Aktif", "success") : UI.badge("Metadata", "muted")}</span></div><div class="tiny muted mt-4">Batas 350 KB per file (base64).</div></div></div>
          </div>

          <div class="form-grid" style="gap:12px">
            <div class="db-card"><div class="ico">${HR.icon("download", 20)}</div><div class="grow"><h4>Ekspor Seluruh Database</h4><p>Unduh workbook Excel berisi karyawan, absensi, payroll, training, dokumen, dan data master.</p><button class="btn sm" id="db-export">${HR.icon("download", 14)} Unduh Workbook (.xlsx)</button></div></div>
            <div class="db-card"><div class="ico">${HR.icon("upload", 20)}</div><div class="grow"><h4>Impor Data Karyawan</h4><p>Tambahkan atau perbarui karyawan dari file Excel (.xlsx) atau CSV (UTF-8) yang diekspor dari Excel.</p><button class="btn sm ghost" id="db-import">${HR.icon("upload", 14)} Impor Excel / CSV</button></div></div>
            <div class="db-card"><div class="ico" style="color:var(--success)">${HR.icon("users", 20)}</div><div class="grow"><h4>Buat Akun Karyawan Otomatis</h4><p>Buat akun login untuk setiap karyawan yang belum punya akun. Username = NIP, password default = NIP. Karyawan bisa mengganti password di menu Profil Saya.</p><button class="btn sm ghost" id="db-sync-users">${HR.icon("refresh", 14)} Sinkronkan Akun NIP</button></div></div>
            <div class="db-card"><div class="ico">${HR.icon("shield", 20)}</div><div class="grow"><h4>Backup Database (JSON)</h4><p>Simpan salinan lengkap data untuk pemulihan. Termasuk file dokumen yang diunggah.</p><div class="row" style="gap:8px"><button class="btn sm ghost" id="db-backup">${HR.icon("download", 14)} Backup</button><button class="btn sm ghost" id="db-restore">${HR.icon("refresh", 14)} Restore</button></div></div></div>
            <div class="db-card"><div class="ico" style="color:var(--danger)">${HR.icon("alert", 20)}</div><div class="grow"><h4>Reset Data Karyawan</h4><p>Kembalikan seluruh data ke dataset awal hasil impor Excel. Tindakan ini menghapus perubahan Anda.</p><button class="btn sm ghost" id="db-reset" style="color:var(--danger)">${HR.icon("refresh", 14)} Reset Data</button></div></div>
          </div>

          <div class="divider"></div>
          <div class="row between wrap">
            <label class="switch"><input type="checkbox" id="db-auto" ${s.autoBackup ? "checked" : ""} /><span class="track"></span><span>Pengingat backup berkala</span></label>
            <span class="tiny muted">Terakhir disimpan: ${store.lastSaved ? store.lastSaved.toLocaleTimeString("id-ID") : "—"}</span>
          </div>
          <div class="mt-16" style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:12px 14px">
            <div class="row tiny muted" style="gap:8px">${HR.icon("info", 14)} <span><b>Catatan koneksi:</b> aplikasi ini berjalan sepenuhnya di browser tanpa server. Data tersimpan pada localStorage dan dapat dipindahkan antar perangkat melalui file Excel/JSON.</span></div>
          </div>
        </div>
      </div>`;
    }

    if (state.tab === "preferences") {
      return `<div class="card">
        <div class="card-head"><div><h3>Preferensi Operasional</h3><p>Pengaturan jam kerja, cuti, dan penggajian.</p></div></div>
        <div class="card-body">
          <form id="set-prefs">
            <div class="form-grid">
              <label class="field"><span class="field-label">Jam masuk kerja</span><input class="input" type="time" name="workStart" value="${U.esc(s.workStart)}" /></label>
              <label class="field"><span class="field-label">Jam keluar kerja</span><input class="input" type="time" name="workEnd" value="${U.esc(s.workEnd)}" /></label>
              <label class="field"><span class="field-label">Toleransi keterlambatan (menit)</span><input class="input" type="number" min="0" max="120" name="lateTolerance" value="${s.lateTolerance}" /></label>
              <label class="field"><span class="field-label">Kuota cuti tahunan (hari)</span><input class="input" type="number" min="0" max="30" name="annualLeave" value="${s.annualLeave}" /></label>
              <label class="field"><span class="field-label">Tanggal gajian</span><input class="input" type="number" min="1" max="31" name="payday" value="${s.payday}" /></label>
              <label class="field"><span class="field-label">Mata uang</span><select class="input select" name="currency"><option ${s.currency === "IDR" ? "selected" : ""}>IDR</option></select></label>
              <label class="field"><span class="field-label">Zona waktu</span><select class="input select" name="timezone"><option ${s.timezone === "Asia/Jakarta" ? "selected" : ""}>Asia/Jakarta</option><option ${s.timezone === "Asia/Makassar" ? "selected" : ""}>Asia/Makassar</option><option ${s.timezone === "Asia/Jayapura" ? "selected" : ""}>Asia/Jayapura</option></select></label>
              <label class="field"><span class="field-label">Metode pajak</span><input class="input" value="PPh 21 — tarif efektif sederhana" disabled /></label>
            </div>
            <div class="form-actions mt-16"><button type="submit" class="btn">${HR.icon("check", 15)} Simpan Preferensi</button></div>
          </form>
        </div>
      </div>`;
    }

    if (state.tab === "logs") {
      const q = state.logQ.toLowerCase();
      const logs = store.db.logs.filter((l) => !q || (l.action + " " + l.detail).toLowerCase().includes(q)).slice(0, 100);
      return `<div class="card">
        <div class="card-head"><div><h3>Log Aktivitas</h3><p>Jejak audit perubahan dan aktivitas pengguna.</p></div>
          <div class="row" style="gap:6px"><div class="search-inline" style="width:200px">${HR.icon("search", 14)}<input class="input" id="log-search" placeholder="Cari aktivitas…" value="${U.esc(state.logQ)}" style="height:32px" /></div>
          <button class="btn sm ghost" id="log-clear" style="color:var(--danger)">${HR.icon("trash", 14)} Bersihkan</button></div></div>
        <div class="table-wrap"><table class="table compact">
          <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead>
          <tbody>${logs.length ? logs.map((l) => `<tr><td class="tiny nowrap">${U.fmtDate(l.at.slice(0, 10), "short")} ${new Date(l.at).toTimeString().slice(0, 5)}</td><td class="tiny">${U.esc(store.userName(l.userId))}</td><td><span class="badge badge-brand">${U.esc(l.action)}</span></td><td class="tiny muted">${U.esc(l.detail)}</td></tr>`).join("") : `<tr><td colspan="4">${UI.empty({ icon: "list", title: "Tidak ada log" })}</td></tr>`}</tbody>
        </table></div>
        <div class="card-foot"><span class="tiny muted">Menampilkan ${logs.length} dari ${store.db.logs.length} log</span><span class="tiny muted">Audit log tersimpan maksimal 250 entri</span></div>
      </div>`;
    }

    return `<div class="card">
      <div class="card-head"><div><h3>Tentang ${U.esc(s.appName)}</h3><p>Human Capital Management System</p></div><span class="badge badge-brand">v${U.esc(s.version)}</span></div>
      <div class="card-body">
        <div class="row mb-24" style="gap:16px"><div class="brand-logo" style="width:64px;height:64px;font-size:30px;border-radius:18px">${U.esc(s.logoInitial)}</div>
          <div><h2 style="font-size:20px">${U.esc(s.appName)}</h2><p class="small muted">${U.esc(s.company)} · ${U.esc(s.tagline)}</p><p class="tiny muted">${U.esc(s.address)}</p></div></div>
        <div class="grid cols-2" style="gap:12px">
          ${[
            ["users", "Manajemen Karyawan", "Profil 360°, riwayat, dan data kepegawaian lengkap"],
            ["calendarCheck", "Absensi & Cuti", "Absensi harian, rekap matriks, dan persetujuan cuti"],
            ["folder", "Arsip Dokumen", "Penyimpanan dokumen dengan pemantauan masa berlaku"],
            ["graduation", "Training", "Katalog pelatihan, peserta, nilai, dan sertifikat"],
            ["wallet", "Payroll", "Perhitungan gaji, potongan, dan slip siap cetak"],
            ["chart", "Laporan", "7 jenis laporan dengan ekspor Excel dan cetak A4"],
            ["shield", "Multi-role", "Administrator, atasan, dan karyawan dengan hak akses"],
            ["database", "Database Lokal", "Backup JSON dan workbook Excel tanpa server"],
          ].map(([ic, t, d]) => `<div class="db-card"><div class="ico">${HR.icon(ic, 18)}</div><div><h4>${t}</h4><p style="margin:0">${d}</p></div></div>`).join("")}
        </div>
        <div class="divider"></div>
        <div class="grid cols-3" style="gap:16px">
          <div><div class="tiny muted">Akun administrator</div><div class="small">admin / admin123</div><div class="tiny muted">${store.db.users.length} akun pengguna</div></div>
          <div><div class="tiny muted">Penyimpanan</div><div class="small">${U.fileSize(store.storageBytes())} terpakai</div><div class="tiny muted">localStorage · offline-first</div></div>
          <div><div class="tiny muted">Dibangun dengan</div><div class="small">HTML · CSS · JavaScript</div><div class="tiny muted">Tanpa dependensi eksternal</div></div>
        </div>
      </div>
    </div>`;
  }

  function bindPanel(root) {
    const s = store.db.settings;
    const profileForm = root.querySelector("#set-profile");
    if (profileForm) {
      profileForm.onsubmit = (e) => {
        e.preventDefault();
        const f = UI.formData(profileForm);
        Object.assign(s, {
          appName: f.appName.trim() || "NusaHR", logoInitial: f.logoInitial.trim().toUpperCase().slice(0, 2) || "N",
          company: f.company.trim(), tagline: f.tagline.trim(), address: f.address.trim(), phone: f.phone.trim(),
          email: f.email.trim(), website: f.website.trim(), version: f.version.trim(), theme: f.theme,
        });
        store.save();
        store.log("Pengaturan", "Memperbarui profil aplikasi.");
        HR.app.applyTheme(s.theme);
        UI.toast("Profil aplikasi diperbarui.", "success");
        HR.app.renderShell();
      };
    }

    const permSave = root.querySelector("#perm-save");
    if (permSave) {
      permSave.onclick = () => {
        const perms = { admin: [], manager: [], employee: [] };
        PERMS.forEach((g) => g.items.forEach(([key]) => perms.admin.push(key)));
        U.$$("input[data-role]", root).forEach((cb) => {
          if (cb.checked) perms[cb.dataset.role].push(cb.dataset.perm);
        });
        store.db.perms = perms;
        store.save();
        store.log("Pengaturan", "Memperbarui matriks hak akses.");
        UI.toast("Hak akses disimpan. Menu pengguna akan menyesuaikan.", "success");
        setTimeout(() => HR.app.renderShell(), 300);
      };
    }

    const userAdd = root.querySelector("#user-add");
    if (userAdd) userAdd.onclick = () => userForm(null);
    U.$$("[data-user-edit]", root).forEach((b) => b.onclick = () => userForm(b.dataset.userEdit));
    U.$$("[data-user-del]", root).forEach((b) => b.onclick = () => deleteUser(b.dataset.userDel));

    const deptAdd = root.querySelector("#dept-add");
    if (deptAdd) deptAdd.onclick = () => deptForm(null);
    U.$$("[data-dept-edit]", root).forEach((b) => b.onclick = () => deptForm(b.dataset.deptEdit));
    U.$$("[data-dept-del]", root).forEach((b) => b.onclick = () => deleteDept(b.dataset.deptDel));

    const posAdd = root.querySelector("#pos-add");
    if (posAdd) posAdd.onclick = () => posForm(null);
    U.$$("[data-pos-edit]", root).forEach((b) => b.onclick = () => posForm(b.dataset.posEdit));
    U.$$("[data-pos-del]", root).forEach((b) => b.onclick = () => deletePos(b.dataset.posDel));

    if (state.tab === "database") bindDatabase(root);
    if (state.tab === "preferences") {
      const form = root.querySelector("#set-prefs");
      form.onsubmit = (e) => {
        e.preventDefault();
        const f = UI.formData(form);
        Object.assign(s, { workStart: f.workStart, workEnd: f.workEnd, lateTolerance: Number(f.lateTolerance) || 0, annualLeave: Number(f.annualLeave) || 0, payday: Number(f.payday) || 25, currency: f.currency, timezone: f.timezone });
        store.save();
        store.log("Pengaturan", "Memperbarui preferensi operasional.");
        UI.toast("Preferensi disimpan.", "success");
      };
    }
    if (state.tab === "logs") {
      const search = root.querySelector("#log-search");
      if (search) search.oninput = U.debounce(() => { state.logQ = search.value; HR.app.refresh(); }, 220);
      const clear = root.querySelector("#log-clear");
      if (clear) clear.onclick = () => {
        UI.confirm({ title: "Bersihkan log aktivitas?", message: "Seluruh riwayat log akan dihapus. Data lain tidak terpengaruh.", danger: true, confirmText: "Bersihkan" }).then((ok) => {
          if (!ok) return;
          store.db.logs = [];
          store.save(); UI.toast("Log dibersihkan.", "success"); HR.app.refresh();
        });
      };
    }
  }

  /* ---------------- user forms ---------------- */
  function userForm(id) {
    const u = id ? store.user(id) : null;
    const empOptions = store.db.employees.map((e) => `<option value="${e.id}" ${u && u.employeeId === e.id ? "selected" : ""}>${U.esc(e.name)} — ${U.esc(e.nip)}</option>`).join("");
    UI.modal({
      title: u ? "Edit Pengguna" : "Tambah Pengguna",
      size: "sm",
      body: `<div class="form-grid">
        <label class="field span-2"><span class="field-label">Username *</span><input class="input" id="uf-username" value="${U.esc(u ? u.username : "")}" /></label>
        <label class="field span-2"><span class="field-label">Password ${u ? "(kosongkan bila tidak diubah)" : "*"}</span><input class="input" type="text" id="uf-password" value="" placeholder="${u ? "••••••••" : "Minimal 6 karakter"}" /></label>
        <label class="field"><span class="field-label">Peran</span><select class="input select" id="uf-role">${[["admin", "Administrator"], ["manager", "Atasan / Manager"], ["employee", "Karyawan"]].map(([v, l]) => `<option value="${v}" ${u && u.role === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Status</span><select class="input select" id="uf-status"><option ${u && u.status === "Aktif" ? "selected" : ""}>Aktif</option><option ${u && u.status === "Nonaktif" ? "selected" : ""}>Nonaktif</option></select></label>
        <label class="field span-2"><span class="field-label">Tautkan ke karyawan</span><select class="input select" id="uf-emp">${empOptions}</select></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="uf-save">${HR.icon("check", 15)} Simpan</button>`,
      onMount: (root, close) => {
        root.querySelector("#uf-save").onclick = () => {
          const username = root.querySelector("#uf-username").value.trim().toLowerCase();
          const password = root.querySelector("#uf-password").value;
          if (!username) return UI.toast("Username wajib diisi.", "danger");
          if (!u && !password) return UI.toast("Password wajib diisi.", "danger");
          if (password && password.length < 6) return UI.toast("Password minimal 6 karakter.", "danger");
          if (store.db.users.some((x) => x.username.toLowerCase() === username && (!u || x.id !== u.id))) return UI.toast("Username sudah digunakan.", "danger");
          const data = { username, role: root.querySelector("#uf-role").value, status: root.querySelector("#uf-status").value, employeeId: root.querySelector("#uf-emp").value };
          if (u) {
            Object.assign(u, data);
            if (password) u.password = password;
          } else {
            store.db.users.push(Object.assign({ id: U.uid("u"), password, lastLogin: null, createdAt: new Date().toISOString() }, data));
          }
          store.save();
          store.log("Pengguna", `${u ? "Memperbarui" : "Menambahkan"} akun ${username}.`);
          close(); UI.toast("Akun pengguna tersimpan.", "success"); HR.app.refresh();
        };
      },
    });
  }

  function deleteUser(id) {
    const u = store.user(id);
    if (!u) return;
    if (u.id === store.currentUser().id) return UI.toast("Tidak dapat menghapus akun yang sedang digunakan.", "danger");
    UI.confirm({ title: "Hapus akun pengguna?", message: `Akun <b>${U.esc(u.username)}</b> tidak akan dapat mengakses aplikasi lagi.`, danger: true, confirmText: "Hapus akun" }).then((ok) => {
      if (!ok) return;
      store.db.users = store.db.users.filter((x) => x.id !== id);
      store.save(); store.log("Pengguna", `Menghapus akun ${u.username}.`); UI.toast("Akun dihapus.", "success"); HR.app.refresh();
    });
  }

  /* ---------------- department / position forms ---------------- */
  function deptForm(id) {
    const d = id ? store.dept(id) : null;
    UI.modal({
      title: d ? "Edit Departemen" : "Tambah Departemen", size: "sm",
      body: `<div class="form-grid">
        <label class="field"><span class="field-label">Kode *</span><input class="input" id="df-code" value="${U.esc(d ? d.code : "")}" placeholder="IT" /></label>
        <label class="field"><span class="field-label">Nama departemen *</span><input class="input" id="df-name" value="${U.esc(d ? d.name : "")}" /></label>
        <label class="field span-2"><span class="field-label">Kepala departemen</span><select class="input select" id="df-head"><option value="">—</option>${store.db.employees.map((e) => `<option value="${e.id}" ${d && d.headId === e.id ? "selected" : ""}>${U.esc(e.name)}</option>`).join("")}</select></label>
        <label class="field span-2"><span class="field-label">Deskripsi</span><textarea class="input textarea" id="df-desc">${U.esc(d ? d.description : "")}</textarea></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="df-save">${HR.icon("check", 15)} Simpan</button>`,
      onMount: (root, close) => {
        root.querySelector("#df-save").onclick = () => {
          const code = root.querySelector("#df-code").value.trim().toUpperCase();
          const name = root.querySelector("#df-name").value.trim();
          if (!code || !name) return UI.toast("Kode dan nama wajib diisi.", "danger");
          const data = { code, name, headId: root.querySelector("#df-head").value, description: root.querySelector("#df-desc").value.trim() };
          if (d) Object.assign(d, data); else store.db.departments.push(Object.assign({ id: U.uid("dep") }, data));
          store.save(); store.log("Departemen", `${d ? "Memperbarui" : "Menambahkan"} departemen ${name}.`);
          close(); UI.toast("Departemen tersimpan.", "success"); HR.app.refresh();
        };
      },
    });
  }

  function deleteDept(id) {
    const d = store.dept(id);
    const count = store.employeesOf(id).length;
    if (count) return UI.modal({ title: "Tidak dapat menghapus", size: "sm", body: `<p class="confirm-msg">Departemen <b>${U.esc(d.name)}</b> masih memiliki <b>${count} karyawan</b>. Pindahkan karyawan ke departemen lain terlebih dahulu.</p>`, footer: `<button class="btn" data-close>Mengerti</button>` });
    UI.confirm({ title: "Hapus departemen?", message: `Departemen <b>${U.esc(d.name)}</b> akan dihapus.`, danger: true, confirmText: "Hapus" }).then((ok) => {
      if (!ok) return;
      store.db.departments = store.db.departments.filter((x) => x.id !== id);
      store.db.positions = store.db.positions.filter((p) => p.departmentId !== id);
      store.save(); UI.toast("Departemen dihapus.", "success"); HR.app.refresh();
    });
  }

  function posForm(id) {
    const p = id ? store.pos(id) : null;
    UI.modal({
      title: p ? "Edit Jabatan" : "Tambah Jabatan", size: "sm",
      body: `<div class="form-grid">
        <label class="field span-2"><span class="field-label">Nama jabatan *</span><input class="input" id="pf-name" value="${U.esc(p ? p.name : "")}" /></label>
        <label class="field span-2"><span class="field-label">Departemen</span><select class="input select" id="pf-dept">${store.db.departments.map((d) => `<option value="${d.id}" ${p && p.departmentId === d.id ? "selected" : ""}>${U.esc(d.name)}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Level</span><input class="input" type="number" min="1" max="10" id="pf-level" value="${p ? p.level : 3}" /></label>
        <label class="field"><span class="field-label">Grade</span><input class="input" id="pf-grade" value="${U.esc(p ? p.grade : "G4")}" /></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="pf-save">${HR.icon("check", 15)} Simpan</button>`,
      onMount: (root, close) => {
        root.querySelector("#pf-save").onclick = () => {
          const name = root.querySelector("#pf-name").value.trim();
          if (!name) return UI.toast("Nama jabatan wajib diisi.", "danger");
          const data = { name, departmentId: root.querySelector("#pf-dept").value, level: Number(root.querySelector("#pf-level").value) || 3, grade: root.querySelector("#pf-grade").value.trim() };
          if (p) Object.assign(p, data); else store.db.positions.push(Object.assign({ id: U.uid("pos") }, data));
          store.save(); store.log("Jabatan", `${p ? "Memperbarui" : "Menambahkan"} jabatan ${name}.`);
          close(); UI.toast("Jabatan tersimpan.", "success"); HR.app.refresh();
        };
      },
    });
  }

  function deletePos(id) {
    const p = store.pos(id);
    const count = store.db.employees.filter((e) => e.positionId === id).length;
    if (count) return UI.modal({ title: "Tidak dapat menghapus", size: "sm", body: `<p class="confirm-msg">Jabatan <b>${U.esc(p.name)}</b> masih digunakan oleh <b>${count} karyawan</b>.</p>`, footer: `<button class="btn" data-close>Mengerti</button>` });
    UI.confirm({ title: "Hapus jabatan?", message: `Jabatan <b>${U.esc(p.name)}</b> akan dihapus.`, danger: true, confirmText: "Hapus" }).then((ok) => {
      if (!ok) return;
      store.db.positions = store.db.positions.filter((x) => x.id !== id);
      store.save(); UI.toast("Jabatan dihapus.", "success"); HR.app.refresh();
    });
  }

  /* ---------------- database actions ---------------- */
  function bindDatabase(root) {
    const s = store.db.settings;
    root.querySelector("#db-export").onclick = () => {
      U.downloadXlsx(`NusaHR-Database-${U.todayISO()}`, store.buildSheets());
      store.log("Database", "Export seluruh database ke workbook Excel.");
      UI.toast("Workbook Excel berhasil dibuat.", "success");
    };
    root.querySelector("#db-import").onclick = () => {
      if (HR.views.employees && HR.views.employees.importDialog) HR.views.employees.importDialog();
    };
    const syncBtn = root.querySelector("#db-sync-users");
    if (syncBtn) syncBtn.onclick = () => {
      const r = store.syncEmployeeUsers();
      UI.toast(r.added ? `${r.added} akun karyawan dibuat (username & password default = NIP).` : "Semua karyawan sudah memiliki akun.", r.added ? "success" : "info");
      HR.app.refresh();
    };
    root.querySelector("#db-backup").onclick = () => {
      const payload = JSON.stringify(store.db, null, 2);
      U.downloadText(`NusaHR-Backup-${U.todayISO()}.json`, payload, "application/json");
      s.lastBackup = new Date().toISOString();
      store.save();
      store.log("Database", "Membuat backup database JSON.");
      UI.toast("Backup database diunduh.", "success");
    };
    root.querySelector("#db-restore").onclick = () => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.onchange = async () => {
        const f = input.files[0];
        if (!f) return;
        try {
          const text = await U.readFile(f);
          const obj = JSON.parse(text);
          if (!obj.employees || !obj.settings) throw new Error("Struktur database tidak valid");
          const ok = await UI.confirm({ title: "Pulihkan database?", message: `Data saat ini akan diganti dengan backup <b>${U.esc(f.name)}</b> (${obj.employees.length} karyawan).`, danger: true, confirmText: "Pulihkan" });
          if (!ok) return;
          store.replaceDb(obj);
          UI.toast("Database berhasil dipulihkan.", "success");
          setTimeout(() => HR.app.renderShell(), 400);
        } catch (e) {
          UI.toast("Gagal memulihkan: " + e.message, "danger", 6000);
        }
      };
      input.click();
    };
    root.querySelector("#db-reset").onclick = () => {
      UI.confirm({ title: "Reset data karyawan?", message: "Seluruh perubahan Anda akan hilang dan data dikembalikan ke dataset awal hasil impor Excel.", danger: true, confirmText: "Reset sekarang" }).then((ok) => {
        if (!ok) return;
        store.resetDemo();
        UI.toast("Data karyawan dimuat ulang.", "success");
        setTimeout(() => HR.app.renderShell(), 400);
      });
    };
    root.querySelector("#db-auto").onchange = (e) => {
      s.autoBackup = e.target.checked;
      store.save();
      UI.toast(`Pengingat backup ${s.autoBackup ? "diaktifkan" : "dinonaktifkan"}.`, "info");
    };
  }
})();
