/* =========================================================
   NusaHR — Dashboard
   ========================================================= */
(function () {
  "use strict";
  const HR = window.HR;
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;

  const colorForDept = ["#4f46e5", "#0ea5e9", "#059669", "#d97706", "#db2777", "#7c3aed"];

  function lastWorkdays(n) {
    const out = [];
    let d = U.parseISO(U.todayISO());
    while (out.length < n) {
      if (d.getDay() !== 0 && d.getDay() !== 6) out.unshift(U.iso(d));
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    }
    return out;
  }

  function attendanceRate(date, employees) {
    const recs = store.db.attendance.filter((a) => a.date === date);
    const eligible = employees.filter((e) => e.joinDate <= date).length;
    if (!eligible) return { rate: 0, present: 0, eligible: 0 };
    const present = recs.filter((r) => r.status === "Hadir" || r.status === "Terlambat").length;
    return { rate: Math.round((present / eligible) * 100), present, eligible };
  }

  const dState = (HR.viewState.dashboard = Object.assign({ dept: "", period: U.monthKey(U.todayISO()) }, HR.viewState.dashboard || {}));

  HR.views.dashboard = {
    title: "Dashboard",
    render() {
      return store.isEmployee() ? renderEmployee() : renderAdmin();
    },
    mount(root) {
      bindCommon(root);
      if (store.isEmployee()) mountEmployee(root);
      else mountAdmin(root);
    },
  };

  /* =====================================================
     ADMIN / MANAGER DASHBOARD
     ===================================================== */
  function renderAdmin() {
    const today = U.todayISO();
    const period = dState.period || U.monthKey(today);
    const deptId = dState.dept || "";
    const activeAll = store.activeEmployees();
    const active = deptId ? activeAll.filter((e) => e.departmentId === deptId) : activeAll;
    const todayRecs = store.attendanceOn(today).filter((a) => !deptId || (store.employee(a.employeeId) || {}).departmentId === deptId);
    const present = todayRecs.filter((r) => r.status === "Hadir" || r.status === "Terlambat").length;
    const late = todayRecs.filter((r) => r.status === "Terlambat").length;
    const away = todayRecs.filter((r) => ["Izin", "Sakit", "Cuti"].includes(r.status)).length;
    const rate = active.length ? Math.round((present / active.length) * 100) : 0;

    const thisMonth = U.monthKey(today);
    const newHires = active.filter((e) => U.monthKey(e.joinDate) === thisMonth).length;
    const pendingLeaves = store.db.leaves.filter((l) => l.status === "Menunggu" && (!deptId || (store.employee(l.employeeId) || {}).departmentId === deptId));
    const latestPay = store.db.payrolls.slice().sort((a, b) => b.period.localeCompare(a.period))[0];
    const payTotals = latestPay ? HR.payrollTotals(latestPay) : { net: 0, employees: 0 };

    const monthRecs = store.db.attendance.filter((a) => String(a.date).slice(0, 7) === period && (!deptId || (store.employee(a.employeeId) || {}).departmentId === deptId));
    const monthPresent = monthRecs.filter((r) => r.status === "Hadir" || r.status === "Terlambat").length;
    const monthRate = monthRecs.length ? Math.round((monthPresent / monthRecs.length) * 100) : 0;
    const monthLate = monthRecs.filter((r) => r.status === "Terlambat").length;
    const monthLeave = monthRecs.filter((r) => ["Izin", "Sakit", "Cuti"].includes(r.status)).length;

    const days = lastWorkdays(14);
    const trend = days.map((d) => attendanceRate(d, active).rate);
    const trendLabels = days.map((d) => `${U.DAYS_SHORT[U.parseISO(d).getDay()]} ${U.parseISO(d).getDate()}`);

    const runs = store.db.payrolls.slice().sort((a, b) => a.period.localeCompare(b.period)).slice(-4);
    const payLabels = runs.map((r) => U.monthLabel(r.period, true));
    const payValues = runs.map((r) => HR.payrollTotals(r).net);

    const statusSegs = [
      { label: "Karyawan Tetap", value: active.filter((e) => e.status === "Tetap").length, color: "#4f46e5" },
      { label: "Kontrak", value: active.filter((e) => e.status === "Kontrak").length, color: "#f59e0b" },
      { label: "Magang", value: active.filter((e) => e.status === "Magang").length, color: "#0ea5e9" },
    ].filter((s) => s.value > 0);
    const genderSegs = [
      { label: "Laki-laki", value: active.filter((e) => e.gender === "L").length, color: "#4f46e5" },
      { label: "Perempuan", value: active.filter((e) => e.gender === "P").length, color: "#db2777" },
    ];

    const depts = store.db.departments.map((d, i) => ({
      label: d.name, value: active.filter((e) => e.departmentId === d.id).length, color: colorForDept[i % colorForDept.length],
    })).sort((a, b) => b.value - a.value);

    const ageBucket = (birth) => {
      const age = U.age(birth);
      if (age === "-" || age === null || age === undefined || age === "") return "Tidak diketahui";
      const n = Number(age);
      if (isNaN(n)) return "Tidak diketahui";
      if (n < 20) return "< 20 tahun";
      if (n <= 25) return "20-25 tahun";
      if (n <= 30) return "26-30 tahun";
      if (n <= 35) return "31-35 tahun";
      if (n <= 40) return "36-40 tahun";
      if (n <= 50) return "41-50 tahun";
      return "> 50 tahun";
    };
    const ageOrder = ["< 20 tahun", "20-25 tahun", "26-30 tahun", "31-35 tahun", "36-40 tahun", "41-50 tahun", "> 50 tahun", "Tidak diketahui"];
    const ageMap = {};
    active.forEach((e) => { const k = ageBucket(e.birthDate); ageMap[k] = (ageMap[k] || 0) + 1; });
    const ageGroups = ageOrder.filter((k) => ageMap[k]).map((label, i) => ({ label, value: ageMap[label], color: colorForDept[i % colorForDept.length] }));

    const religionColors = { Islam: "#059669", Kristen: "#3b82f6", Katolik: "#8b5cf6", Hindu: "#f59e0b", Buddha: "#ef4444", Konghucu: "#14b8a6" };
    const relMap = {};
    active.forEach((e) => { const k = (e.religion || "Tidak diisi").trim() || "Tidak diisi"; relMap[k] = (relMap[k] || 0) + 1; });
    const religions = Object.keys(relMap).sort((a,b) => relMap[b]-relMap[a]).map((label, i) => ({ label, value: relMap[label], color: religionColors[label] || colorForDept[i % colorForDept.length] }));

    const posMap = {};
    active.forEach((e) => { const k = store.posName(e.positionId) || "Tanpa jabatan"; posMap[k] = (posMap[k] || 0) + 1; });
    const positions = Object.keys(posMap).sort((a,b) => posMap[b]-posMap[a]).slice(0, 8).map((label, i) => ({ label, value: posMap[label], color: colorForDept[i % colorForDept.length] }));

    const expiring = active
      .filter((e) => e.status === "Kontrak" && e.endDate && U.diffDays(today, e.endDate) <= 75)
      .sort((a, b) => a.endDate.localeCompare(b.endDate));

    const birthdays = active
      .filter((e) => e.birthDate && U.parseISO(e.birthDate).getMonth() === new Date().getMonth())
      .sort((a, b) => U.parseISO(a.birthDate).getDate() - U.parseISO(b.birthDate).getDate());

    const expDocs = store.db.documents.filter((d) => d.expiryDate && U.diffDays(today, d.expiryDate) <= 45).length;
    const topDept = depts[0];
    const topAge = ageGroups.slice().sort((a,b)=>b.value-a.value)[0];
    const topReligion = religions[0];
    const pendingCount = pendingLeaves.length;
    const attentionCount = pendingCount + expiring.length + expDocs;

    const attendanceTone = monthRate >= 90 ? "success" : monthRate >= 75 ? "warn" : "danger";
    const attendanceLabel = monthRate >= 90 ? "Kondisi baik" : monthRate >= 75 ? "Perlu dipantau" : "Perlu tindakan";

    const kpis = [
      { label: "Total Karyawan", value: U.num(active.length), icon: "users", tone: "brand", sub: `<span class="trend up">${HR.icon("arrowUp", 12)} ${newHires}</span> bergabung bulan ini`, hint: "Lihat daftar karyawan", go: "employees" },
      { label: "Hadir Hari Ini", value: rate + "%", icon: "calendarCheck", tone: "success", sub: `${present} dari ${active.length} karyawan hadir`, hint: "Buka absensi harian", go: "attendance" },
      { label: "Perlu Ditindak", value: U.num(late + away + pendingCount), icon: "clock", tone: "warn", sub: `${late} terlambat ? ${away} izin/sakit/cuti`, hint: "Cek yang perlu perhatian", go: "attendance" },
      { label: "Payroll Terakhir", value: U.moneyShort(payTotals.net), icon: "wallet", tone: "violet", sub: latestPay ? `${U.monthLabel(latestPay.period)} ? ${latestPay.status}` : "Belum ada payroll", hint: "Buka payroll", go: "payroll" },
    ];

    const insights = [
      { icon: "calendarCheck", tone: attendanceTone, title: `Kehadiran periode ${U.monthLabel(period)}`, text: monthRecs.length ? `Rata-rata kehadiran <b>${monthRate}%</b> (${attendanceLabel.toLowerCase()}). ${monthLate} catatan terlambat, ${monthLeave} izin/sakit/cuti.` : "Belum ada data absensi pada periode ini. Import absensi untuk melihat tren." },
      { icon: "building", tone: "brand", title: "Komposisi tim", text: topDept ? `Departemen terbesar: <b>${U.esc(topDept.label)}</b> (${topDept.value} orang). ${topAge ? `Kelompok usia terbanyak: <b>${U.esc(topAge.label)}</b>.` : ""}` : "Belum ada data departemen." },
      { icon: "users", tone: "info", title: "Profil karyawan", text: topReligion ? `Agama terbanyak: <b>${U.esc(topReligion.label)}</b> (${topReligion.value} orang). Total ${active.length} karyawan aktif pada filter ini.` : "Data profil belum tersedia." },
      { icon: "alert", tone: attentionCount ? "warn" : "success", title: "Perlu perhatian", text: attentionCount ? `${pendingCount} pengajuan cuti menunggu, ${expiring.length} kontrak mendekati akhir, ${expDocs} dokumen perlu diperbarui.` : "Tidak ada item mendesak saat ini. Semua aman dipantau." },
    ];

    const deptOptions = [`<option value="">Semua departemen</option>`]
      .concat(store.db.departments.map((d) => `<option value="${d.id}" ${deptId === d.id ? "selected" : ""}>${U.esc(d.name)}</option>`)).join("");

    return `
      <div class="crm-page-head">
        <div>
          <div class="crm-page-eyebrow">${U.greeting()} ? ${U.fmtDateFull(today)}</div>
          <h1 class="crm-page-title">Ringkasan SDM</h1>
          <p class="crm-page-sub">${pendingCount ? `<strong>${pendingCount} pengajuan</strong> menunggu keputusan.` : "Tidak ada pengajuan yang menunggu."} ${attentionCount ? `Ada ${attentionCount} hal yang perlu dipantau hari ini.` : "Operasional tim hari ini dalam kondisi baik."}</p>
        </div>
        <div class="crm-page-actions">
          ${store.can("employees.manage") ? `<button class="btn" data-new-emp>${HR.icon("userPlus", 16)} Tambah Karyawan</button>` : ""}
          ${store.can("payroll.manage") ? `<button class="btn secondary" data-gen-payroll>${HR.icon("wallet", 16)} Buat Payroll</button>` : ""}
          <button class="btn secondary" data-go="reports">${HR.icon("chart", 16)} Laporan</button>
        </div>
      </div>

      <div class="card crm-toolbar mb-16">
        <div class="card-body dash-filter">
          <div class="dash-filter-left">
            <div class="dash-filter-title">Tampilan data</div>
            <div class="tiny muted">Filter ringkasan berdasarkan departemen dan periode.</div>
          </div>
          <div class="dash-filter-controls">
            <label class="dash-filter-field"><span>Departemen</span><select class="input select" id="dash-dept">${deptOptions}</select></label>
            <label class="dash-filter-field"><span>Periode</span><input class="input" type="month" id="dash-period" value="${U.esc(period)}" /></label>
            ${(deptId || period !== U.monthKey(today)) ? `<button class="btn sm ghost" id="dash-reset">Reset filter</button>` : ""}
          </div>
        </div>
      </div>

      <div class="grid kpi-grid crm-kpi-grid mb-16">
        ${kpis.map((k) => `<div class="card kpi kpi-click" data-go="${k.go || "employees"}" role="button" tabindex="0" title="${U.esc(k.hint || "")}">
          <div class="kpi-top"><div><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.value}</div></div><div class="kpi-ic ${k.tone}">${HR.icon(k.icon, 18)}</div></div>
          <div class="kpi-sub">${k.sub}</div>
          <div class="kpi-link">${U.esc(k.hint || "Lihat detail")} ${HR.icon("arrowRight", 13)}</div>
        </div>`).join("")}
      </div>

      <div class="insight-grid mb-16">
        ${insights.map((n) => `<div class="card insight-card tone-${n.tone}">
          <div class="insight-ic">${HR.icon(n.icon, 17)}</div>
          <div>
            <div class="insight-title">${n.title}</div>
            <div class="insight-text">${n.text}</div>
          </div>
        </div>`).join("")}
      </div>

      <div class="grid dash-main mb-16">
        <div class="grid" style="gap:18px">
          <div class="card">
            <div class="card-head"><div><h3>Tren kehadiran</h3><p>Persentase kehadiran 14 hari kerja terakhir${deptId ? " (sesuai filter)" : ""}.</p></div>
              <span class="chip brand">${HR.icon("trendingUp", 13)} Rata-rata ${U.avg(trend).toFixed(0)}%</span></div>
            <div class="card-body">${UI.chartLine({ labels: trendLabels, values: trend, height: 220, color: "#3b6fd4", suffix: "%", min: 40 })}</div>
          </div>
          <div class="card">
            <div class="card-head"><div><h3>Tren payroll</h3><p>Total take home pay 4 periode terakhir.</p></div>
              <button class="btn sm ghost" data-go="payroll">Detail ${HR.icon("arrowRight", 14)}</button></div>
            <div class="card-body">${runs.length ? UI.chartBars({ labels: payLabels, values: payValues, height: 190, color: "#5b7c99", money: true }) : UI.empty({ icon: "wallet", title: "Belum ada data payroll", text: "Buat payroll untuk melihat tren biaya gaji." })}</div>
          </div>
        </div>

        <div class="grid" style="gap:18px">
          <div class="card">
            <div class="card-head"><h3>Komposisi karyawan</h3><span class="tiny muted">${active.length} aktif</span></div>
            <div class="card-body">
              ${UI.donut(statusSegs, { size: 154, thickness: 15, centerValue: active.length, centerLabel: "Karyawan" })}
              ${UI.legend(statusSegs)}
              <div class="divider"></div>
              <div class="row between">
                <div class="chart-legend-row">${genderSegs.map((g) => `<span><i style="background:${g.color}"></i>${g.label}</span>`).join("")}</div>
                <div class="tiny muted">${genderSegs[0].value} : ${genderSegs[1].value}</div>
              </div>
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Sebaran departemen</h3><button class="btn link sm" data-go="employees">Semua</button></div>
            <div class="card-body">${UI.hbars(depts, activeAll.length || active.length)}</div>
          </div>
        </div>
      </div>

      <div class="grid split mb-16">
        <div class="card">
          <div class="card-head"><div><h3>Pengajuan cuti & izin</h3><p>${pendingCount} menunggu persetujuan</p></div><button class="btn sm ghost" data-go="attendance" data-tab-target="leaves">Lihat semua</button></div>
          <div class="card-body flush">
            ${pendingLeaves.length ? `<div class="table-wrap"><table class="table compact"><thead><tr><th>Karyawan</th><th>Jenis</th><th>Periode</th><th class="right">Hari</th><th class="right">Aksi</th></tr></thead><tbody>
              ${pendingLeaves.slice(0, 5).map((l) => {
                const e = store.employee(l.employeeId) || {};
                return `<tr><td><div class="person">${U.avatar(e.name, 30)}<div class="person-meta"><strong>${U.esc(e.name || "-")}</strong><span>${U.esc(store.deptName(e.departmentId))}</span></div></div></td>
                  <td>${U.esc(l.type)}</td><td class="nowrap">${U.fmtDateShort(l.startDate)} - ${U.fmtDateShort(l.endDate)}</td><td class="right">${l.days}</td>
                  <td class="right"><div class="tbl-actions">${store.can("attendance.approve") ? `<button class="icon-btn" title="Setujui" data-approve="${l.id}" style="color:var(--success)">${HR.icon("check", 16)}</button><button class="icon-btn danger" title="Tolak" data-reject="${l.id}">${HR.icon("x", 16)}</button>` : UI.statusBadge("Menunggu")}</div></td></tr>`;
              }).join("")}
            </tbody></table></div>` : UI.empty({ icon: "checkCircle", title: "Tidak ada pengajuan tertunda", text: "Semua pengajuan cuti sudah diproses." })}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Kontrak perlu diperhatikan</h3><span class="badge badge-warn">75 hari ke depan</span></div>
          <div class="card-body flush">
            ${expiring.length ? `<div class="list">${expiring.slice(0, 5).map((e) => `<div class="list-item">
              ${U.avatar(e.name, 32)}
              <div class="list-main"><strong>${U.esc(e.name)}</strong><span>${U.esc(store.posName(e.positionId))}</span></div>
              <div class="right"><div class="tiny strong" style="color:${U.diffDays(today, e.endDate) <= 30 ? "var(--danger)" : "var(--warn)"}">${U.diffDays(today, e.endDate)} hari lagi</div><div class="tiny muted">${U.fmtDate(e.endDate, "short")}</div></div>
            </div>`).join("")}</div>` : `<div class="empty" style="padding:26px"><p class="muted small">Tidak ada kontrak yang mendekati batas waktu.</p></div>`}
          </div>
        </div>
      </div>

      <div class="grid dash-main mb-16">
        <div class="card">
          <div class="card-head"><div><h3>Analitik jenjang umur</h3><p>Distribusi usia karyawan aktif${deptId ? " (sesuai filter)" : ""}.</p></div><span class="chip">${HR.icon("users", 13)} ${active.length} karyawan</span></div>
          <div class="card-body">${ageGroups.length ? UI.hbars(ageGroups, active.length) : UI.empty({ icon:"chart", title:"Belum ada data umur", text:"Lengkapi tanggal lahir karyawan untuk melihat analitik ini." })}</div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Analitik agama</h3><p>Komposisi agama karyawan aktif.</p></div></div>
          <div class="card-body">
            ${religions.length ? UI.donut(religions, { size: 154, thickness: 15, centerValue: active.length, centerLabel: "Karyawan" }) : UI.empty({ icon:"chart", title:"Belum ada data agama" })}
            ${religions.length ? UI.legend(religions) : ""}
          </div>
        </div>
      </div>

      <div class="grid split mb-16">
        <div class="card">
          <div class="card-head"><div><h3>Analitik jabatan</h3><p>Jabatan dengan jumlah karyawan terbanyak.</p></div><button class="btn link sm" data-go="employees">Lihat karyawan</button></div>
          <div class="card-body">${positions.length ? UI.hbars(positions, active.length) : UI.empty({ icon:"chart", title:"Belum ada data jabatan" })}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Ulang tahun bulan ini</h3><span class="tiny muted">${U.monthLabel(thisMonth)}</span></div>
          <div class="card-body flush">
            ${birthdays.length ? `<div class="list">${birthdays.slice(0, 5).map((e) => `<div class="list-item">${U.avatar(e.name, 32)}<div class="list-main"><strong>${U.esc(e.name)}</strong><span>${U.esc(store.deptName(e.departmentId))}</span></div><div class="right"><div class="tiny strong">${U.fmtDate(e.birthDate).split(" ").slice(0, 2).join(" ")}</div><div class="tiny muted">${U.age(e.birthDate)} tahun</div></div></div>`).join("")}</div>` : `<div class="empty" style="padding:26px"><p class="muted small">Tidak ada ulang tahun bulan ini.</p></div>`}
          </div>
        </div>
      </div>

      <div class="grid split">
        <div class="card">
          <div class="card-head"><h3>Aktivitas terbaru</h3><button class="btn link sm" data-go="settings" data-tab-target="logs">Lihat log</button></div>
          <div class="card-body flush">
            <div class="list">${store.db.logs.slice(0, 5).map((lg) => {
              const u = store.user(lg.userId);
              return `<div class="list-item"><div class="kpi-ic" style="width:30px;height:30px;border-radius:8px">${HR.icon("sparkles", 14)}</div><div class="list-main"><strong>${U.esc(lg.action)}</strong><span>${U.esc(lg.detail)}</span></div><span class="tiny muted nowrap">${U.relTime(lg.at)}</span></div>`;
            }).join("")}</div>
          </div>
        </div>
      </div>`;
  }

  function mountAdmin(root) {
    U.$$("[data-approve]", root).forEach((b) => {
      b.onclick = () => approveLeave(b.dataset.approve, "Disetujui");
    });
    U.$$("[data-reject]", root).forEach((b) => {
      b.onclick = () => approveLeave(b.dataset.reject, "Ditolak");
    });

    // Interactive filters
    const dept = root.querySelector("#dash-dept");
    if (dept) dept.onchange = () => { dState.dept = dept.value; HR.app.refresh(); };
    const period = root.querySelector("#dash-period");
    if (period) period.onchange = () => { dState.period = period.value || U.monthKey(U.todayISO()); HR.app.refresh(); };
    const reset = root.querySelector("#dash-reset");
    if (reset) reset.onclick = () => { dState.dept = ""; dState.period = U.monthKey(U.todayISO()); HR.app.refresh(); };

    // KPI cards are clickable
    U.$$("[data-go].kpi-click", root).forEach((card) => {
      card.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); } };
    });

    const newEmp = root.querySelector("[data-new-emp]");
    if (newEmp) newEmp.onclick = () => HR.views.employees.openForm(null);
    const gen = root.querySelector("[data-gen-payroll]");
    if (gen) gen.onclick = () => {
      const period = U.monthKey(U.todayISO());
      UI.confirm({ title: "Buat payroll " + U.monthLabel(period) + "?", message: "Sistem akan menghitung gaji karyawan aktif berdasarkan data absensi periode ini.", confirmText: "Buat payroll" }).then((ok) => {
        if (!ok) return;
        const res = store.generatePayroll(period);
        if (!res.ok) return UI.toast(res.error, "danger");
        UI.toast("Payroll berhasil dibuat.", "success");
        HR.app.refresh();
      });
    };
  }

  function approveLeave(id, status) {
    UI.confirm({
      title: status === "Disetujui" ? "Setujui pengajuan?" : "Tolak pengajuan?",
      message: status === "Disetujui" ? "Pengajuan akan disetujui dan tercatat pada riwayat cuti karyawan." : "Pengajuan akan ditolak dan karyawan dapat mengajukan ulang.",
      confirmText: status === "Disetujui" ? "Setujui" : "Tolak",
      danger: status !== "Disetujui",
    }).then((ok) => {
      if (!ok) return;
      const l = store.db.leaves.find((x) => x.id === id);
      if (!l) return;
      l.status = status;
      l.approvedBy = (store.currentEmployee() || {}).id || null;
      l.approvedAt = new Date().toISOString();
      store.save();
      store.log("Approval", `${status === "Disetujui" ? "Menyetujui" : "Menolak"} pengajuan ${l.type} — ${store.employeeName(l.employeeId)}.`);
      UI.toast(`Pengajuan ${status.toLowerCase()}.`, status === "Disetujui" ? "success" : "info");
      HR.app.refresh();
    });
  }

  /* =====================================================
     EMPLOYEE DASHBOARD
     ===================================================== */
  function renderEmployee() {
    const emp = store.currentEmployee();
    if (!emp) return `<div class="card"><div class="empty"><h4>Profil karyawan tidak ditemukan</h4><p>Hubungi administrator untuk menautkan akun Anda.</p></div></div>`;
    const today = U.todayISO();
    const month = U.monthKey(today);
    const sum = store.attendanceSummary(emp.id, month);
    const leave = store.leaveBalance(emp.id);
    const myTrainings = store.db.participants.filter((p) => p.employeeId === emp.id);
    const myDocs = store.db.documents.filter((d) => d.employeeId === emp.id);
    const myPayrolls = store.db.payrolls
      .filter((r) => r.items.some((i) => i.employeeId === emp.id))
      .sort((a, b) => b.period.localeCompare(a.period));
    const latestPay = myPayrolls[0];
    const latestItem = latestPay ? latestPay.items.find((i) => i.employeeId === emp.id) : null;
    const rec = store.todayRecord(emp.id);
    const last7 = U.rangeDates(U.addDays(today, -7), today).filter((d) => !U.isWeekend(d));
    const expDocs = myDocs.filter((d) => d.expiryDate && U.diffDays(today, d.expiryDate) <= 60);

    return `
      <div class="hello">
        <div style="position:relative;z-index:2">
          <div class="tiny" style="color:#c7d2fe;font-weight:600;letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">${U.greeting()}, selamat bekerja</div>
          <h2>${U.esc(emp.name)}</h2>
          <p>${U.esc(store.posName(emp.positionId))} · ${U.esc(store.deptName(emp.departmentId))}</p>
          <div class="hello-meta">
            <div><strong>${leave.remaining} hari</strong>Sisa cuti tahunan</div>
            <div><strong>${sum.rate}%</strong>Kehadiran bulan ini</div>
            <div><strong>${myTrainings.length}</strong>Training diikuti</div>
          </div>
        </div>
        <div class="hello-actions">
          <button class="btn white" data-go="attendance">${HR.icon("clock", 16)} Absensi Saya</button>
          <button class="btn ghost" data-go="payroll">${HR.icon("wallet", 16)} Lihat Payslip</button>
        </div>
      </div>

      <div class="grid kpi-grid mb-16">
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Kehadiran Bulan Ini</div><div class="kpi-value">${sum.rate}%</div></div><div class="kpi-ic success">${HR.icon("calendarCheck", 19)}</div></div><div class="kpi-sub">${sum.Hadir} hadir · ${sum.Terlambat} terlambat</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Sisa Cuti Tahunan</div><div class="kpi-value">${leave.remaining} <span style="font-size:14px;font-weight:600;color:var(--muted)">/ ${leave.quota} hari</span></div></div><div class="kpi-ic info">${HR.icon("calendar", 19)}</div></div><div class="kpi-sub">${leave.used} hari sudah digunakan</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Training Diikuti</div><div class="kpi-value">${myTrainings.length}</div></div><div class="kpi-ic violet">${HR.icon("graduation", 19)}</div></div><div class="kpi-sub">${myTrainings.filter((p) => p.status === "Selesai").length} selesai dengan sertifikat</div></div>
        <div class="card kpi"><div class="kpi-top"><div><div class="kpi-label">Take Home Pay Terakhir</div><div class="kpi-value" style="font-size:22px">${latestItem ? U.moneyShort(latestItem.net) : "—"}</div></div><div class="kpi-ic warn">${HR.icon("wallet", 19)}</div></div><div class="kpi-sub">${latestPay ? U.monthLabel(latestPay.period) : "Belum ada payroll"}</div></div>
      </div>

      <div class="grid split mb-16">
        <div class="card">
          <div class="card-head"><h3>Absensi Hari Ini</h3><span class="badge badge-${rec && rec.clockIn ? "success" : "muted"}">${rec && rec.clockIn ? "Sudah absen masuk" : "Belum absen"}</span></div>
          <div class="card-body">
            <div class="clock-card">
              <div class="clock-grid">
                <div>
                  <div class="clock-date">${U.fmtDateFull(today)}</div>
                  <div class="clock-time" id="live-clock">--:--:--</div>
                  <div class="mt-8"><span class="clock-status">${HR.icon("mapPin", 13)} ${U.esc(rec && rec.location && rec.location !== "-" ? rec.location : "Kantor Pusat — Jakarta")}</span></div>
                </div>
                <div class="right">
                  <div style="font-size:11px;color:#9fb0cf;margin-bottom:4px">Masuk</div>
                  <div style="font-size:20px;font-weight:700">${rec && rec.clockIn ? rec.clockIn : "--:--"}</div>
                  <div style="font-size:11px;color:#9fb0cf;margin:8px 0 4px">Keluar</div>
                  <div style="font-size:20px;font-weight:700">${rec && rec.clockOut ? rec.clockOut : "--:--"}</div>
                </div>
              </div>
              <div class="clock-actions">
                <button class="btn white" data-clock="in" ${rec && rec.clockIn ? "disabled" : ""}>${HR.icon("checkCircle", 16)} Absen Masuk</button>
                <button class="btn ghost" data-clock="out" ${!rec || !rec.clockIn || rec.clockOut ? "disabled" : ""}>${HR.icon("logout", 16)} Absen Keluar</button>
              </div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Rekap Kehadiran</h3><span class="tiny muted">${U.monthLabel(month)}</span></div>
          <div class="card-body">
            <div class="row" style="gap:18px;align-items:center">
              ${UI.ring(sum.rate, 104, "#4f46e5", "Hadir")}
              <div class="grow">
                <div class="row between tiny mb-4"><span class="muted">Hadir</span><b>${sum.Hadir}</b></div>
                <div class="row between tiny mb-4"><span class="muted">Terlambat</span><b>${sum.Terlambat}</b></div>
                <div class="row between tiny mb-4"><span class="muted">Izin / Sakit</span><b>${sum.Izin + sum.Sakit}</b></div>
                <div class="row between tiny mb-4"><span class="muted">Cuti</span><b>${sum.Cuti}</b></div>
                <div class="row between tiny"><span class="muted">Alpha</span><b>${sum.Alpha}</b></div>
              </div>
            </div>
            <div class="divider"></div>
            <div class="row between mb-8"><span class="small strong">Riwayat 7 hari</span><button class="btn link sm" data-go="attendance">Semua</button></div>
            <div class="att-summary">
              ${last7.map((d) => {
                const r = store.db.attendance.find((a) => a.employeeId === emp.id && a.date === d);
                const st = r ? r.status : "—";
                const cls = r ? r.status : "off";
                return `<span class="cell ${cls}" title="${U.fmtDate(d)} · ${st}" style="width:30px;height:30px;border-radius:8px;flex-direction:column;font-size:8px">${U.DAYS_SHORT[U.parseISO(d).getDay()]}<b style="font-size:10px">${U.parseISO(d).getDate()}</b></span>`;
              }).join("")}
            </div>
          </div>
        </div>
      </div>

      <div class="grid cols-3">
        <div class="card">
          <div class="card-head"><h3>Training Saya</h3><button class="btn link sm" data-go="training">Semua</button></div>
          <div class="card-body flush">
            ${myTrainings.length ? `<div class="list">${myTrainings.slice(0, 3).map((p) => {
              const t = store.db.trainings.find((x) => x.id === p.trainingId);
              if (!t) return "";
              return `<div class="list-item"><div class="kpi-ic violet" style="width:32px;height:32px;border-radius:9px">${HR.icon("graduation", 15)}</div><div class="list-main"><strong>${U.esc(U.truncate(t.title, 30))}</strong><span>${U.fmtDate(t.startDate, "short")} · ${U.esc(t.mode)}</span></div>${UI.statusBadge(p.status)}</div>`;
            }).join("")}</div>` : UI.empty({ icon: "graduation", title: "Belum ada training", text: "Ikuti training untuk meningkatkan kompetensi." })}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Dokumen Saya</h3><button class="btn link sm" data-go="documents">Semua</button></div>
          <div class="card-body flush">
            ${myDocs.length ? `<div class="list">${myDocs.slice(0, 3).map((d) => `<div class="list-item"><div class="doc-ic doc" style="width:32px;height:32px;border-radius:9px">${HR.icon("fileText", 15)}</div><div class="list-main"><strong>${U.esc(U.truncate(d.name, 30))}</strong><span>${U.esc(d.category)} · ${U.esc(d.fileType)}</span></div></div>`).join("")}</div>` : UI.empty({ icon: "folder", title: "Belum ada dokumen" })}
          </div>
          ${expDocs.length ? `<div class="card-foot"><span class="badge badge-danger">${expDocs.length} dokumen perlu diperbarui</span></div>` : ""}
        </div>

        <div class="card">
          <div class="card-head"><h3>Info Pribadi</h3><button class="btn link sm" data-go="profile">Ubah</button></div>
          <div class="card-body">
            <div class="info-grid" style="grid-template-columns:1fr;gap:11px">
              <div class="info-item"><span>Email</span><div>${U.esc(emp.email || "-")}</div></div>
              <div class="info-item"><span>Telepon</span><div>${U.esc(emp.phone || "-")}</div></div>
              <div class="info-item"><span>Bank</span><div>${U.esc(emp.bankName || "-")} · ${U.esc(emp.bankAccount || "-")}</div></div>
              <div class="info-item"><span>Masa Kerja</span><div>${U.tenure(emp.joinDate)}</div></div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function mountEmployee(root) {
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

    U.$$("[data-clock]", root).forEach((b) => {
      b.onclick = () => {
        const type = b.dataset.clock;
        const res = type === "in" ? store.clockIn(emp.id) : store.clockOut(emp.id);
        if (!res.ok) return UI.toast(res.error, "danger");
        UI.toast(type === "in" ? `Absen masuk tercatat pukul ${res.record.clockIn}.` : `Absen keluar tercatat pukul ${res.record.clockOut}.`, "success");
        HR.app.refresh();
      };
    });
  }

  function bindCommon(root) {
    U.$$("[data-go]", root).forEach((b) => {
      b.onclick = () => {
        const tab = b.dataset.tabTarget;
        HR.app.go(b.dataset.go, tab ? { tab } : null);
      };
    });
  }
})();
