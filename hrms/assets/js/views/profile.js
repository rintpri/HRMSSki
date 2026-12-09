/* =========================================================
   NusaHR — My Profile
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const view = (HR.views.profile = {
    title: "Profil Saya",
    render() {
      const emp = store.currentEmployee();
      const user = store.currentUser();
      if (!emp) {
        return `<div class="card">${UI.empty({
          icon: "user",
          title: "Profil belum tertaut",
          text: "Akun Anda belum terhubung ke data karyawan. Hubungi administrator untuk menautkan profil.",
        })}</div>`;
      }

      const month = U.monthKey(U.todayISO());
      const sum = store.attendanceSummary(emp.id, month);
      const leave = store.leaveBalance(emp.id);
      const docs = store.db.documents.filter((d) => d.employeeId === emp.id).length;
      const trainings = store.db.participants.filter((p) => p.employeeId === emp.id).length;
      const slips = store.db.payrolls.filter((r) => r.status !== "Draft" && r.items.some((i) => i.employeeId === emp.id)).length;
      const manager = emp.managerId ? store.employee(emp.managerId) : null;
      const edu = (emp.education || [])[0];

      return `
      ${UI.pageHeader({
        title: "Profil Saya",
        subtitle: "Kelola informasi kontak, keamanan akun, dan lihat ringkasan data kepegawaian Anda.",
        eyebrow: "Akun Pribadi",
        actions: `<button class="btn ghost" id="pf-print">${HR.icon("printer", 16)} Cetak Profil</button>
          <button class="btn" id="pf-edit">${HR.icon("edit", 16)} Edit Profil</button>`,
      })}

      <div class="card mb-16">
        <div class="card-body">
          <div class="profile-hero" style="border-bottom:0;padding-bottom:0;margin-bottom:0">
            ${U.avatar(emp.name, 80)}
            <div class="grow">
              <div class="between wrap" style="align-items:flex-start">
                <div>
                  <div class="row wrap" style="gap:9px">
                    <h2 style="font-size:23px">${U.esc(emp.name)}</h2>
                    ${UI.statusBadge(emp.status)}
                  </div>
                  <div class="sub">${U.esc(store.posName(emp.positionId))} · ${U.esc(store.deptName(emp.departmentId))}</div>
                  <div class="profile-meta">
                    <span class="chip">${U.esc(emp.nip)}</span>
                    <span class="chip">${U.esc(emp.employmentType)}</span>
                    <span class="chip">${HR.icon("calendar", 12)} Bergabung ${U.fmtDate(emp.joinDate)}</span>
                    ${manager ? `<span class="chip">${HR.icon("user", 12)} Atasan: ${U.esc(manager.name)}</span>` : ""}
                  </div>
                </div>
                <div class="right">
                  <div class="tiny muted">Masa kerja</div>
                  <div class="strong" style="font-size:16px">${U.tenure(emp.joinDate, emp.endDate)}</div>
                </div>
              </div>
              <div class="detail-stats">
                <div class="detail-stat"><span>Kehadiran Bulan Ini</span><strong>${sum.rate}%</strong></div>
                <div class="detail-stat"><span>Sisa Cuti</span><strong>${leave.remaining} hari</strong></div>
                <div class="detail-stat"><span>Dokumen</span><strong>${docs}</strong></div>
                <div class="detail-stat"><span>Training</span><strong>${trainings}</strong></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid split">
        <div class="grid" style="gap:16px">
          <div class="card">
            <div class="card-head"><div><h3>Data Pribadi</h3><p>Informasi identitas dan kontak Anda</p></div>
              <button class="btn sm ghost" id="pf-edit2">${HR.icon("edit", 14)} Ubah</button></div>
            <div class="card-body">
              <div class="info-grid">
                <div class="info-item"><span>Nama Lengkap</span><div>${U.esc(emp.name)}</div></div>
                <div class="info-item"><span>NIP</span><div>${U.esc(emp.nip)}</div></div>
                <div class="info-item"><span>Jenis Kelamin</span><div>${emp.gender === "P" ? "Perempuan" : "Laki-laki"}</div></div>
                <div class="info-item"><span>Tempat, Tanggal Lahir</span><div>${U.esc(emp.birthPlace || "-")}, ${U.fmtDate(emp.birthDate)}</div></div>
                <div class="info-item"><span>Agama</span><div>${U.esc(emp.religion || "-")}</div></div>
                <div class="info-item"><span>Status Pernikahan</span><div>${U.esc(emp.maritalStatus || "-")}</div></div>
                <div class="info-item"><span>Email</span><div>${U.esc(emp.email || "-")}</div></div>
                <div class="info-item"><span>Telepon</span><div>${U.esc(emp.phone || "-")}</div></div>
                <div class="info-item"><span>Alamat</span><div>${U.esc(emp.address || "-")}</div></div>
                <div class="info-item"><span>Kota / Provinsi</span><div>${U.esc(emp.city || "-")} / ${U.esc(emp.province || "-")}</div></div>
                <div class="info-item"><span>Kode Pos</span><div>${U.esc(emp.postalCode || "-")}</div></div>
                <div class="info-item"><span>Golongan Darah</span><div>${U.esc(emp.bloodType || "-")}</div></div>
              </div>
              <div class="divider"></div>
              <div class="info-grid">
                <div class="info-item"><span>Kontak Darurat</span><div>${U.esc(emp.emergencyName || "-")}</div></div>
                <div class="info-item"><span>Hubungan</span><div>${U.esc(emp.emergencyRelation || "-")}</div></div>
                <div class="info-item"><span>Telepon Darurat</span><div>${U.esc(emp.emergencyPhone || "-")}</div></div>
                <div class="info-item"><span>Pendidikan</span><div>${edu ? `${U.esc(edu.level)} · ${U.esc(edu.institution || "-")}` : "-"}</div></div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head"><h3>Kepegawaian</h3></div>
            <div class="card-body">
              <div class="info-grid">
                <div class="info-item"><span>Departemen</span><div>${U.esc(store.deptName(emp.departmentId))}</div></div>
                <div class="info-item"><span>Jabatan</span><div>${U.esc(store.posName(emp.positionId))}</div></div>
                <div class="info-item"><span>Atasan Langsung</span><div>${manager ? U.esc(manager.name) : "—"}</div></div>
                <div class="info-item"><span>Status Karyawan</span><div>${UI.statusBadge(emp.status)}</div></div>
                <div class="info-item"><span>Tanggal Masuk</span><div>${U.fmtDate(emp.joinDate)}</div></div>
                <div class="info-item"><span>Tanggal Selesai</span><div>${emp.endDate ? U.fmtDate(emp.endDate) : "—"}</div></div>
                <div class="info-item"><span>Bank</span><div>${U.esc(emp.bankName || "-")} · ${U.esc(emp.bankAccount || "-")}</div></div>
                <div class="info-item"><span>NPWP</span><div>${U.esc(emp.npwp || "-")}</div></div>
                <div class="info-item"><span>BPJS Kesehatan</span><div>${U.esc(emp.bpjsKes || "-")}</div></div>
                <div class="info-item"><span>BPJS Ketenagakerjaan</span><div>${U.esc(emp.bpjsTk || "-")}</div></div>
              </div>
              ${(emp.skills || []).length ? `<div class="divider"></div><div class="tiny muted mb-8">Keahlian</div><div class="row wrap" style="gap:6px">${emp.skills.map((s) => `<span class="chip">${U.esc(s)}</span>`).join("")}</div>` : ""}
            </div>
          </div>
        </div>

        <div class="grid" style="gap:16px">
          <div class="card">
            <div class="card-head"><div><h3>Keamanan Akun</h3><p>Kredensial akses aplikasi</p></div><span class="badge badge-success">Aktif</span></div>
            <div class="card-body">
              <div class="info-grid" style="grid-template-columns:1fr;gap:12px">
                <div class="info-item"><span>Username</span><div class="strong">${U.esc(user.username)}</div></div>
                <div class="info-item"><span>Peran</span><div>${UI.badge(store.roleLabel(), user.role === "admin" ? "brand" : user.role === "manager" ? "info" : "muted")}</div></div>
                <div class="info-item"><span>Terakhir Login</span><div>${user.lastLogin ? U.fmtDate(user.lastLogin.slice(0, 10)) + " · " + new Date(user.lastLogin).toTimeString().slice(0, 5) : "—"}</div></div>
                <div class="info-item"><span>Password</span><div>••••••••</div></div>
              </div>
              <div class="divider"></div>
              <button class="btn ghost block" id="pf-pass">${HR.icon("lock", 15)} Ubah Password</button>
            </div>
          </div>

          <div class="card">
            <div class="card-head"><h3>Ringkasan Saya</h3></div>
            <div class="card-body">
              <div class="row between mb-12"><div><div class="tiny muted">Kehadiran bulan ini</div><div class="strong">${sum.Hadir} hadir · ${sum.Terlambat} terlambat</div></div>${UI.ring(sum.rate, 62, "#4f46e5")}</div>
              <div class="row between tiny mb-8"><span class="muted">Cuti tahunan terpakai</span><b>${leave.used} / ${leave.quota} hari</b></div>
              ${UI.progress((leave.used / (leave.quota || 1)) * 100, "brand")}
              <div class="divider"></div>
              <div class="list" style="margin:0 -18px -18px">
                <div class="list-item" style="padding:11px 18px"><div class="kpi-ic" style="width:30px;height:30px;border-radius:8px">${HR.icon("fileText", 14)}</div><div class="list-main"><strong>${slips} slip gaji</strong><span>Tersedia di menu Payslip</span></div></div>
                <div class="list-item" style="padding:11px 18px"><div class="kpi-ic info" style="width:30px;height:30px;border-radius:8px">${HR.icon("folder", 14)}</div><div class="list-main"><strong>${docs} dokumen</strong><span>Arsip pribadi Anda</span></div></div>
                <div class="list-item" style="padding:11px 18px"><div class="kpi-ic violet" style="width:30px;height:30px;border-radius:8px">${HR.icon("graduation", 14)}</div><div class="list-main"><strong>${trainings} training</strong><span>Riwayat pelatihan</span></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    },

    mount(root) {
      const emp = store.currentEmployee();
      if (!emp) return;
      const bind = (id, fn) => { const el = root.querySelector(id); if (el) el.onclick = fn; };
      bind("#pf-edit", () => openEdit(emp));
      bind("#pf-edit2", () => openEdit(emp));
      bind("#pf-print", () => printProfile(emp));
      bind("#pf-pass", () => openPassword());
    },
  });

  function openEdit(emp) {
    UI.modal({
      title: "Edit Profil Saya",
      subtitle: "Perbarui informasi kontak dan data pribadi Anda.",
      size: "lg",
      body: `<div class="form-grid">
        <label class="field"><span class="field-label">Email</span><input class="input" id="pe-email" type="email" value="${U.esc(emp.email || "")}" /></label>
        <label class="field"><span class="field-label">Telepon / WhatsApp</span><input class="input" id="pe-phone" value="${U.esc(emp.phone || "")}" /></label>
        <label class="field span-2"><span class="field-label">Alamat domisili</span><input class="input" id="pe-address" value="${U.esc(emp.address || "")}" /></label>
        <label class="field"><span class="field-label">Kota</span><input class="input" id="pe-city" value="${U.esc(emp.city || "")}" /></label>
        <label class="field"><span class="field-label">Provinsi</span><input class="input" id="pe-province" value="${U.esc(emp.province || "")}" /></label>
        <label class="field"><span class="field-label">Kode pos</span><input class="input" id="pe-postal" value="${U.esc(emp.postalCode || "")}" /></label>
        <label class="field"><span class="field-label">Golongan darah</span><select class="input select" id="pe-blood"><option value="">—</option>${["A", "B", "O", "AB"].map((x) => `<option ${emp.bloodType === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Nama kontak darurat</span><input class="input" id="pe-ename" value="${U.esc(emp.emergencyName || "")}" /></label>
        <label class="field"><span class="field-label">Hubungan</span><input class="input" id="pe-erel" value="${U.esc(emp.emergencyRelation || "")}" /></label>
        <label class="field"><span class="field-label">Telepon darurat</span><input class="input" id="pe-ephone" value="${U.esc(emp.emergencyPhone || "")}" /></label>
        <label class="field"><span class="field-label">Nama bank</span><input class="input" id="pe-bank" value="${U.esc(emp.bankName || "")}" /></label>
        <label class="field"><span class="field-label">No. rekening</span><input class="input" id="pe-rek" value="${U.esc(emp.bankAccount || "")}" /></label>
        <label class="field"><span class="field-label">Atas nama</span><input class="input" id="pe-holder" value="${U.esc(emp.bankHolder || "")}" /></label>
        <label class="field"><span class="field-label">NPWP</span><input class="input" id="pe-npwp" value="${U.esc(emp.npwp || "")}" /></label>
        <label class="field span-2"><span class="field-label">Keahlian (pisahkan dengan koma)</span><input class="input" id="pe-skills" value="${U.esc((emp.skills || []).join(", "))}" /></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="pe-save">${HR.icon("check", 15)} Simpan Perubahan</button>`,
      onMount: (root, close) => {
        root.querySelector("#pe-save").onclick = () => {
          const v = (id) => root.querySelector(id).value.trim();
          Object.assign(emp, {
            email: v("#pe-email"), phone: v("#pe-phone"), address: v("#pe-address"),
            city: v("#pe-city"), province: v("#pe-province"), postalCode: v("#pe-postal"),
            bloodType: v("#pe-blood"), emergencyName: v("#pe-ename"), emergencyRelation: v("#pe-erel"),
            emergencyPhone: v("#pe-ephone"), bankName: v("#pe-bank"), bankAccount: v("#pe-rek"),
            bankHolder: v("#pe-holder"), npwp: v("#pe-npwp"),
            skills: v("#pe-skills").split(",").map((s) => s.trim()).filter(Boolean),
          });
          if (!store.save()) return;
          store.log("Profil", "Memperbarui data profil pribadi.");
          close();
          UI.toast("Profil berhasil diperbarui.", "success");
          HR.app.refresh();
        };
      },
    });
  }

  function openPassword() {
    const user = store.currentUser();
    if (!user) return;
    UI.modal({
      title: "Ubah Password",
      subtitle: "Password default akun karyawan adalah NIP. Gunakan password baru minimal 6 karakter.",
      size: "sm",
      body: `<div class="form-grid">
        <label class="field span-2"><span class="field-label">Password saat ini *</span><input class="input" type="password" id="pw-current" autocomplete="current-password" /></label>
        <label class="field span-2"><span class="field-label">Password baru *</span><input class="input" type="password" id="pw-new" autocomplete="new-password" placeholder="Minimal 6 karakter" /></label>
        <label class="field span-2"><span class="field-label">Konfirmasi password baru *</span><input class="input" type="password" id="pw-confirm" autocomplete="new-password" /></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="pw-save">${HR.icon("lock", 15)} Perbarui Password</button>`,
      onMount: (root, close) => {
        root.querySelector("#pw-save").onclick = () => {
          const cur = root.querySelector("#pw-current").value;
          const next = root.querySelector("#pw-new").value;
          const conf = root.querySelector("#pw-confirm").value;
          if (!next || next.length < 6) return UI.toast("Password baru minimal 6 karakter.", "danger");
          if (next !== conf) return UI.toast("Konfirmasi password tidak cocok.", "danger");
          const res = store.changePassword(user.id, cur, next);
          if (!res.ok) return UI.toast(res.error, "danger");
          close();
          UI.toast("Password berhasil diperbarui.", "success");
        };
      },
    });
  }

  function printProfile(emp) {
    const rows = [
      ["Nama Lengkap", emp.name], ["NIP", emp.nip],
      ["Jenis Kelamin", emp.gender === "P" ? "Perempuan" : "Laki-laki"],
      ["Tempat / Tgl Lahir", `${emp.birthPlace || "-"}, ${U.fmtDate(emp.birthDate)}`],
      ["Agama", emp.religion || "-"], ["Status Pernikahan", emp.maritalStatus || "-"],
      ["Email", emp.email || "-"], ["Telepon", emp.phone || "-"],
      ["Alamat", emp.address || "-"], ["Kota / Provinsi", `${emp.city || "-"} / ${emp.province || "-"}`],
      ["Departemen", store.deptName(emp.departmentId)], ["Jabatan", store.posName(emp.positionId)],
      ["Status Karyawan", emp.status], ["Tipe Kerja", emp.employmentType],
      ["Tanggal Masuk", U.fmtDate(emp.joinDate)], ["Masa Kerja", U.tenure(emp.joinDate, emp.endDate)],
      ["Atasan Langsung", emp.managerId ? store.employeeName(emp.managerId) : "-"],
      ["Bank", `${emp.bankName || "-"} · ${emp.bankAccount || "-"}`], ["NPWP", emp.npwp || "-"],
      ["Kontak Darurat", `${emp.emergencyName || "-"} (${emp.emergencyRelation || "-"}) · ${emp.emergencyPhone || "-"}`],
    ];
    const html = `${UI.printHeader("Profil Karyawan", `Data kepegawaian — ${emp.nip}`)}
      <table class="pr-table"><tbody>${rows.map(([k, v]) => `<tr><td style="width:32%;background:#f8fafc;font-weight:600">${U.esc(k)}</td><td>${U.esc(v)}</td></tr>`).join("")}</tbody></table>
      <div class="pr-note">Pendidikan: ${(emp.education || []).map((x) => `${U.esc(x.level)}${x.institution ? " " + U.esc(x.institution) : ""}${x.year ? " (" + U.esc(x.year) + ")" : ""}`).join("; ") || "-"}<br/>Keahlian: ${(emp.skills || []).join(", ") || "-"}</div>
      ${UI.printSign("Dibuat oleh", "Disetujui oleh", store.currentEmployee() ? store.currentEmployee().name : "Karyawan", store.employeeName(emp.managerId) || emp.name)}
      ${UI.printFooter()}`;
    UI.print(html, "Profil " + emp.name);
  }
})();
