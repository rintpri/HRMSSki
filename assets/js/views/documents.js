/* =========================================================
   NusaHR — Documents & Archive
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const CATEGORIES = ["KTP", "NPWP", "Kontrak Kerja", "Ijazah", "Sertifikat", "BPJS", "Lainnya"];
  const state = (HR.viewState.documents = Object.assign(
    { q: "", emp: "", category: "", status: "", page: 1, perPage: 12 },
    HR.viewState.documents || {}
  ));

  const canManage = () => store.can("documents.manage");

  function scopeDocs() {
    return store.isEmployee() ? store.db.documents.filter((d) => d.employeeId === (store.currentEmployee() || {}).id) : store.db.documents;
  }

  function expiryInfo(d) {
    if (!d.expiryDate) return { tone: "muted", label: "Seumur hidup", days: null };
    const days = U.diffDays(U.todayISO(), d.expiryDate);
    if (days < 0) return { tone: "danger", label: "Kedaluwarsa", days };
    if (days <= 60) return { tone: "warn", label: days + " hari lagi", days };
    return { tone: "success", label: "Berlaku", days };
  }

  function filtered() {
    let list = scopeDocs().slice();
    const q = state.q.trim().toLowerCase();
    if (q) list = list.filter((d) => [d.name, d.category, d.number, store.employeeName(d.employeeId)].join(" ").toLowerCase().includes(q));
    if (state.emp) list = list.filter((d) => d.employeeId === state.emp);
    if (state.category) list = list.filter((d) => d.category === state.category);
    if (state.status === "expiring") list = list.filter((d) => { const i = expiryInfo(d); return i.days !== null && i.days <= 60; });
    if (state.status === "expired") list = list.filter((d) => { const i = expiryInfo(d); return i.days !== null && i.days < 0; });
    if (state.status === "valid") list = list.filter((d) => { const i = expiryInfo(d); return i.days === null || i.days > 60; });
    return U.sortBy(list, (d) => d.uploadedAt || "", -1);
  }

  const view = (HR.views.documents = {
    title: "Dokumen & Arsip",
    render(params) {
      const q = (params && params.query) || {};
      if (q.status) { state.status = q.status; }
      if (q.emp) { state.emp = q.emp; }
      const all = filtered();
      const pages = Math.max(1, Math.ceil(all.length / state.perPage));
      if (state.page > pages) state.page = pages;
      const rows = all.slice((state.page - 1) * state.perPage, state.page * state.perPage);
      const base = scopeDocs();
      const expiring = base.filter((d) => { const i = expiryInfo(d); return i.days !== null && i.days >= 0 && i.days <= 60; });
      const expired = base.filter((d) => { const i = expiryInfo(d); return i.days !== null && i.days < 0; });
      const isEmp = store.isEmployee();

      return `
      ${UI.pageHeader({
        title: isEmp ? "Dokumen Saya" : "Dokumen & Arsip Karyawan",
        subtitle: isEmp ? "Akses dan unduh dokumen pribadi Anda yang tersimpan di sistem." : "Pusat arsip digital: kontrak, identitas, sertifikat, dan dokumen penting lainnya.",
        actions: `${!isEmp ? `<button class="btn ghost" id="doc-export">${HR.icon("download", 16)} Export</button><button class="btn ghost" id="doc-print">${HR.icon("printer", 16)} Cetak Daftar</button>` : ""}
          ${canManage() ? `<button class="btn" id="doc-add">${HR.icon("upload", 16)} Unggah Dokumen</button>` : ""}`,
      })}

      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Dokumen</div><div class="kpi-value">${base.length}</div></div><div class="kpi-ic">${HR.icon("folder", 19)}</div></div><div class="kpi-sub">${new Set(base.map((d) => d.category)).size} kategori</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Akan Kedaluwarsa</div><div class="kpi-value">${expiring.length}</div></div><div class="kpi-ic warn">${HR.icon("clock", 19)}</div></div><div class="kpi-sub">Dalam 60 hari ke depan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Kedaluwarsa</div><div class="kpi-value">${expired.length}</div></div><div class="kpi-ic danger">${HR.icon("alert", 19)}</div></div><div class="kpi-sub">Perlu pembaruan segera</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Karyawan Terarsip</div><div class="kpi-value">${new Set(base.map((d) => d.employeeId)).size}</div></div><div class="kpi-ic info">${HR.icon("users", 19)}</div></div><div class="kpi-sub">Memiliki dokumen tersimpan</div></div>
      </div>

      <div class="card">
        <div class="tbl-toolbar">
          <div class="search-inline">${HR.icon("search", 16)}<input class="input" id="doc-search" placeholder="Cari nama dokumen / nomor…" value="${U.esc(state.q)}" /></div>
          ${!isEmp ? `<select class="input select" id="doc-emp"><option value="">Semua Karyawan</option>${store.db.employees.map((e) => `<option value="${e.id}" ${state.emp === e.id ? "selected" : ""}>${U.esc(e.name)}</option>`).join("")}</select>` : ""}
          <select class="input select" id="doc-cat"><option value="">Semua Kategori</option>${CATEGORIES.map((c) => `<option ${state.category === c ? "selected" : ""}>${c}</option>`).join("")}</select>
          <select class="input select" id="doc-status"><option value="">Semua Status</option><option value="valid" ${state.status === "valid" ? "selected" : ""}>Berlaku</option><option value="expiring" ${state.status === "expiring" ? "selected" : ""}>Akan Kedaluwarsa</option><option value="expired" ${state.status === "expired" ? "selected" : ""}>Kedaluwarsa</option></select>
          <span class="tiny muted" style="margin-left:auto">${all.length} dokumen</span>
        </div>
        <div class="card-body">
          ${rows.length ? `<div class="doc-grid">${rows.map((d) => {
            const e = store.employee(d.employeeId) || {};
            const info = expiryInfo(d);
            const isImg = /jpg|jpeg|png/i.test(d.fileType || "") || /^data:image/i.test(d.dataUrl || "");
            return `<div class="doc-card" data-docopen="${d.id}">
              <div class="doc-top"><div class="doc-ic ${isImg ? "img" : ""}">${HR.icon(isImg ? "file" : "fileText", 18)}</div>
                <div class="grow"><h4>${U.esc(d.name)}</h4><div class="doc-sub">${U.esc(d.category)}${d.number ? " · " + U.esc(U.truncate(d.number, 18)) : ""}</div></div>
              </div>
              ${!isEmp ? `<div class="row" style="gap:7px">${U.avatar(e.name, 22)}<span class="tiny muted">${U.esc(e.name || "-")}</span></div>` : ""}
              <div class="row between tiny muted"><span>${d.issuedDate ? U.fmtDate(d.issuedDate, "short") : "—"}</span><span>${d.expiryDate ? "s/d " + U.fmtDate(d.expiryDate, "short") : "Tanpa masa berlaku"}</span></div>
              <div class="doc-foot">${UI.badge(info.label, info.tone)}
                <div class="row" style="gap:2px"><button class="icon-btn" title="Unduh" data-docdl="${d.id}">${HR.icon("download", 15)}</button>${canManage() ? `<button class="icon-btn danger" title="Hapus" data-docdel="${d.id}">${HR.icon("trash", 15)}</button>` : ""}</div>
              </div>
            </div>`;
          }).join("")}</div>` : UI.empty({ icon: "folder", title: "Tidak ada dokumen", text: canManage() ? "Unggah dokumen pertama untuk mulai membangun arsip digital." : "Dokumen belum tersedia.", action: canManage() ? `<button class="btn sm" id="doc-add2">${HR.icon("upload", 14)} Unggah Dokumen</button>` : "" })}
        </div>
        ${all.length > state.perPage ? `<div class="tbl-foot"><span class="tiny muted">Menampilkan ${rows.length} dari ${all.length}</span><div class="pagination"><button class="page-btn" data-dpage="prev" ${state.page === 1 ? "disabled" : ""}>${HR.icon("chevronLeft", 13)}</button><span class="page-btn active">${state.page} / ${pages}</span><button class="page-btn" data-dpage="next" ${state.page === pages ? "disabled" : ""}>${HR.icon("chevronRight", 13)}</button></div></div>` : ""}
      </div>`;
    },

    mount(root) {
      const search = root.querySelector("#doc-search");
      if (search) search.oninput = U.debounce(() => { state.q = search.value; state.page = 1; HR.app.refresh(); }, 240);
      const emp = root.querySelector("#doc-emp");
      if (emp) emp.onchange = () => { state.emp = emp.value; state.page = 1; HR.app.refresh(); };
      const cat = root.querySelector("#doc-cat");
      if (cat) cat.onchange = () => { state.category = cat.value; state.page = 1; HR.app.refresh(); };
      const st = root.querySelector("#doc-status");
      if (st) st.onchange = () => { state.status = st.value; state.page = 1; HR.app.refresh(); };
      U.$$("[data-dpage]", root).forEach((b) => b.onclick = () => { if (b.dataset.dpage === "prev") state.page = Math.max(1, state.page - 1); else state.page++; HR.app.refresh(); });
      const add = root.querySelector("#doc-add") || root.querySelector("#doc-add2");
      if (add) add.onclick = () => openUpload();
      const exp = root.querySelector("#doc-export");
      if (exp) exp.onclick = () => {
        const list = filtered();
        U.downloadXlsx("Arsip-Dokumen", [{ name: "Dokumen", rows: [["Nama Dokumen", "Karyawan", "Kategori", "Nomor", "Tanggal Terbit", "Berlaku Sampai", "Tipe", "Ukuran"]].concat(list.map((d) => [d.name, store.employeeName(d.employeeId), d.category, d.number || "", d.issuedDate || "", d.expiryDate || "", d.fileType || "", U.fileSize(d.fileSize)])), widths: [32, 24, 16, 20, 14, 14, 10, 10] }]);
        UI.toast(`${list.length} dokumen diekspor.`, "success");
      };
      const print = root.querySelector("#doc-print");
      if (print) print.onclick = printList;
      U.$$("[data-docdl]", root).forEach((b) => b.onclick = (e) => { e.stopPropagation(); download(store.db.documents.find((d) => d.id === b.dataset.docdl)); });
      U.$$("[data-docdel]", root).forEach((b) => b.onclick = (e) => { e.stopPropagation(); removeDoc(b.dataset.docdel); });
      U.$$("[data-docopen]", root).forEach((card) => card.onclick = (e) => { if (!e.target.closest("button")) openDetail(card.dataset.docopen); });
    },

    openUpload,
    download,
  });

  function openUpload(presetEmp, onDone) {
    if (!canManage()) return UI.toast("Anda tidak memiliki izin mengunggah dokumen.", "danger");
    const empId = presetEmp || (store.isEmployee() ? store.currentEmployee().id : "");
    let fileData = { dataUrl: "", fileType: "PDF", fileSize: 0 };
    UI.modal({
      title: "Unggah Dokumen",
      subtitle: "File disimpan secara lokal di browser (maks. 350 KB per file).",
      size: "md",
      body: `<div class="form-grid">
        <label class="field span-2"><span class="field-label">Karyawan *</span><select class="input select" id="du-emp">${store.db.employees.map((e) => `<option value="${e.id}" ${e.id === empId ? "selected" : ""}>${U.esc(e.name)} — ${U.esc(e.nip)}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Kategori *</span><select class="input select" id="du-cat">${CATEGORIES.map((c) => `<option>${c}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Nomor dokumen</span><input class="input" id="du-number" placeholder="Opsional" /></label>
        <label class="field span-2"><span class="field-label">Nama dokumen *</span><input class="input" id="du-name" placeholder="Contoh: Perjanjian Kerja — Budi Santoso" /></label>
        <label class="field"><span class="field-label">Tanggal terbit</span><input class="input" type="date" id="du-issued" value="${U.todayISO()}" /></label>
        <label class="field"><span class="field-label">Berlaku sampai</span><input class="input" type="date" id="du-expiry" /></label>
        <label class="field span-2"><span class="field-label">File (PDF / JPG / PNG, maks. 350 KB)</span><input class="input" type="file" id="du-file" accept=".pdf,.jpg,.jpeg,.png" /></label>
        <div class="field span-2"><div id="du-fileinfo" class="tiny muted">Belum ada file dipilih — metadata saja tetap dapat disimpan.</div></div>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="du-save">${HR.icon("upload", 15)} Simpan Dokumen</button>`,
      onMount: (root, close) => {
        const file = root.querySelector("#du-file");
        const info = root.querySelector("#du-fileinfo");
        file.onchange = async () => {
          const f = file.files[0];
          if (!f) return;
          if (f.size > 350 * 1024) {
            fileData = { dataUrl: "", fileType: (f.name.split(".").pop() || "PDF").toUpperCase(), fileSize: f.size };
            info.innerHTML = `<span style="color:var(--warn)">File ${U.fileSize(f.size)} melebihi 350 KB — hanya metadata yang disimpan. Kompres file atau unggah versi lebih kecil.</span>`;
            return;
          }
          try {
            const dataUrl = await U.readFile(f, "dataurl");
            fileData = { dataUrl, fileType: (f.name.split(".").pop() || "PDF").toUpperCase(), fileSize: f.size };
            info.innerHTML = `<span style="color:var(--success)">File siap: ${U.esc(f.name)} (${U.fileSize(f.size)})</span>`;
          } catch (e) {
            info.innerHTML = `<span style="color:var(--danger)">Gagal membaca file.</span>`;
          }
        };
        root.querySelector("#du-save").onclick = () => {
          const name = root.querySelector("#du-name").value.trim();
          if (!name) return UI.toast("Nama dokumen wajib diisi.", "danger");
          const doc = {
            id: U.uid("doc"), employeeId: root.querySelector("#du-emp").value, name,
            category: root.querySelector("#du-cat").value, number: root.querySelector("#du-number").value.trim(),
            issuedDate: root.querySelector("#du-issued").value, expiryDate: root.querySelector("#du-expiry").value,
            fileType: fileData.fileType, fileSize: fileData.fileSize, dataUrl: fileData.dataUrl,
            note: "", uploadedBy: (store.currentEmployee() || {}).id || null, uploadedAt: new Date().toISOString(),
          };
          store.db.documents.unshift(doc);
          if (!store.save()) return;
          store.log("Dokumen", `Mengunggah dokumen ${name} untuk ${store.employeeName(doc.employeeId)}.`);
          close();
          UI.toast("Dokumen berhasil disimpan.", "success");
          if (onDone) onDone();
          else HR.app.refresh();
        };
      },
    });
  }

  function openDetail(id) {
    const d = store.db.documents.find((x) => x.id === id);
    if (!d) return;
    const e = store.employee(d.employeeId) || {};
    const info = expiryInfo(d);
    UI.modal({
      title: "Detail Dokumen",
      size: "md",
      body: `<div class="row mb-16" style="gap:14px">
          <div class="doc-ic ${/jpg|png/i.test(d.fileType || "") ? "img" : ""}" style="width:52px;height:52px;border-radius:14px">${HR.icon("fileText", 24)}</div>
          <div><h3 style="font-size:16px">${U.esc(d.name)}</h3><div class="tiny muted">${U.esc(d.category)} · ${U.esc(d.fileType || "PDF")} · ${U.fileSize(d.fileSize)}</div></div>
        </div>
        <div class="info-grid">
          <div class="info-item"><span>Karyawan</span><div>${U.esc(e.name || "-")} (${U.esc(e.nip || "-")})</div></div>
          <div class="info-item"><span>Nomor Dokumen</span><div>${U.esc(d.number || "—")}</div></div>
          <div class="info-item"><span>Tanggal Terbit</span><div>${d.issuedDate ? U.fmtDate(d.issuedDate) : "—"}</div></div>
          <div class="info-item"><span>Berlaku Sampai</span><div>${d.expiryDate ? U.fmtDate(d.expiryDate) : "Tanpa masa berlaku"}</div></div>
          <div class="info-item"><span>Status</span><div>${UI.badge(info.label, info.tone)}</div></div>
          <div class="info-item"><span>Diunggah</span><div>${U.fmtDate(d.uploadedAt.slice(0, 10))} · ${U.esc(store.employeeName(d.uploadedBy) || "-")}</div></div>
          <div class="info-item"><span>Penyimpanan File</span><div>${d.dataUrl ? UI.badge("File tersedia", "success") : UI.badge("Metadata saja", "muted")}</div></div>
          <div class="info-item"><span>Ukuran</span><div>${U.fileSize(d.fileSize)}</div></div>
        </div>`,
      footer: `<button class="btn ghost" data-close>Tutup</button>${canManage() ? `<button class="btn ghost" id="dd-del" style="color:var(--danger)">${HR.icon("trash", 15)} Hapus</button>` : ""}<button class="btn" id="dd-dl">${HR.icon("download", 15)} Unduh</button>`,
      onMount: (root, close) => {
        root.querySelector("#dd-dl").onclick = () => download(d);
        const del = root.querySelector("#dd-del");
        if (del) del.onclick = () => { close(); removeDoc(d.id); };
      },
    });
  }

  function removeDoc(id) {
    const d = store.db.documents.find((x) => x.id === id);
    if (!d) return;
    UI.confirm({ title: "Hapus dokumen?", message: `Dokumen <b>${U.esc(d.name)}</b> akan dihapus dari arsip.`, danger: true, confirmText: "Hapus" }).then((ok) => {
      if (!ok) return;
      store.db.documents = store.db.documents.filter((x) => x.id !== id);
      store.save();
      store.log("Dokumen", `Menghapus dokumen ${d.name}.`);
      UI.toast("Dokumen dihapus.", "success");
      HR.app.refresh();
    });
  }

  function download(d) {
    if (!d) return;
    if (!d.dataUrl) {
      return UI.modal({
        title: "File tidak tersedia",
        size: "sm",
        body: `<p class="confirm-msg">Dokumen <b>${U.esc(d.name)}</b> tercatat di arsip, tetapi file fisiknya belum diunggah (data demo).<br/><br/>Gunakan tombol <b>Unggah Dokumen</b> untuk melampirkan file PDF atau gambar.</p>`,
        footer: `<button class="btn" data-close>Mengerti</button>`,
      });
    }
    const a = document.createElement("a");
    a.href = d.dataUrl;
    a.download = d.name.replace(/[\\/:*?"<>|]/g, "-") + "." + (d.fileType || "pdf").toLowerCase();
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 500);
  }

  function printList() {
    const list = filtered();
    const html = `${UI.printHeader("Daftar Arsip Dokumen", `${list.length} dokumen terarsip${state.status ? " · filter: " + state.status : ""}`)}
      <table class="pr-table"><thead><tr><th>No</th><th>Nama Dokumen</th><th>Karyawan</th><th>Kategori</th><th>Nomor</th><th>Terbit</th><th>Berlaku s/d</th><th>Status</th></tr></thead>
      <tbody>${list.slice(0, 200).map((d, i) => { const inf = expiryInfo(d); return `<tr><td>${i + 1}</td><td>${U.esc(d.name)}</td><td>${U.esc(store.employeeName(d.employeeId))}</td><td>${U.esc(d.category)}</td><td>${U.esc(d.number || "-")}</td><td>${d.issuedDate ? U.fmtDate(d.issuedDate, "short") : "-"}</td><td>${d.expiryDate ? U.fmtDate(d.expiryDate, "short") : "-"}</td><td>${U.esc(inf.label)}</td></tr>`; }).join("")}</tbody></table>
      ${UI.printSign("Dibuat oleh", "Disetujui oleh", store.currentEmployee() ? store.currentEmployee().name : "Administrator", store.employeeName("emp_005"))}
      ${UI.printFooter()}`;
    UI.print(html, "Daftar Dokumen");
  }
})();
