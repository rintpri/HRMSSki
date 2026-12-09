/* =========================================================
   NusaHR — App shell, auth & router
   ========================================================= */
(function () {
  "use strict";
  const HR = (window.HR = window.HR || {});
  const U = HR.util;
  const UI = HR.ui;
  const store = HR.store;
  HR.views = HR.views || {};
  HR.viewState = HR.viewState || {};

  const NAV = [
    {
      label: "Utama",
      items: [{ route: "dashboard", label: "Dashboard", icon: "dashboard" }],
    },
    {
      label: "Kepegawaian",
      items: [
        { route: "employees", label: "Karyawan", icon: "users", perm: "employees.view" },
        { route: "attendance", label: "Absensi", icon: "calendarCheck", perm: "attendance.view" },
        { route: "documents", label: "Dokumen & Arsip", icon: "folder", perm: "documents.view" },
        { route: "training", label: "Training", icon: "graduation", perm: "training.view" },
      ],
    },
    {
      label: "Keuangan",
      items: [{ route: "payroll", label: "Payroll", icon: "wallet", perm: "payroll.view" }],
    },
    {
      label: "Insight",
      items: [{ route: "reports", label: "Laporan & Rekap", icon: "chart", perm: "reports.view" }],
    },
    {
      label: "Sistem",
      items: [{ route: "settings", label: "Pengaturan", icon: "settings", perm: "settings.manage" }],
    },
  ];

  const NAV_EMPLOYEE = [
    {
      label: "Ruang Saya",
      items: [
        { route: "dashboard", label: "Dashboard Saya", icon: "dashboard" },
        { route: "attendance", label: "Absensi Saya", icon: "clock" },
        { route: "documents", label: "Dokumen Saya", icon: "folder" },
        { route: "training", label: "Training Saya", icon: "graduation" },
        { route: "payroll", label: "Payslip Saya", icon: "wallet" },
      ],
    },
    { label: "Akun", items: [{ route: "profile", label: "Profil Saya", icon: "user" }] },
  ];

  const ROUTE_TITLES = {
    dashboard: "Dashboard",
    employees: "Karyawan",
    attendance: "Absensi",
    documents: "Dokumen & Arsip",
    training: "Training",
    payroll: "Payroll",
    reports: "Laporan & Rekap",
    settings: "Pengaturan",
    profile: "Profil Saya",
  };

  const app = (HR.app = {
    boot() {
      store.init();
      app.applyTheme(store.db.settings.theme || "light");
      if (store.currentUser()) app.renderShell();
      else app.renderLogin();
    },

    applyTheme(theme) {
      document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
    },

    toggleTheme() {
      const s = store.db.settings;
      s.theme = s.theme === "dark" ? "light" : "dark";
      store.save();
      app.applyTheme(s.theme);
      app.refresh();
    },

    /* ---------------- login ---------------- */
    renderLogin() {
      const s = store.db.settings;
      const root = document.getElementById("app");
      document.title = `Masuk · ${s.appName}`;
      root.innerHTML = `
      <div class="login-screen">
        <section class="login-art">
          <div class="login-art-inner">
            <div class="login-brand">
              <div class="brand-logo">${U.esc(s.logoInitial || "N")}</div>
              <div><div class="brand-name">${U.esc(s.appName)}</div><div class="brand-sub">${U.esc(s.tagline)}</div></div>
            </div>
            <div style="margin-top:56px">
              <div class="login-badge">${HR.icon("sparkles", 13)} Platform HR terintegrasi · v${U.esc(s.version || "2.4.0")}</div>
              <h1 class="login-title">Kelola tim.<br/>Tumbuh <em>bersama.</em></h1>
              <p class="login-sub">Satu tempat untuk data karyawan, absensi, arsip dokumen, pelatihan, payroll, dan analitik SDM — dengan kontrol akses berlapis.</p>
              <div class="login-features">
                <div class="login-feature">${HR.icon("users", 18)}<div><strong>Profil 360°</strong><span>Data lengkap setiap karyawan</span></div></div>
                <div class="login-feature">${HR.icon("calendarCheck", 18)}<div><strong>Absensi real-time</strong><span>Clock in/out & rekap otomatis</span></div></div>
                <div class="login-feature">${HR.icon("wallet", 18)}<div><strong>Payroll akurat</strong><span>Slip gaji siap cetak</span></div></div>
                <div class="login-feature">${HR.icon("shield", 18)}<div><strong>Multi-role</strong><span>Admin, atasan, karyawan</span></div></div>
              </div>
              <div class="login-stats">
                <div class="login-stat"><strong>${store.activeEmployees().length}</strong><span>Karyawan aktif</span></div>
                <div class="login-stat"><strong>${store.db.departments.length}</strong><span>Departemen</span></div>
                <div class="login-stat"><strong>100%</strong><span>Data lokal & privat</span></div>
              </div>
            </div>
          </div>
          <div class="login-copy">© ${new Date().getFullYear()} ${U.esc(s.company)} · ${U.esc(s.appName)} HRMS</div>
        </section>

        <section class="login-panel">
          <div class="login-card">
            <div class="login-logo">
              <div class="brand-logo" style="width:34px;height:34px;font-size:16px">${U.esc(s.logoInitial || "N")}</div>
              <div><div style="font-weight:800;font-size:16px">${U.esc(s.appName)}</div><div class="tiny muted">${U.esc(s.tagline)}</div></div>
            </div>
            <h2>Masuk ke akun Anda</h2>
            <p>Gunakan kredensial perusahaan untuk melanjutkan.</p>
            <form class="login-form" id="login-form" autocomplete="on">
              <label class="field"><span class="field-label">Username</span>
                <input class="input" name="username" id="login-username" placeholder="contoh: admin" autocomplete="username" required />
              </label>
              <label class="field"><span class="field-label">Password</span>
                <div class="pw-toggle">
                  <input class="input" type="password" name="password" id="login-password" placeholder="Masukkan password" autocomplete="current-password" required />
                  <button type="button" class="icon-btn" id="pw-eye" title="Lihat password">${HR.icon("eye", 17)}</button>
                </div>
              </label>
              <div id="login-error" class="login-error" style="display:none"></div>
              <button class="btn block" type="submit" id="login-submit" style="height:42px">${HR.icon("lock", 16)} Masuk ke ${U.esc(s.appName)}</button>
            </form>
            <div class="demo-box">
              <h5>Akun administrator</h5>
              <div class="demo-accounts">
                <button class="demo-btn" data-demo="admin"><span class="role-ic">${HR.icon("shield", 15)}</span><span><strong>Administrator</strong><span>admin · admin123</span></span>${HR.icon("chevronRight", 15, "chev")}</button>
              </div>
            </div>
            <div class="login-hint">${HR.icon("shield", 13)} Data disimpan di perangkat Anda (localStorage)</div>
          </div>
        </section>
      </div>`;

      const form = document.getElementById("login-form");
      const err = document.getElementById("login-error");
      const submit = document.getElementById("login-submit");

      document.getElementById("pw-eye").onclick = () => {
        const inp = document.getElementById("login-password");
        inp.type = inp.type === "password" ? "text" : "password";
      };

      const doLogin = (username, password) => {
        err.style.display = "none";
        submit.disabled = true;
        submit.innerHTML = "Memproses…";
        setTimeout(() => {
          const res = store.login(username, password);
          if (!res.ok) {
            err.textContent = res.error;
            err.style.display = "block";
            submit.disabled = false;
            submit.innerHTML = HR.icon("lock", 16) + " Masuk ke " + U.esc(s.appName);
            return;
          }
          UI.toast(`Selamat datang, ${store.currentEmployee() ? store.currentEmployee().name : username}!`, "success");
          app.renderShell();
          if (!location.hash || location.hash === "#") location.hash = "#/dashboard";
          else app.renderRoute();
        }, 320);
      };

      form.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        doLogin(fd.get("username"), fd.get("password"));
      };

      U.$$("[data-demo]", root).forEach((btn) => {
        btn.onclick = () => {
          const key = btn.dataset.demo;
          const creds = { admin: ["admin", "admin123"] }[key];
          document.getElementById("login-username").value = creds[0];
          document.getElementById("login-password").value = creds[1];
          doLogin(creds[0], creds[1]);
        };
      });
      setTimeout(() => { const u = document.getElementById("login-username"); if (u) u.focus(); }, 60);
    },

    /* ---------------- shell ---------------- */
    renderShell() {
      const user = store.currentUser();
      if (!user) { app.renderLogin(); return; }
      const emp = store.currentEmployee();
      const s = store.db.settings;
            document.getElementById("app").innerHTML = `
      <div class="app">
        <aside class="sidebar" id="sidebar">
          <div class="brand">
            <div class="brand-mark">
              <div class="brand-logo">${U.esc(s.logoInitial || "N")}</div>
              <div class="brand-text"><div class="brand-name">${U.esc(s.appName)}</div><div class="brand-sub">${U.esc(s.company || "Workspace HR")}</div></div>
            </div>
          </div>
          <div class="sidebar-scroll" id="side-nav"></div>
          <div class="sidebar-foot">
            <div class="side-workspace-label">Akun aktif</div>
            <div class="side-user">
              ${U.avatar(emp ? emp.name : user.username, 34)}
              <div class="person-meta grow"><strong>${U.esc(emp ? emp.name : user.username)}</strong><span>${U.esc(store.roleLabel())}</span></div>
              <button class="icon-btn" id="side-logout" title="Keluar">${HR.icon("logout", 16)}</button>
            </div>
          </div>
        </aside>
        <div class="main">
          <header class="topbar">
            <div class="topbar-left">
              <button class="icon-btn menu-toggle" id="menu-toggle" aria-label="Buka menu">${HR.icon("menu", 20)}</button>
              <div class="topbar-title-wrap">
                <div class="topbar-breadcrumb"><span class="crumb-root">Workspace</span><span class="crumb-sep">/</span><span id="topbar-page">Dashboard</span></div>
                <div class="topbar-page-title" id="topbar-page-title">Dashboard</div>
              </div>
            </div>
            <div class="topbar-center">
              <div class="global-search">
                <div class="search-box" id="search-box">
                  <span class="search-ic">${HR.icon("search", 17)}</span>
                  <input id="global-search" class="input" placeholder="Cari karyawan, NIP, atau departemen..." autocomplete="off" />
                  <span class="search-kbd">/</span>
                </div>
                <div id="search-results"></div>
              </div>
            </div>
            <div class="topbar-right">
              <button class="icon-btn theme-toggle" id="theme-toggle" title="Ganti tema">${HR.icon(s.theme === "dark" ? "sun" : "moon", 18)}</button>
              <div class="notif-anchor" id="notif-anchor">
                <button class="icon-btn" id="notif-btn" title="Notifikasi">
                  ${HR.icon("bell", 19)}
                  <span class="dot-badge" id="notif-count" style="display:none">0</span>
                </button>
              </div>
              <div class="user-anchor" id="user-anchor">
                <button class="user-btn" id="user-btn">
                  ${U.avatar(emp ? emp.name : user.username, 32)}
                  <span class="user-btn-meta"><strong>${U.esc(emp ? (emp.name.split(" ").slice(0, 2).join(" ")) : user.username)}</strong><small>${U.esc(store.roleLabel())}</small></span>
                  ${HR.icon("chevronDown", 15, "chev")}
                </button>
              </div>
            </div>
          </header>
          <main class="content" id="view"></main>
        </div>
      </div>
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>`;

      app.renderNav();
      app.bindShell();
      app.renderRoute();
    },

    renderNav() {
      const wrap = document.getElementById("side-nav");
      if (!wrap) return;
      const isEmployee = store.isEmployee();
      const groups = isEmployee ? NAV_EMPLOYEE : NAV;
      const current = app.currentRoute();
      const pendingLeaves = store.db.leaves.filter((l) => l.status === "Menunggu").length;
      const draftPay = store.db.payrolls.filter((p) => p.status === "Draft").length;
      wrap.innerHTML = groups
        .map((g) => {
          const items = g.items.filter((it) => !it.perm || store.can(it.perm));
          if (!items.length) return "";
          return `<div class="nav-group"><div class="nav-label">${U.esc(g.label)}</div>${items
            .map((it) => {
              let badge = "";
              if (it.route === "attendance" && pendingLeaves && store.can("attendance.approve")) badge = `<span class="nav-badge">${pendingLeaves}</span>`;
              if (it.route === "payroll" && draftPay && store.can("payroll.manage")) badge = `<span class="nav-badge">${draftPay}</span>`;
              return `<button class="nav-item ${current === it.route ? "active" : ""}" data-nav="${it.route}">${HR.icon(it.icon, 18)}<span>${U.esc(it.label)}</span>${badge}</button>`;
            })
            .join("")}</div>`;
        })
        .join("");
      U.$$("[data-nav]", wrap).forEach((b) => {
        b.onclick = () => {
          app.go(b.dataset.nav);
          app.closeMobileNav();
        };
      });
      const scrim = document.getElementById("sidebar-backdrop");
      if (scrim) scrim.onclick = app.closeMobileNav;
    },

    bindShell() {
      const menu = document.getElementById("menu-toggle");
      const scrim = document.getElementById("sidebar-backdrop");
      if (menu) menu.onclick = () => {
        const sb = document.getElementById("sidebar");
        const open = sb.classList.toggle("open");
        if (scrim) scrim.classList.toggle("show", open);
      };
      if (scrim) scrim.onclick = app.closeMobileNav;
      const logout = document.getElementById("side-logout");
      if (logout) logout.onclick = app.logout;
      const themeBtn = document.getElementById("theme-toggle");
      if (themeBtn) themeBtn.onclick = app.toggleTheme;
      app.bindSearch();
      app.bindNotifs();
      app.bindUserMenu();
      app.updateNotifBadge();
    },

    closeMobileNav() {
      const sb = document.getElementById("sidebar");
      if (sb) sb.classList.remove("open");
      const scrim = document.getElementById("sidebar-backdrop");
      if (scrim) scrim.classList.remove("show");
      const old = document.querySelector(".sidebar-scrim");
      if (old) old.remove();
    },

    bindSearch() {
      const input = document.getElementById("global-search");
      const res = document.getElementById("search-results");
      if (!input) return;
      const render = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) { res.innerHTML = ""; return; }
        const matches = store.db.employees
          .filter((e) => e.name.toLowerCase().includes(q) || e.nip.toLowerCase().includes(q) || (e.email || "").toLowerCase().includes(q) || store.deptName(e.departmentId).toLowerCase().includes(q))
          .slice(0, 6);
        res.innerHTML = matches.length
          ? `<div class="search-results">${matches
              .map((e) => `<div class="search-item" data-emp="${e.id}">${U.avatar(e.name, 32)}
                <div class="person-meta"><strong>${U.esc(e.name)}</strong><span>${U.esc(e.nip)} · ${U.esc(store.posName(e.positionId))}</span></div>
                ${UI.badge(e.status, U.statusTone(e.status))}</div>`)
              .join("")}</div>`
          : `<div class="search-results"><div class="search-empty">Tidak ada karyawan yang cocok.</div></div>`;
        U.$$("[data-emp]", res).forEach((el) => {
          el.onclick = () => { input.value = ""; res.innerHTML = ""; app.openEmployee(el.dataset.emp); };
        });
      };
      input.oninput = U.debounce(render, 150);
      input.onfocus = () => { if (input.value.trim()) render(); };
      input.onkeydown = (e) => {
        if (e.key === "Enter") {
          const q = input.value.trim();
          if (q) {
            HR.viewState.employees = Object.assign({}, HR.viewState.employees, { q, page: 1 });
            app.go("employees");
            input.value = "";
            res.innerHTML = "";
          }
        }
        if (e.key === "Escape") { res.innerHTML = ""; input.blur(); }
      };
    },

    bindNotifs() {
      const btn = document.getElementById("notif-btn");
      if (!btn) return;
      btn.onclick = (e) => {
        e.stopPropagation();
        if (document.getElementById("notif-pop")) { app.closePopovers(); return; }
        app.closePopovers();
        const items = store.notifications();
        const pop = U.el(`<div class="popover" id="notif-pop">
          <div class="popover-head"><h4>Notifikasi</h4><span class="badge badge-brand">${items.length} baru</span></div>
          <div class="popover-body">
            ${items.length ? items.map((n, i) => `<div class="notif-item" data-notif="${i}">
              <div class="notif-ic ${n.tone}">${HR.icon(n.icon, 16)}</div>
              <div class="list-main"><strong>${U.esc(n.title)}</strong><p>${U.esc(n.text)}</p></div>
            </div>`).join("") : `<div class="empty" style="padding:26px 10px"><div class="empty-ic">${HR.icon("bell", 22)}</div><h4>Tidak ada notifikasi</h4><p>Semua sudah beres.</p></div>`}
          </div>
          <div class="popover-foot"><button class="btn link sm" id="notif-all">Lihat semua aktivitas</button></div>
        </div>`);
        document.getElementById("notif-anchor").appendChild(pop);
        U.$$("[data-notif]", pop).forEach((el) => {
          el.onclick = () => { const n = items[+el.dataset.notif]; app.closePopovers(); if (n && n.route) location.hash = n.route; };
        });
        const all = pop.querySelector("#notif-all");
        if (all) all.onclick = () => { app.closePopovers(); app.go("settings", { tab: "logs" }); };
      };
    },

    bindUserMenu() {
      const btn = document.getElementById("user-btn");
      if (!btn) return;
      btn.onclick = (e) => {
        e.stopPropagation();
        if (document.getElementById("user-pop")) { app.closePopovers(); return; }
        app.closePopovers();
        const emp = store.currentEmployee();
        const pop = U.el(`<div class="popover" style="width:260px" id="user-pop">
          <div class="popover-head" style="display:block">
            <div class="row">${U.avatar(emp ? emp.name : "U", 38)}<div class="person-meta"><strong>${U.esc(emp ? emp.name : "User")}</strong><span>${U.esc(store.currentUser().username)} · ${U.esc(store.roleLabel())}</span></div></div>
          </div>
          <div class="popover-body">
            <button class="menu-item" data-act="profile">${HR.icon("user", 16)} Profil Saya</button>
            ${store.can("settings.manage") ? `<button class="menu-item" data-act="settings">${HR.icon("settings", 16)} Pengaturan Sistem</button>` : ""}
            <button class="menu-item" data-act="theme">${HR.icon(store.db.settings.theme === "dark" ? "sun" : "moon", 16)} Mode ${store.db.settings.theme === "dark" ? "Terang" : "Gelap"}</button>
            <div class="menu-sep"></div>
            <button class="menu-item danger" data-act="logout">${HR.icon("logout", 16)} Keluar</button>
          </div>
        </div>`);
        document.getElementById("user-anchor").appendChild(pop);
        U.$$("[data-act]", pop).forEach((el) => {
          el.onclick = () => {
            const act = el.dataset.act;
            app.closePopovers();
            if (act === "profile") app.go("profile");
            if (act === "settings") app.go("settings");
            if (act === "theme") app.toggleTheme();
            if (act === "logout") app.logout();
          };
        });
      };
    },

    closePopovers() {
      ["notif-pop", "user-pop"].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); });
      const sr = document.getElementById("search-results");
      if (sr) sr.innerHTML = "";
    },

    updateNotifBadge() {
      const el = document.getElementById("notif-count");
      if (!el) return;
      const n = store.notifications().length;
      el.textContent = n > 9 ? "9+" : n;
      el.style.display = n ? "grid" : "none";
    },

    logout() {
      UI.confirm({ title: "Keluar dari aplikasi?", message: "Anda akan diarahkan kembali ke halaman masuk. Data tetap tersimpan di perangkat ini.", confirmText: "Ya, keluar", danger: true }).then((ok) => {
        if (!ok) return;
        store.logout();
        app.closeMobileNav();
        app.closePopovers();
        app.renderLogin();
        location.hash = "";
      });
    },

    /* ---------------- router ---------------- */
    go(route, query) {
      let hash = "#/" + route;
      if (query && Object.keys(query).length) {
        const q = new URLSearchParams();
        Object.keys(query).forEach((k) => { if (query[k] !== undefined && query[k] !== null && query[k] !== "") q.set(k, query[k]); });
        const s = q.toString();
        if (s) hash += "?" + s;
      }
      if (location.hash === hash) app.renderRoute();
      else location.hash = hash;
    },

    currentRoute() {
      const h = (location.hash || "").replace(/^#\/?/, "");
      const path = h.split("?")[0];
      return path.split("/")[0] || "dashboard";
    },

    parseHash() {
      const h = (location.hash || "").replace(/^#\/?/, "");
      const [path, qs] = h.split("?");
      const parts = path.split("/").filter(Boolean);
      const query = {};
      new URLSearchParams(qs || "").forEach((v, k) => (query[k] = v));
      return { route: parts[0] || "dashboard", id: parts[1] || null, query };
    },

    renderRoute() {
      const viewEl = document.getElementById("view");
      if (!viewEl || !store.currentUser()) return;
      const { route, id, query } = app.parseHash();
      const target = HR.views[route] ? route : "dashboard";
      const view = HR.views[target];

      if (!app.allowed(target)) {
        viewEl.innerHTML = `<div class="card"><div class="empty" style="padding:60px 20px">
          <div class="empty-ic">${HR.icon("lock", 26)}</div>
          <h4>Akses terbatas</h4>
          <p>Peran Anda (${U.esc(store.roleLabel())}) tidak memiliki izin untuk membuka halaman ini.</p>
          <button class="btn" id="back-home">Kembali ke Dashboard</button></div></div>`;
        const b = document.getElementById("back-home");
        if (b) b.onclick = () => app.go("dashboard");
        return;
      }

      app.renderNav();
      app.updateNotifBadge();
      app.closePopovers();
            app.renderNav();
      app.updateNotifBadge();
      app.closePopovers();
      const pageTitle = view.title || ROUTE_TITLES[target] || "NusaHR";
      const tp = document.getElementById('topbar-page'); if (tp) tp.textContent = pageTitle;
      const tpt = document.getElementById('topbar-page-title'); if (tpt) tpt.textContent = pageTitle;
      document.title = `${pageTitle} - ${store.db.settings.appName}`;      try {
        viewEl.innerHTML = view.render({ id, query, route: target });
        if (view.mount) view.mount(viewEl, { id, query, route: target });
      } catch (err) {
        console.error(err);
        viewEl.innerHTML = `<div class="card"><div class="empty" style="padding:50px"><div class="empty-ic">${HR.icon("alert", 26)}</div><h4>Terjadi kesalahan saat memuat halaman</h4><p>${U.esc(err.message)}</p><button class="btn" onclick="location.reload()">Muat Ulang</button></div></div>`;
      }

      if (HR.pendingEmployee && target === "employees") {
        const pid = HR.pendingEmployee;
        HR.pendingEmployee = null;
        setTimeout(() => HR.views.employees.openDetail(pid), 80);
      }
      window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    },

    allowed(route) {
      if (route === "settings") return store.can("settings.manage");
      if (route === "employees") return store.can("employees.view");
      if (route === "reports") return store.can("reports.view");
      return true;
    },

    refresh() {
      if (!store.currentUser()) return;
      const { route } = app.parseHash();
      const view = HR.views[route] || HR.views.dashboard;
      const viewEl = document.getElementById("view");
      if (!viewEl) return;
      viewEl.innerHTML = view.render({ id: null, query: {}, route });
      if (view.mount) view.mount(viewEl, { id: null, query: {}, route });
      app.renderNav();
      app.updateNotifBadge();
    },

    openEmployee(id) {
      if (store.can("employees.view")) {
        if (app.currentRoute() === "employees") HR.views.employees.openDetail(id);
        else { HR.pendingEmployee = id; app.go("employees"); }
      } else {
        app.go("profile");
      }
    },
  });

  /* ---------------- boot ---------------- */
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".popover") && !e.target.closest("#notif-btn") && !e.target.closest("#user-btn") && !e.target.closest(".global-search")) {
      app.closePopovers();
    }
  });

  window.addEventListener("hashchange", () => {
    if (!store.currentUser()) return;
    app.renderRoute();
  });

  document.addEventListener("DOMContentLoaded", () => app.boot());
})();
