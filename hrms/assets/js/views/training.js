/* =========================================================
   NusaHR — Training & Development
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const CATS = ["Leadership", "Technical", "Soft Skill", "Compliance", "Product", "Lainnya"];
  const state = (HR.viewState.training = Object.assign({ q: "", cat: "", status: "" }, HR.viewState.training || {}));
  const canManage = () => store.can("training.manage");

  function trainingStatus(t) {
    const today = U.todayISO();
    if (t.endDate && t.endDate < today) return "Selesai";
    if (t.startDate <= today && t.endDate >= today) return "Berlangsung";
    return "Akan Datang";
  }
  const partsOf = (id) => store.db.participants.filter((p) => p.trainingId === id);

  function filtered() {
    let list = store.db.trainings.slice();
    const q = state.q.trim().toLowerCase();
    if (q) list = list.filter((t) => [t.title, t.code, t.trainer, t.provider, t.category].join(" ").toLowerCase().includes(q));
    if (state.cat) list = list.filter((t) => t.category === state.cat);
    if (state.status) list = list.filter((t) => trainingStatus(t) === state.status);
    return U.sortBy(list, (t) => t.startDate, -1);
  }

  const view = (HR.views.training = {
    title: "Training",
    render() {
      return store.isEmployee() ? renderSelf() : renderAdmin();
    },
    mount(root) {
      if (store.isEmployee()) return mountSelf(root);
      const s = root.querySelector("#tr-search");
      if (s) s.oninput = U.debounce(() => { state.q = s.value; HR.app.refresh(); }, 240);
      const c = root.querySelector("#tr-cat");
      if (c) c.onchange = () => { state.cat = c.value; HR.app.refresh(); };
      const st = root.querySelector("#tr-status");
      if (st) st.onchange = () => { state.status = st.value; HR.app.refresh(); };
      const add = root.querySelector("#tr-add");
      if (add) add.onclick = () => openForm(null);
      const exp = root.querySelector("#tr-export");
      if (exp) exp.onclick = () => {
        U.downloadXlsx("Data-Training", [{ name: "Training", rows: store.trainingRows(), widths: [14, 38, 16, 20, 20, 12, 12, 12, 10, 14, 10, 14] }, { name: "Peserta", rows: store.participantRows(), widths: [38, 24, 12, 10, 26] }]);
        UI.toast("Data training diekspor.", "success");
      };
      U.$$("[data-tr]", root).forEach((card) => card.onclick = () => openDetail(card.dataset.tr));
    },
    openDetail,
  });

  function renderAdmin() {
    const list = filtered();
    const all = store.db.trainings;
    const totalCost = U.sum(all, (t) => t.cost);
    const participants = store.db.participants;
    const completed = participants.filter((p) => p.status === "Selesai").length;

    return `
      ${UI.pageHeader({
        title: "Training & Pengembangan",
        subtitle: "Kelola program pelatihan, peserta, penilaian, dan sertifikat kompetensi karyawan.",
        actions: `<button class="btn ghost" id="tr-export">${HR.icon("download", 16)} Export</button>${canManage() ? `<button class="btn" id="tr-add">${HR.icon("plus", 16)} Tambah Training</button>` : ""}`,
      })}
      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Program Training</div><div class="kpi-value">${all.length}</div></div><div class="kpi-ic violet">${HR.icon("graduation", 19)}</div></div><div class="kpi-sub">${all.filter((t) => trainingStatus(t) === "Akan Datang").length} akan datang</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Peserta</div><div class="kpi-value">${participants.length}</div></div><div class="kpi-ic info">${HR.icon("users", 19)}</div></div><div class="kpi-sub">${completed} peserta telah menyelesaikan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Investasi Training</div><div class="kpi-value" style="font-size:22px">${U.moneyShort(totalCost)}</div></div><div class="kpi-ic warn">${HR.icon("wallet", 19)}</div></div><div class="kpi-sub">Total anggaran pelatihan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Rata-rata Nilai</div><div class="kpi-value">${participants.filter((p) => p.score).length ? Math.round(U.avg(participants.filter((p) => p.score), (p) => p.score)) : "—"}</div></div><div class="kpi-ic success">${HR.icon("award", 19)}</div></div><div class="kpi-sub">${participants.filter((p) => p.certificate).length} sertifikat diterbitkan</div></div>
      </div>

      <div class="toolbar">
        <div class="search-inline" style="max-width:300px">${HR.icon("search", 16)}<input class="input" id="tr-search" placeholder="Cari training, trainer…" value="${U.esc(state.q)}" /></div>
        <select class="input select" id="tr-cat"><option value="">Semua Kategori</option>${CATS.map((c) => `<option ${state.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        <select class="input select" id="tr-status"><option value="">Semua Status</option>${["Akan Datang", "Berlangsung", "Selesai"].map((s) => `<option ${state.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        <span class="tiny muted" style="margin-left:auto">${list.length} program</span>
      </div>

      ${list.length ? `<div class="training-grid">${list.map((t, i) => {
        const parts = partsOf(t.id);
        const st = trainingStatus(t);
        return `<div class="training-card" data-tr="${t.id}">
          <div class="training-cover c${(i % 5) + 1}"><div class="row between w-100"><span class="tc-title">${U.esc(t.category)}</span>${HR.icon("graduation", 26)}</div></div>
          <div class="training-body">
            <div class="row between"><span class="chip">${U.esc(t.code)}</span>${UI.badge(st, U.statusTone(st), true)}</div>
            <h4>${U.esc(t.title)}</h4>
            <div class="training-meta">
              <span>${HR.icon("user", 13)} ${U.esc(t.trainer)}</span>
              <span>${HR.icon("calendar", 13)} ${U.fmtDate(t.startDate, "short")} — ${U.fmtDate(t.endDate, "short")}</span>
              <span>${HR.icon("mapPin", 13)} ${U.esc(t.mode)} · ${U.esc(U.truncate(t.location, 28))}</span>
            </div>
            <div class="training-foot">
              <div><div class="tiny muted">Peserta</div><div class="small strong">${parts.length} / ${t.quota}</div></div>
              <div style="width:90px">${UI.progress((parts.length / t.quota) * 100, parts.length >= t.quota ? "warn" : "brand")}</div>
              <span class="small strong">${U.moneyShort(t.cost)}</span>
            </div>
          </div>
        </div>`;
      }).join("")}</div>` : UI.empty({ icon: "graduation", title: "Tidak ada program training", text: "Tambahkan program pelatihan baru untuk tim Anda.", action: canManage() ? `<button class="btn sm" id="tr-add2">${HR.icon("plus", 14)} Tambah Training</button>` : "" })}
    `;
  }

  function renderSelf() {
    const emp = store.currentEmployee();
    const myParts = store.db.participants.filter((p) => p.employeeId === emp.id);
    const items = myParts.map((p) => ({ p, t: store.db.trainings.find((x) => x.id === p.trainingId) })).filter((x) => x.t);
    const done = items.filter((x) => x.p.status === "Selesai").length;
    const certs = items.filter((x) => x.p.certificate).length;
    return `
      ${UI.pageHeader({ title: "Training Saya", subtitle: "Riwayat pelatihan, nilai, dan sertifikat kompetensi Anda." })}
      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Training Diikuti</div><div class="kpi-value">${items.length}</div></div><div class="kpi-ic violet">${HR.icon("graduation", 19)}</div></div><div class="kpi-sub">Total program terdaftar</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Selesai</div><div class="kpi-value">${done}</div></div><div class="kpi-ic success">${HR.icon("checkCircle", 19)}</div></div><div class="kpi-sub">Program telah diselesaikan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Sertifikat</div><div class="kpi-value">${certs}</div></div><div class="kpi-ic warn">${HR.icon("award", 19)}</div></div><div class="kpi-sub">Sertifikat tersedia</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Rata-rata Nilai</div><div class="kpi-value">${items.filter((x) => x.p.score).length ? Math.round(U.avg(items.filter((x) => x.p.score), (x) => x.p.score)) : "—"}</div></div><div class="kpi-ic info">${HR.icon("chart", 19)}</div></div><div class="kpi-sub">Dari penilaian trainer</div></div>
      </div>
      ${items.length ? `<div class="grid cols-2">${items.map(({ p, t }) => `<div class="card">
        <div class="card-body">
          <div class="row between mb-8"><span class="chip">${U.esc(t.category)}</span>${UI.statusBadge(p.status)}</div>
          <h3 style="font-size:15px">${U.esc(t.title)}</h3>
          <div class="training-meta mt-8">
            <span>${HR.icon("user", 13)} ${U.esc(t.trainer)} · ${U.esc(t.provider)}</span>
            <span>${HR.icon("calendar", 13)} ${U.fmtDate(t.startDate, "short")} — ${U.fmtDate(t.endDate, "short")}</span>
            <span>${HR.icon("clock", 13)} ${t.duration} jam · ${U.esc(t.mode)}</span>
          </div>
          <div class="divider"></div>
          <div class="row between">
            <div><div class="tiny muted">Nilai akhir</div><div class="strong" style="font-size:16px">${p.score || "—"}</div></div>
            ${p.certificate ? `<button class="btn sm ghost" data-cert="${p.id}">${HR.icon("award", 14)} Lihat Sertifikat</button>` : `<span class="tiny muted">Sertifikat belum tersedia</span>`}
          </div>
        </div>
      </div>`).join("")}</div>` : UI.empty({ icon: "graduation", title: "Belum ada training", text: "Anda belum terdaftar pada program pelatihan." })}
    `;
  }

  function mountSelf(root) {
    U.$$("[data-cert]", root).forEach((b) => {
      const p = store.db.participants.find((x) => x.id === b.dataset.cert);
      if (p) printCertificate(p);
    });
  }

  function openDetail(id) {
    const t = store.db.trainings.find((x) => x.id === id);
    if (!t) return;
    const st = trainingStatus(t);
    UI.modal({
      title: t.title,
      subtitle: t.code + " · " + t.category,
      size: "lg",
      body: `<div class="row between mb-16 wrap">${UI.badge(st, U.statusTone(st), true)}<span class="tiny muted">${U.esc(t.provider)}</span></div>
        <div class="info-grid mb-16">
          <div class="info-item"><span>Trainer</span><div>${U.esc(t.trainer)}</div></div>
          <div class="info-item"><span>Mode</span><div>${U.esc(t.mode)} · ${U.esc(t.location)}</div></div>
          <div class="info-item"><span>Jadwal</span><div>${U.fmtDate(t.startDate)} — ${U.fmtDate(t.endDate)}</div></div>
          <div class="info-item"><span>Durasi</span><div>${t.duration} jam pelatihan</div></div>
          <div class="info-item"><span>Biaya</span><div>${U.money(t.cost)} / peserta</div></div>
          <div class="info-item"><span>Kuota</span><div>${partsOf(t.id).length} dari ${t.quota} peserta</div></div>
        </div>
        <div class="info-block mb-16"><h4>${HR.icon("fileText", 13)} Deskripsi Program</h4><p class="small" style="color:var(--ink-2)">${U.esc(t.description || "Tidak ada deskripsi.")}</p></div>
        <div class="section-title"><div><h3>Peserta</h3><p>Kelola kehadiran, nilai, dan sertifikat</p></div>${canManage() ? `<button class="btn sm" id="part-add">${HR.icon("plus", 14)} Tambah Peserta</button>` : ""}</div>
        <div id="part-wrap">${partsTable(t)}</div>`,
      footer: `${canManage() ? `<button class="btn ghost" id="tr-del" style="margin-right:auto;color:var(--danger)">${HR.icon("trash", 15)} Hapus</button><button class="btn ghost" id="tr-edit">${HR.icon("edit", 15)} Edit Program</button>` : ""}<button class="btn" data-close>Tutup</button>`,
      onMount: (root, close) => {
        const wrap = root.querySelector("#part-wrap");
        const refresh = () => { wrap.innerHTML = partsTable(t); bindParts(); };
        const bindParts = () => {
          U.$$("[data-part-edit]", wrap).forEach((b) => b.onclick = () => openParticipant(t, b.dataset.partEdit, refresh));
          U.$$("[data-part-del]", wrap).forEach((b) => b.onclick = () => {
            const p = store.db.participants.find((x) => x.id === b.dataset.partDel);
            UI.confirm({ title: "Hapus peserta?", message: `${U.esc(store.employeeName(p.employeeId))} akan dikeluarkan dari program ini.`, danger: true, confirmText: "Hapus" }).then((ok) => {
              if (!ok) return;
              store.db.participants = store.db.participants.filter((x) => x.id !== p.id);
              store.save(); UI.toast("Peserta dihapus.", "success"); refresh();
            });
          });
          U.$$("[data-part-cert]", wrap).forEach((b) => b.onclick = () => {
            const p = store.db.participants.find((x) => x.id === b.dataset.partCert);
            if (p) printCertificate(p);
          });
        };
        bindParts();
        const add = root.querySelector("#part-add");
        if (add) add.onclick = () => openParticipant(t, null, refresh);
        const edit = root.querySelector("#tr-edit");
        if (edit) edit.onclick = () => { close(); openForm(t.id); };
        const del = root.querySelector("#tr-del");
        if (del) del.onclick = () => {
          UI.confirm({ title: "Hapus program training?", message: `Program <b>${U.esc(t.title)}</b> dan seluruh data peserta akan dihapus.`, danger: true, confirmText: "Hapus program" }).then((ok) => {
            if (!ok) return;
            store.db.trainings = store.db.trainings.filter((x) => x.id !== t.id);
            store.db.participants = store.db.participants.filter((p) => p.trainingId !== t.id);
            store.save(); close(); UI.toast("Program training dihapus.", "success"); HR.app.refresh();
          });
        };
      },
    });
  }

  function partsTable(t) {
    const parts = partsOf(t.id);
    if (!parts.length) return UI.empty({ icon: "users", title: "Belum ada peserta", text: "Tambahkan karyawan ke program ini." });
    return `<div class="table-wrap"><table class="table compact"><thead><tr><th>Karyawan</th><th>Status</th><th>Nilai</th><th>Sertifikat</th><th class="right">Aksi</th></tr></thead><tbody>
      ${parts.map((p) => {
        const e = store.employee(p.employeeId) || {};
        return `<tr><td><div class="person">${U.avatar(e.name, 28)}<div class="person-meta"><strong>${U.esc(e.name || "-")}</strong><span>${U.esc(store.deptName(e.departmentId))}</span></div></div></td>
          <td>${UI.statusBadge(p.status)}</td><td>${p.score ? `<b>${p.score}</b>` : "—"}</td>
          <td>${p.certificate ? UI.badge("Tersedia", "success") : "—"}</td>
          <td class="right"><div class="tbl-actions">
            ${p.certificate ? `<button class="icon-btn" title="Cetak sertifikat" data-part-cert="${p.id}">${HR.icon("award", 15)}</button>` : ""}
            ${canManage() ? `<button class="icon-btn" title="Edit peserta" data-part-edit="${p.id}">${HR.icon("edit", 15)}</button><button class="icon-btn danger" title="Keluarkan" data-part-del="${p.id}">${HR.icon("trash", 15)}</button>` : ""}
          </div></td></tr>`;
      }).join("")}
    </tbody></table></div>`;
  }

  function openParticipant(t, partId, done) {
    const p = partId ? store.db.participants.find((x) => x.id === partId) : null;
    const enrolled = store.db.participants.filter((x) => x.trainingId === t.id).map((x) => x.employeeId);
    const candidates = store.db.employees.filter((e) => e.status !== "Resign" && !enrolled.includes(e.id));

    if (p) {
      UI.modal({
        title: "Edit Peserta",
        subtitle: t.title,
        size: "sm",
        body: `<div class="form-grid">
          <label class="field span-2"><span class="field-label">Karyawan</span><input class="input" value="${U.esc(store.employeeName(p.employeeId))}" disabled /></label>
          <label class="field"><span class="field-label">Status</span><select class="input select" id="pt-status">${["Terdaftar", "Selesai", "Batal"].map((s) => `<option ${p.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
          <label class="field"><span class="field-label">Nilai (0-100)</span><input class="input" type="number" min="0" max="100" id="pt-score" value="${p.score ? p.score : ""}" placeholder="Opsional" /></label>
          <label class="field span-2"><span class="field-label">Catatan</span><input class="input" id="pt-note" value="${U.esc(p.note || "")}" placeholder="Opsional" /></label>
        </div>`,
        footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="pt-save">${HR.icon("check", 15)} Simpan</button>`,
        onMount: (root, close) => {
          root.querySelector("#pt-save").onclick = () => {
            const status = root.querySelector("#pt-status").value;
            const score = Number(root.querySelector("#pt-score").value) || null;
            const note = root.querySelector("#pt-note").value.trim();
            let cert = p.certificate || "";
            if (status === "Selesai" && score >= 75 && !cert) cert = `CERT/${t.code}/${(store.employee(p.employeeId) || {}).nip || p.employeeId}`;
            Object.assign(p, { status, score, note, certificate: cert });
            store.save();
            store.log("Training", `Memperbarui peserta training ${t.title} - ${store.employeeName(p.employeeId)}.`);
            close(); UI.toast("Peserta diperbarui.", "success"); if (done) done(); else HR.app.refresh();
          };
        },
      });
      return;
    }

    // Tambah banyak peserta sekaligus (centang)
    UI.modal({
      title: "Tambah Peserta",
      subtitle: t.title,
      size: "lg",
      body: `
        <div class="form-grid" style="margin-bottom:12px">
          <label class="field span-2"><span class="field-label">Cari karyawan</span><input class="input" id="pt-q" placeholder="Cari nama / NIP / departemen..." /></label>
          <label class="field"><span class="field-label">Status awal</span><select class="input select" id="pt-status">${["Terdaftar", "Selesai", "Batal"].map((s) => `<option>${s}</option>`).join("")}</select></label>
          <label class="field"><span class="field-label">Nilai (opsional)</span><input class="input" type="number" min="0" max="100" id="pt-score" placeholder="0-100" /></label>
        </div>
        <div class="row between wrap mb-8" style="gap:8px">
          <label class="row" style="gap:8px;cursor:pointer"><input type="checkbox" id="pt-all" /> <span class="small strong">Pilih semua yang tampil</span></label>
          <span class="tiny muted" id="pt-count">0 dipilih</span>
        </div>
        <div class="card" style="max-height:340px;overflow:auto;background:var(--surface-2);box-shadow:none">
          <div class="card-body" style="padding:8px 10px" id="pt-list"></div>
        </div>
        <div class="tiny muted mt-8">Centang satu atau lebih karyawan. Yang sudah terdaftar tidak ditampilkan. Sisa kuota: ${Math.max(0, (Number(t.quota) || 0) - enrolled.length)}.</div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="pt-save">${HR.icon("check", 15)} Tambahkan Peserta</button>`,
      onMount: (root, close) => {
        const q = root.querySelector("#pt-q");
        const list = root.querySelector("#pt-list");
        const count = root.querySelector("#pt-count");
        const all = root.querySelector("#pt-all");
        const selected = new Set();

        function updateCount() {
          count.textContent = selected.size + " dipilih";
          const boxes = Array.from(list.querySelectorAll('input[type="checkbox"][data-pick]'));
          all.checked = boxes.length > 0 && boxes.every((b) => b.checked);
        }
        function render(filter) {
          const f = String(filter || "").toLowerCase().trim();
          const rows = candidates.filter((e) => !f || [e.name, e.nip, store.deptName(e.departmentId), store.posName(e.positionId)].join(" ").toLowerCase().includes(f));
          if (!rows.length) {
            list.innerHTML = `<div class="tiny muted" style="padding:14px 6px">${f ? "Tidak ada karyawan yang cocok." : "Semua karyawan sudah terdaftar."}</div>`;
            updateCount();
            return;
          }
          list.innerHTML = rows.map((e) => `
            <label class="row" style="gap:10px;padding:8px 6px;border-bottom:1px solid var(--line);cursor:pointer;align-items:flex-start">
              <input type="checkbox" data-pick="${e.id}" style="margin-top:4px" />
              <span style="min-width:0">
                <div class="small strong" style="line-height:1.3">${U.esc(e.name)}</div>
                <div class="tiny muted">${U.esc(e.nip || "-")} ? ${U.esc(store.deptName(e.departmentId))} ? ${U.esc(store.posName(e.positionId))}</div>
              </span>
            </label>`).join("");
          Array.from(list.querySelectorAll('input[type="checkbox"][data-pick]')).forEach((b) => {
            b.checked = selected.has(b.dataset.pick);
            b.onchange = () => { if (b.checked) selected.add(b.dataset.pick); else selected.delete(b.dataset.pick); updateCount(); };
          });
          updateCount();
        }

        q.oninput = U.debounce(() => render(q.value), 180);
        all.onchange = () => {
          Array.from(list.querySelectorAll('input[type="checkbox"][data-pick]')).forEach((b) => {
            b.checked = all.checked;
            if (all.checked) selected.add(b.dataset.pick); else selected.delete(b.dataset.pick);
          });
          updateCount();
        };
        render("");

        root.querySelector("#pt-save").onclick = () => {
          const ids = Array.from(selected);
          if (!ids.length) return UI.toast("Pilih minimal satu karyawan.", "danger");
          const remaining = Math.max(0, (Number(t.quota) || 0) - store.db.participants.filter((x) => x.trainingId === t.id).length);
          if (remaining && ids.length > remaining) return UI.toast(`Kuota tersisa ${remaining} peserta. Kurangi pilihan.`, "warn");
          const status = root.querySelector("#pt-status").value;
          const score = Number(root.querySelector("#pt-score").value) || null;
          let added = 0;
          ids.forEach((empId) => {
            if (store.db.participants.some((x) => x.trainingId === t.id && x.employeeId === empId)) return;
            let cert = "";
            if (status === "Selesai" && score >= 75) cert = `CERT/${t.code}/${(store.employee(empId) || {}).nip || empId}`;
            store.db.participants.push({ id: U.uid("tp"), trainingId: t.id, employeeId: empId, status, score, certificate: cert, note: "", enrolledAt: new Date().toISOString() });
            added++;
          });
          if (!added) return UI.toast("Tidak ada peserta baru yang ditambahkan.", "warn");
          store.save();
          store.log("Training", `Menambahkan ${added} peserta ke training ${t.title}.`);
          close();
          UI.toast(`${added} peserta ditambahkan.`, "success");
          if (done) done(); else HR.app.refresh();
        };
      },
    });
  }

  function openForm(id) {
    if (!canManage()) return UI.toast("Anda tidak memiliki izin mengelola training.", "danger");
    const t = id ? store.db.trainings.find((x) => x.id === id) : null;
    const d = t || { title: "", code: "TRN-" + new Date().getFullYear() + "-", category: "Technical", trainer: "", provider: "", mode: "Offline", location: "", startDate: U.todayISO(), endDate: U.todayISO(), duration: 8, cost: 0, quota: 20, description: "", status: "Akan Datang" };
    UI.modal({
      title: t ? "Edit Program Training" : "Tambah Program Training",
      size: "lg",
      body: `<div class="form-grid cols-3">
        <label class="field span-2"><span class="field-label">Judul training *</span><input class="input" id="tf-title" value="${U.esc(d.title)}" /></label>
        <label class="field"><span class="field-label">Kode *</span><input class="input" id="tf-code" value="${U.esc(d.code)}" /></label>
        <label class="field"><span class="field-label">Kategori</span><select class="input select" id="tf-cat">${CATS.map((c) => `<option ${d.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        <label class="field"><span class="field-label">Trainer / pengajar</span><input class="input" id="tf-trainer" value="${U.esc(d.trainer)}" /></label>
        <label class="field"><span class="field-label">Penyelenggara</span><input class="input" id="tf-provider" value="${U.esc(d.provider)}" /></label>
        <label class="field"><span class="field-label">Mode</span><select class="input select" id="tf-mode">${["Offline", "Online", "Hybrid"].map((m) => `<option ${d.mode === m ? "selected" : ""}>${m}</option>`).join("")}</select></label>
        <label class="field span-2"><span class="field-label">Lokasi / tautan</span><input class="input" id="tf-location" value="${U.esc(d.location)}" placeholder="Ruang meeting / Zoom" /></label>
        <label class="field"><span class="field-label">Tanggal mulai *</span><input class="input" type="date" id="tf-start" value="${d.startDate}" /></label>
        <label class="field"><span class="field-label">Tanggal selesai *</span><input class="input" type="date" id="tf-end" value="${d.endDate}" /></label>
        <label class="field"><span class="field-label">Durasi (jam)</span><input class="input" type="number" min="1" id="tf-duration" value="${d.duration}" /></label>
        <label class="field"><span class="field-label">Biaya (Rp)</span><input class="input" type="number" min="0" step="50000" id="tf-cost" value="${d.cost}" /></label>
        <label class="field"><span class="field-label">Kuota peserta</span><input class="input" type="number" min="1" id="tf-quota" value="${d.quota}" /></label>
        <label class="field span-3"><span class="field-label">Deskripsi</span><textarea class="input textarea" id="tf-desc">${U.esc(d.description)}</textarea></label>
      </div>`,
      footer: `<button class="btn ghost" data-close>Batal</button><button class="btn" id="tf-save">${HR.icon("check", 15)} Simpan Program</button>`,
      onMount: (root, close) => {
        root.querySelector("#tf-save").onclick = () => {
          const data = {
            title: root.querySelector("#tf-title").value.trim(),
            code: root.querySelector("#tf-code").value.trim(),
            category: root.querySelector("#tf-cat").value,
            trainer: root.querySelector("#tf-trainer").value.trim(),
            provider: root.querySelector("#tf-provider").value.trim(),
            mode: root.querySelector("#tf-mode").value,
            location: root.querySelector("#tf-location").value.trim(),
            startDate: root.querySelector("#tf-start").value,
            endDate: root.querySelector("#tf-end").value,
            duration: Number(root.querySelector("#tf-duration").value) || 0,
            cost: Number(root.querySelector("#tf-cost").value) || 0,
            quota: Number(root.querySelector("#tf-quota").value) || 1,
            description: root.querySelector("#tf-desc").value.trim(),
          };
          if (!data.title || !data.code || !data.startDate || !data.endDate) return UI.toast("Lengkapi judul, kode, dan tanggal.", "danger");
          if (data.endDate < data.startDate) return UI.toast("Tanggal selesai tidak valid.", "danger");
          if (t) Object.assign(t, data);
          else store.db.trainings.push(Object.assign({ id: U.uid("tr"), status: "Akan Datang" }, data));
          store.save();
          store.log("Training", `${t ? "Memperbarui" : "Menambahkan"} program training ${data.title}.`);
          close(); UI.toast("Program training tersimpan.", "success"); HR.app.refresh();
        };
      },
    });
  }

  function printCertificate(p) {
    const t = store.db.trainings.find((x) => x.id === p.trainingId);
    const e = store.employee(p.employeeId);
    if (!t || !e) return;
    const s = store.db.settings;
    const html = `<div style="border:8px double #4f46e5;padding:46px 54px;text-align:center;position:relative;min-height:640px">
      <div style="position:absolute;inset:14px;border:1px solid #c7d2fe"></div>
      <div style="position:relative">
        <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-bottom:18px">
          <div style="width:44px;height:44px;border-radius:11px;background:#4f46e5;color:#fff;display:grid;place-items:center;font-size:21px;font-weight:800">${U.esc(s.logoInitial || "N")}</div>
          <div style="text-align:left"><div style="font-weight:800;font-size:15px">${U.esc(s.company)}</div><div style="font-size:9px;color:#64748b;letter-spacing:.14em;text-transform:uppercase">${U.esc(s.tagline)}</div></div>
        </div>
        <div style="font-size:10px;letter-spacing:.4em;color:#4f46e5;font-weight:700;text-transform:uppercase">Sertifikat Penyelesaian</div>
        <div style="font-size:9px;color:#94a3b8;margin-top:3px">Certificate of Completion</div>
        <div style="margin:34px 0 6px;font-size:11px;color:#64748b">Diberikan kepada</div>
        <div style="font-size:34px;font-weight:800;letter-spacing:-.02em;color:#0f172a;border-bottom:2px solid #e2e8f0;display:inline-block;padding:0 32px 10px">${U.esc(e.name)}</div>
        <div style="font-size:11px;color:#475569;margin-top:18px;line-height:1.7">atas keberhasilannya menyelesaikan program pelatihan</div>
        <div style="font-size:19px;font-weight:700;color:#312e81;margin:5px 0 4px">${U.esc(t.title)}</div>
        <div style="font-size:10px;color:#64748b">${U.esc(t.provider)} · ${t.duration} jam pelatihan · diselenggarakan ${U.fmtDate(t.startDate)} — ${U.fmtDate(t.endDate)}</div>
        <div style="display:flex;justify-content:center;gap:60px;margin-top:44px;font-size:10px;color:#64748b">
          <div><div style="border-top:1px solid #94a3b8;padding-top:5px;min-width:170px"><b style="color:#0f172a">${U.esc(t.trainer)}</b><br/>Trainer</div></div>
          <div><div style="border-top:1px solid #94a3b8;padding-top:5px;min-width:170px"><b style="color:#0f172a">${U.esc(store.employeeName("emp_005"))}</b><br/>People &amp; Culture</div></div>
        </div>
        <div style="position:absolute;bottom:22px;left:0;right:0;font-size:9px;color:#94a3b8">No. Sertifikat: ${U.esc(p.certificate || "—")} · Nilai: ${U.esc(p.score || "-")}/100 · Diterbitkan ${U.fmtDate(U.todayISO())}</div>
      </div>
    </div>`;
    UI.print(html, "Sertifikat " + e.name);
  }
})();
