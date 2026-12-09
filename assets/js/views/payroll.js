/* =========================================================
   NusaHR — Payroll
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const runsDesc = () => store.db.payrolls.slice().sort((a, b) => b.period.localeCompare(a.period));
  const state = (HR.viewState.payroll = Object.assign(
    { period: "", q: "" },
    HR.viewState.payroll || {}
  ));

  const canManage = () => store.can("payroll.manage");

  const view = (HR.views.payroll = {
    title: "Payroll",
    render() {
      if (store.isEmployee()) return renderSelf();
      const runs = runsDesc();
      if (!runs.length) {
        return `${UI.pageHeader({ title: "Payroll", subtitle: "Kelola penggajian karyawan." })}
          <div class="card">${UI.empty({ icon: "wallet", title: "Belum ada data payroll", text: "Generate payroll pertama untuk periode ini.", action: canManage() ? `<button class="btn" id="pay-generate">${HR.icon("plus", 15)} Generate Payroll</button>` : "" })}</div>`;
      }
      if (!store.payroll(state.period)) state.period = runs[0].period;
      const run = store.payroll(state.period);
      const totals = HR.payrollTotals(run);
      const periodOptions = U.uniq(U.periodOptions(14).concat(runs.map((r) => r.period))).sort().reverse();
      const q = state.q.trim().toLowerCase();
      let items = run.items.slice().sort((a, b) => store.employeeName(a.employeeId).localeCompare(store.employeeName(b.employeeId)));
      if (q) items = items.filter((i) => { const e = store.employee(i.employeeId) || {}; return (e.name || "").toLowerCase().includes(q) || (e.nip || "").toLowerCase().includes(q); });
      const deptRows = store.db.departments.map((d) => ({
        label: d.name,
        value: U.sum(run.items.filter((i) => (store.employee(i.employeeId) || {}).departmentId === d.id), (i) => i.net),
      })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
      const statusTone = run.status === "Dibayar" ? "success" : run.status === "Disetujui" ? "info" : "warn";

      return `
      ${UI.pageHeader({
        title: "Payroll & Penggajian",
        subtitle: "Hitung gaji, kelola potongan, dan terbitkan slip gaji karyawan.",
        actions: `${canManage() ? `<button class="btn ghost" id="pay-generate">${HR.icon("refresh", 16)} Generate</button>` : ""}
          <button class="btn ghost" id="pay-export">${HR.icon("download", 16)} Export</button>
          <button class="btn ghost" id="pay-print">${HR.icon("printer", 16)} Cetak Rekap</button>
          ${canManage() && run.status === "Draft" ? `<button class="btn" id="pay-approve">${HR.icon("checkCircle", 16)} Setujui Payroll</button>` : ""}
          ${canManage() && run.status === "Disetujui" ? `<button class="btn success" id="pay-paid">${HR.icon("wallet", 16)} Tandai Dibayar</button>` : ""}`,
      })}

      <div class="row between mb-16 wrap">
        <div class="row" style="gap:8px">
          <select class="input select" id="pay-period" style="width:170px">${periodOptions.map((p) => `<option value="${p}" ${state.period === p ? "selected" : ""}>${U.monthLabel(p)}</option>`).join("")}</select>
          ${UI.badge(run.status, statusTone, true)}
          <span class="tiny muted">${run.status === "Dibayar" ? "Dibayar " + U.fmtDate((run.paidAt || "").slice(0, 10)) : run.status === "Disetujui" ? "Disetujui " + U.fmtDate((run.approvedAt || "").slice(0, 10)) : "Draft — belum disetujui"}</span>
        </div>
        <span class="tiny muted">${run.items.length} karyawan · ${U.monthLabel(run.period)}</span>
      </div>

      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Bruto</div><div class="kpi-value" style="font-size:22px">${U.money(totals.gross)}</div></div><div class="kpi-ic">${HR.icon("money", 19)}</div></div><div class="kpi-sub">Gaji pokok + tunjangan + lembur</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Potongan</div><div class="kpi-value" style="font-size:22px">${U.money(totals.deductions)}</div></div><div class="kpi-ic danger">${HR.icon("arrowDown", 19)}</div></div><div class="kpi-sub">BPJS, PPh 21, potongan alpha</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Take Home Pay</div><div class="kpi-value" style="font-size:22px">${U.money(totals.net)}</div></div><div class="kpi-ic success">${HR.icon("wallet", 19)}</div></div><div class="kpi-sub">Dibayarkan ke ${run.items.length} karyawan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">PPh 21</div><div class="kpi-value" style="font-size:22px">${U.money(totals.tax)}</div></div><div class="kpi-ic warn">${HR.icon("percent", 19)}</div></div><div class="kpi-sub">Estimasi pajak penghasilan</div></div>
      </div>

      <div class="grid split mb-16" style="grid-template-columns:minmax(0,1fr) 300px">
        <div class="card">
          <div class="card-head"><div><h3>Daftar Slip Gaji</h3><p>Klik slip untuk melihat rincian</p></div>
            <div class="search-inline" style="max-width:220px">${HR.icon("search", 15)}<input class="input" id="pay-search" placeholder="Cari karyawan…" value="${U.esc(state.q)}" style="height:34px" /></div>
          </div>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Karyawan</th><th class="right">Gaji Pokok</th><th class="right">Tunjangan</th><th class="right">Lembur</th><th class="right">Potongan</th><th class="right">Take Home Pay</th><th class="right">Slip</th></tr></thead>
            <tbody>${items.length ? items.map((i) => {
              const e = store.employee(i.employeeId) || {};
              return `<tr class="table-click" data-sliprow="${i.employeeId}">
                <td><div class="person">${U.avatar(e.name, 30)}<div class="person-meta"><strong>${U.esc(e.name || "-")}</strong><span>${U.esc(store.deptName(e.departmentId))}</span></div></div></td>
                <td class="right num">${U.money(i.basic)}</td>
                <td class="right num">${U.money(i.allowPos + i.allowTransport + i.allowMeal)}</td>
                <td class="right num">${i.overtimePay ? U.money(i.overtimePay) : "—"}</td>
                <td class="right num" style="color:var(--danger)">${U.money(i.totalDeduction)}</td>
                <td class="right num strong">${U.money(i.net)}</td>
                <td class="right"><button class="icon-btn" data-slip="${i.employeeId}" title="Lihat slip">${HR.icon("fileText", 15)}</button></td>
              </tr>`;
            }).join("") : `<tr><td colspan="7">${UI.empty({ icon: "users", title: "Tidak ada data" })}</td></tr>`}</tbody>
          </table></div>
          <div class="tbl-foot"><span class="tiny muted">Total bersih: <b>${U.money(totals.net)}</b></span><span class="tiny muted">Periode ${U.monthLabel(run.period)}</span></div>
        </div>

        <div class="grid" style="gap:16px">
          <div class="card">
            <div class="card-head"><h3>Riwayat Payroll</h3></div>
            <div class="card-body flush"><div class="list">${runs.slice(0, 6).map((r) => `<div class="list-item" data-run="${r.period}" style="cursor:pointer;${r.period === state.period ? "background:var(--brand-soft)" : ""}">
              <div class="list-main"><strong>${U.monthLabel(r.period)}</strong><span>${r.items.length} karyawan</span></div>
              <div class="right"><div class="tiny strong">${U.moneyShort(HR.payrollTotals(r).net)}</div>${UI.badge(r.status, r.status === "Dibayar" ? "success" : r.status === "Disetujui" ? "info" : "warn")}</div>
            </div>`).join("")}</div></div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Distribusi per Departemen</h3></div>
            <div class="card-body">${UI.hbars(deptRows, Math.max.apply(null, deptRows.map((d) => d.value).concat([1])))}</div>
          </div>
        </div>
      </div>

      <div class="card"><div class="card-body" style="padding:12px 18px"><div class="row tiny muted" style="gap:8px">${HR.icon("info", 14)} Perhitungan menggunakan formula: gaji pokok + tunjangan + lembur − potongan alpha − BPJS (1% & 2%) − PPh 21 (simulasi 5%). Sesuaikan di menu Pengaturan.</div></div></div>
      `;
    },

    mount(root) {
      if (store.isEmployee()) return mountSelf(root);
      const period = root.querySelector("#pay-period");
      if (period) period.onchange = () => { state.period = period.value; HR.app.refresh(); };
      const search = root.querySelector("#pay-search");
      if (search) search.oninput = U.debounce(() => { state.q = search.value; HR.app.refresh(); }, 220);
      U.$$("[data-slip]", root).forEach((b) => b.onclick = (e) => { e.stopPropagation(); openSlip(b.dataset.slip, state.period); });
      U.$$("[data-sliprow]", root).forEach((tr) => tr.onclick = () => openSlip(tr.dataset.sliprow, state.period));
      U.$$("[data-run]", root).forEach((el) => el.onclick = () => { state.period = el.dataset.run; HR.app.refresh(); });
      const gen = root.querySelector("#pay-generate");
      if (gen) gen.onclick = generate;
      const appr = root.querySelector("#pay-approve");
      if (appr) appr.onclick = () => changeStatus("Disetujui");
      const paid = root.querySelector("#pay-paid");
      if (paid) paid.onclick = () => changeStatus("Dibayar");
      const exp = root.querySelector("#pay-export");
      if (exp) exp.onclick = () => { const run = store.payroll(state.period); if (!run) return; U.downloadXlsx(`Payroll-${run.period}`, [{ name: "Payroll " + run.period, rows: store.payrollRows(run), widths: [12, 16, 24, 20, 14, 14, 15, 14, 12, 12, 14, 12, 12, 12, 12, 14, 16] }]); UI.toast("Payroll diekspor ke Excel.", "success"); store.log("Payroll", `Export payroll ${U.monthLabel(run.period)}.`); };
      const pr = root.querySelector("#pay-print");
      if (pr) pr.onclick = () => printRecap(store.payroll(state.period));
    },
    openSlip,
  });

  function generate() {
    const period = state.period || U.monthKey(U.todayISO());
    const existing = store.payroll(period);
    UI.confirm({
      title: `Generate payroll ${U.monthLabel(period)}?`,
      message: existing ? "Payroll periode ini sudah ada dan berstatus <b>Draft</b>. Data akan dihitung ulang berdasarkan absensi terbaru." : "Sistem akan menghitung gaji seluruh karyawan aktif berdasarkan data absensi periode ini.",
      confirmText: "Generate",
    }).then((ok) => {
      if (!ok) return;
      const res = store.generatePayroll(period);
      if (!res.ok) return UI.toast(res.error, "danger");
      UI.toast("Payroll berhasil digenerate.", "success");
      HR.app.refresh();
    });
  }

  function changeStatus(status) {
    const run = store.payroll(state.period);
    if (!run) return;
    UI.confirm({
      title: status === "Disetujui" ? "Setujui payroll?" : "Tandai payroll sebagai dibayar?",
      message: status === "Disetujui" ? `Payroll ${U.monthLabel(run.period)} akan disetujui dan siap dibayarkan ke ${run.items.length} karyawan.` : `Payroll ${U.monthLabel(run.period)} akan ditandai dibayar. Pastikan transfer gaji sudah dilakukan.`,
      confirmText: status,
      danger: false,
    }).then((ok) => {
      if (!ok) return;
      store.setPayrollStatus(run.period, status);
      UI.toast(`Payroll ditandai ${status.toLowerCase()}.`, "success");
      HR.app.refresh();
    });
  }

  /* ---------------- payslip ---------------- */
  function slipHtml(emp, run) {
    const item = run.items.find((i) => i.employeeId === emp.id);
    if (!item) return "";
    const s = store.db.settings;
    const allowance = item.allowPos + item.allowTransport + item.allowMeal;
    return `<div class="payslip" style="border:none;padding:0">
      <div class="payslip-head">
        <div>
          <h3>${U.esc(s.company)}</h3>
          <p>${U.esc(s.address)}</p>
          <p>${U.esc(s.phone)} · ${U.esc(s.email)}</p>
        </div>
        <div class="payslip-title"><h2>SLIP GAJI</h2><span>${U.monthLabel(run.period)}</span><br/><span style="font-size:9px;color:#94a3b8">${run.status}</span></div>
      </div>
      <div class="payslip-info">
        <div><span>Nama</span><b>${U.esc(emp.name)}</b></div>
        <div><span>NIP</span><b>${U.esc(emp.nip)}</b></div>
        <div><span>Jabatan</span><b>${U.esc(store.posName(emp.positionId))}</b></div>
        <div><span>Departemen</span><b>${U.esc(store.deptName(emp.departmentId))}</b></div>
        <div><span>Bank</span><b>${U.esc(emp.bankName || "-")}</b></div>
        <div><span>No. Rekening</span><b>${U.esc(emp.bankAccount || "-")}</b></div>
        <div><span>Status</span><b>${U.esc(emp.status)} · ${U.esc(emp.employmentType)}</b></div>
        <div><span>Kehadiran</span><b>${item.alphaDays} alpha · ${item.overtimeHours} jam lembur</b></div>
      </div>
      <div class="payslip-cols">
        <div>
          <table class="payslip-table"><thead><tr><th>Pendapatan</th><th class="right">Nominal</th></tr></thead><tbody>
            <tr><td>Gaji Pokok</td><td>${U.money(item.basic)}</td></tr>
            <tr><td>Tunjangan Jabatan</td><td>${U.money(item.allowPos)}</td></tr>
            <tr><td>Tunjangan Transport</td><td>${U.money(item.allowTransport)}</td></tr>
            <tr><td>Tunjangan Makan</td><td>${U.money(item.allowMeal)}</td></tr>
            <tr><td>Lembur (${item.overtimeHours} jam)</td><td>${U.money(item.overtimePay)}</td></tr>
            ${item.bonus ? `<tr><td>Bonus</td><td>${U.money(item.bonus)}</td></tr>` : ""}
            <tr class="total"><td>Total Pendapatan</td><td>${U.money(item.gross)}</td></tr>
          </tbody></table>
        </div>
        <div>
          <table class="payslip-table"><thead><tr><th>Potongan</th><th class="right">Nominal</th></tr></thead><tbody>
            <tr><td>Potongan Alpha (${item.alphaDays} hari)</td><td>${U.money(item.absentDeduction)}</td></tr>
            <tr><td>BPJS Kesehatan (1%)</td><td>${U.money(item.bpjsKes)}</td></tr>
            <tr><td>BPJS Ketenagakerjaan (2%)</td><td>${U.money(item.bpjsTk)}</td></tr>
            <tr><td>PPh 21</td><td>${U.money(item.pph21)}</td></tr>
            ${item.loan ? `<tr><td>Pinjaman</td><td>${U.money(item.loan)}</td></tr>` : ""}
            <tr class="total"><td>Total Potongan</td><td>${U.money(item.totalDeduction)}</td></tr>
          </tbody></table>
        </div>
      </div>
      <div class="payslip-net"><span>Take Home Pay</span><strong>${U.money(item.net)}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-top:26px;font-size:10px;color:#64748b">
        <div style="text-align:center"><div style="margin-bottom:36px">Penerima</div><div style="border-top:1px solid #94a3b8;padding-top:4px;min-width:150px"><b style="color:#0f172a">${U.esc(emp.name)}</b></div></div>
        <div style="text-align:center"><div style="margin-bottom:36px">HR / Finance</div><div style="border-top:1px solid #94a3b8;padding-top:4px;min-width:150px"><b style="color:#0f172a">${U.esc(store.employeeName("emp_005"))}</b></div></div>
      </div>
      <div class="payslip-foot"><span>Dokumen ini dihasilkan otomatis oleh ${U.esc(s.appName)} · ${U.fmtDate(U.todayISO())}</span><span>${run.status === "Dibayar" ? "Dibayar " + U.fmtDate((run.paidAt || "").slice(0, 10)) : run.status}</span></div>
    </div>`;
  }

  function openSlip(empId, period) {
    const emp = store.employee(empId);
    const run = store.payroll(period) || store.db.payrolls.find((r) => r.items.some((i) => i.employeeId === empId));
    if (!emp || !run) return UI.toast("Slip gaji tidak ditemukan.", "danger");
    const item = run.items.find((i) => i.employeeId === empId);
    if (!item) return UI.toast("Karyawan tidak termasuk dalam payroll periode ini.", "danger");
    UI.modal({
      title: "Slip Gaji",
      subtitle: `${emp.name} · ${U.monthLabel(run.period)}`,
      size: "lg",
      body: slipHtml(emp, run),
      footer: `<button class="btn ghost" data-close>Tutup</button><button class="btn" id="slip-print">${HR.icon("printer", 15)} Cetak Slip</button>`,
      onMount: (root) => {
        root.querySelector("#slip-print").onclick = () => UI.print(slipHtml(emp, run), `Slip Gaji ${emp.name} ${run.period}`);
      },
    });
  }

  /* ---------------- employee ---------------- */
  function renderSelf() {
    const emp = store.currentEmployee();
    const myRuns = runsDesc().filter((r) => r.status !== "Draft" && r.items.some((i) => i.employeeId === emp.id));
    const latest = myRuns[0];
    const latestItem = latest ? latest.items.find((i) => i.employeeId === emp.id) : null;
    return `
      ${UI.pageHeader({ title: "Payslip Saya", subtitle: "Riwayat slip gaji dan rincian pendapatan Anda.", actions: latest ? `<button class="btn" id="self-slip">${HR.icon("printer", 16)} Slip Terbaru</button>` : "" })}
      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Take Home Pay Terakhir</div><div class="kpi-value" style="font-size:22px">${latestItem ? U.money(latestItem.net) : "—"}</div></div><div class="kpi-ic success">${HR.icon("wallet", 19)}</div></div><div class="kpi-sub">${latest ? U.monthLabel(latest.period) : "Belum ada payroll"}</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Gaji Pokok</div><div class="kpi-value" style="font-size:22px">${U.money(emp.basicSalary)}</div></div><div class="kpi-ic">${HR.icon("money", 19)}</div></div><div class="kpi-sub">Sesuai kontrak kerja</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Total Tunjangan</div><div class="kpi-value" style="font-size:22px">${U.money(emp.allowancePosition + emp.allowanceTransport + emp.allowanceMeal)}</div></div><div class="kpi-ic info">${HR.icon("layers", 19)}</div></div><div class="kpi-sub">Jabatan, transport, makan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Slip Tersedia</div><div class="kpi-value">${myRuns.length}</div></div><div class="kpi-ic violet">${HR.icon("fileText", 19)}</div></div><div class="kpi-sub">Riwayat penggajian</div></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Riwayat Slip Gaji</h3><span class="badge badge-info">${myRuns.length} periode</span></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Periode</th><th class="right">Bruto</th><th class="right">Potongan</th><th class="right">Take Home Pay</th><th>Status</th><th class="right">Aksi</th></tr></thead>
          <tbody>${myRuns.length ? myRuns.map((r) => {
            const it = r.items.find((i) => i.employeeId === emp.id);
            return `<tr><td class="strong">${U.monthLabel(r.period)}<div class="tiny muted">${r.items.length} karyawan</div></td><td class="right num">${U.money(it.gross)}</td><td class="right num" style="color:var(--danger)">${U.money(it.totalDeduction)}</td><td class="right num strong">${U.money(it.net)}</td><td>${UI.statusBadge(r.status)}</td><td class="right"><button class="btn sm ghost" data-myslip="${r.period}">${HR.icon("fileText", 14)} Lihat</button></td></tr>`;
          }).join("") : `<tr><td colspan="6">${UI.empty({ icon: "wallet", title: "Belum ada slip gaji", text: "Slip akan tersedia setelah payroll disetujui." })}</td></tr>`}</tbody>
        </table></div>
      </div>`;
  }

  function mountSelf(root) {
    const emp = store.currentEmployee();
    U.$$("[data-myslip]", root).forEach((b) => b.onclick = () => openSlip(emp.id, b.dataset.myslip));
    const latest = runsDesc().filter((r) => r.status !== "Draft" && r.items.some((i) => i.employeeId === emp.id))[0];
    const btn = root.querySelector("#self-slip");
    if (btn && latest) btn.onclick = () => openSlip(emp.id, latest.period);
  }

  function printRecap(run) {
    if (!run) return;
    const t = HR.payrollTotals(run);
    const html = `${UI.printHeader("Rekap Payroll", `Periode ${U.monthLabel(run.period)} · Status: ${run.status}`, `<div class="pr-meta-line">Jumlah karyawan: ${run.items.length} · Total bersih: <b>${U.money(t.net)}</b></div>`)}
      <table class="pr-table"><thead><tr><th>No</th><th>NIP</th><th>Nama</th><th>Departemen</th><th class="num">Bruto</th><th class="num">Potongan</th><th class="num">PPh 21</th><th class="num">Take Home Pay</th></tr></thead>
      <tbody>${run.items.map((i, n) => { const e = store.employee(i.employeeId) || {}; return `<tr><td>${n + 1}</td><td>${U.esc(e.nip || "-")}</td><td>${U.esc(e.name || "-")}</td><td>${U.esc(store.deptName(e.departmentId))}</td><td class="num">${U.money(i.gross)}</td><td class="num">${U.money(i.totalDeduction)}</td><td class="num">${U.money(i.pph21)}</td><td class="num">${U.money(i.net)}</td></tr>`; }).join("")}</tbody>
      <tfoot><tr><td colspan="4">TOTAL</td><td class="num">${U.money(t.gross)}</td><td class="num">${U.money(t.deductions)}</td><td class="num">${U.money(t.tax)}</td><td class="num">${U.money(t.net)}</td></tr></tfoot></table>
      ${UI.printSign("Dibuat oleh", "Disetujui oleh", store.currentEmployee() ? store.currentEmployee().name : "Administrator", store.employeeName("emp_005"))}
      ${UI.printFooter()}`;
    UI.print(html, "Rekap Payroll " + run.period);
  }
})();
