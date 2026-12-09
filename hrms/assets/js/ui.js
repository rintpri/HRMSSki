/* =========================================================
   NusaHR — UI kit (components, charts, print)
   ========================================================= */
(function () {
  "use strict";
  const HR = (window.HR = window.HR || {});
  const U = HR.util;
  const UI = (HR.ui = {});
  const icon = (n, s, c) => HR.icon(n, s, c);

  /* ---------------- toast ---------------- */
  UI.toast = (msg, tone = "success", ms = 3600) => {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = U.el(`<div class="toast toast-${tone}">
      <span class="toast-ic">${icon(tone === "danger" ? "alert" : tone === "warn" ? "alert" : tone === "info" ? "info" : "checkCircle", 18)}</span>
      <div class="toast-msg">${U.esc(msg)}</div>
      <button class="toast-x" aria-label="Tutup">${icon("x", 14)}</button>
    </div>`);
    root.appendChild(el);
    const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 220); };
    el.querySelector(".toast-x").onclick = kill;
    setTimeout(kill, ms);
  };

  /* ---------------- modal / drawer ---------------- */
  let overlayCount = 0;
  const closeTop = () => {
    const overlays = U.$$("#overlay-root .overlay");
    if (overlays.length) overlays[overlays.length - 1].dispatchEvent(new CustomEvent("close"));
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeTop(); });

  function buildOverlay(inner, cls, onClose) {
    const ov = U.el(`<div class="overlay ${cls}"><div class="overlay-backdrop"></div>${inner}</div>`);
    document.getElementById("overlay-root").appendChild(ov);
    document.body.classList.add("locked");
    overlayCount++;
    const close = () => {
      if (!ov.parentNode) return;
      ov.classList.add("closing");
      setTimeout(() => {
        ov.remove();
        overlayCount = Math.max(0, overlayCount - 1);
        if (!overlayCount) document.body.classList.remove("locked");
        if (onClose) onClose();
      }, 160);
    };
    ov.addEventListener("close", close);
    ov.querySelector(".overlay-backdrop").addEventListener("click", close);
    U.$$("[data-close]", ov).forEach((b) => b.addEventListener("click", close));
    return { root: ov, close };
  }

  UI.modal = ({ title, subtitle, body, footer, size = "md", onMount, onClose }) => {
    const inner = `<div class="modal size-${size}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div class="modal-title-wrap"><h3>${U.esc(title || "")}</h3>${subtitle ? `<p>${U.esc(subtitle)}</p>` : ""}</div>
        <button class="icon-btn" data-close aria-label="Tutup">${icon("x", 18)}</button>
      </div>
      <div class="modal-body">${body || ""}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ""}
    </div>`;
    const h = buildOverlay(inner, "modal-overlay", onClose);
    h.root.querySelector(".modal").addEventListener("click", (e) => e.stopPropagation());
    if (onMount) onMount(h.root, h.close);
    return h;
  };

  UI.drawer = ({ title, subtitle, body, size = "lg", onMount, actions = "", onClose }) => {
    const inner = `<div class="drawer size-${size}" role="dialog" aria-modal="true">
      <div class="drawer-head">
        <div><h3>${U.esc(title || "")}</h3>${subtitle ? `<p>${U.esc(subtitle)}</p>` : ""}</div>
        <div class="drawer-actions">${actions}<button class="icon-btn" data-close aria-label="Tutup">${icon("x", 18)}</button></div>
      </div>
      <div class="drawer-body">${body || ""}</div>
    </div>`;
    const h = buildOverlay(inner, "drawer-overlay", onClose);
    if (onMount) onMount(h.root, h.close);
    return h;
  };

  UI.confirm = ({ title = "Konfirmasi", message = "", confirmText = "Ya, lanjutkan", cancelText = "Batal", danger = false, size = "sm" }) =>
    new Promise((resolve) => {
      let done = false;
      const finish = (val) => { if (done) return; done = true; resolve(val); };
      const h = UI.modal({
        title, size, body: `<p class="confirm-msg">${message}</p>`,
        footer: `<button class="btn ghost" data-no>${U.esc(cancelText)}</button><button class="btn ${danger ? "danger" : "primary"}" data-yes>${U.esc(confirmText)}</button>`,
        onClose: () => finish(false),
        onMount: (root, close) => {
          root.querySelector("[data-no]").onclick = () => { close(); finish(false); };
          root.querySelector("[data-yes]").onclick = () => { close(); finish(true); };
          setTimeout(() => root.querySelector("[data-yes]").focus(), 50);
        },
      });
      return h;
    });

  UI.prompt = ({ title, label, value = "", placeholder = "", confirmText = "Simpan", type = "text" }) =>
    new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const h = UI.modal({
        title, size: "sm",
        body: `<label class="field"><span>${U.esc(label)}</span><input class="input" id="prompt-input" type="${type}" value="${U.esc(value)}" placeholder="${U.esc(placeholder)}" /></label>`,
        footer: `<button class="btn ghost" data-no>Batal</button><button class="btn primary" data-yes>${U.esc(confirmText)}</button>`,
        onClose: () => finish(null),
        onMount: (root, close) => {
          const input = root.querySelector("#prompt-input");
          input.focus(); input.select();
          const ok = () => { const v = input.value.trim(); close(); finish(v || null); };
          root.querySelector("[data-yes]").onclick = ok;
          root.querySelector("[data-no]").onclick = () => { close(); finish(null); };
          input.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
        },
      });
      return h;
    });

  /* ---------------- small components ---------------- */
  UI.badge = (text, tone = "muted", dot = false) =>
    `<span class="badge badge-${tone}">${dot ? '<span class="badge-dot"></span>' : ""}${U.esc(text)}</span>`;
  UI.statusBadge = (text) => UI.badge(text, U.statusTone(text), true);

  UI.iconBtn = (name, title, attrs = "", tone = "") =>
    `<button class="icon-btn ${tone}" title="${U.esc(title)}" ${attrs}>${icon(name, 16)}</button>`;

  UI.field = (label, input, hint, cls = "") =>
    `<label class="field ${cls}"><span class="field-label">${U.esc(label)}</span>${input}${hint ? `<small class="field-hint">${hint}</small>` : ""}</label>`;
  UI.input = (name, value = "", opts = {}) =>
    `<input class="input" name="${name}" value="${U.esc(value)}" type="${opts.type || "text"}" ${opts.placeholder ? `placeholder="${U.esc(opts.placeholder)}"` : ""} ${opts.required ? "required" : ""} ${opts.attrs || ""} />`;
  UI.select = (name, options, value = "", attrs = "") =>
    `<select class="input select" name="${name}" ${attrs}>${options
      .map((o) => {
        const val = typeof o === "string" ? o : o.value;
        const label = typeof o === "string" ? o : o.label;
        return `<option value="${U.esc(val)}" ${String(val) === String(value) ? "selected" : ""}>${U.esc(label)}</option>`;
      })
      .join("")}</select>`;
  UI.textarea = (name, value = "", attrs = "") => `<textarea class="input textarea" name="${name}" ${attrs}>${U.esc(value)}</textarea>`;

  UI.empty = ({ icon: ic = "inbox", title = "Belum ada data", text = "", action = "" }) =>
    `<div class="empty"><div class="empty-ic">${icon(ic, 26)}</div><h4>${U.esc(title)}</h4>${text ? `<p>${U.esc(text)}</p>` : ""}${action}</div>`;

  UI.progress = (value, tone = "brand") =>
    `<div class="progress"><div class="progress-bar tone-${tone}" style="width:${Math.max(0, Math.min(100, value))}%"></div></div>`;

  UI.ring = (value, size = 96, tone = "#4f46e5", label = "") => {
    const r = 42, c = 2 * Math.PI * r;
    const off = c - (Math.max(0, Math.min(100, value)) / 100) * c;
    return `<div class="ring" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="9"/>
        <circle cx="50" cy="50" r="${r}" fill="none" stroke="${tone}" stroke-width="9" stroke-linecap="round"
          stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 50 50)" />
      </svg>
      <div class="ring-label"><strong>${Math.round(value)}%</strong><small>${U.esc(label)}</small></div>
    </div>`;
  };

  UI.pageHeader = ({ title, subtitle, actions = "", eyebrow = "" }) =>
    `<div class="page-head">
      <div>${eyebrow ? `<div class="eyebrow">${U.esc(eyebrow)}</div>` : ""}<h1>${U.esc(title)}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}</div>
      <div class="page-actions">${actions}</div>
    </div>`;

  UI.tabs = (items, active, name = "tabs") =>
    `<div class="tabs" data-tabs="${name}">${items
      .map((t) => `<button class="tab ${t.id === active ? "active" : ""}" data-tab="${t.id}">${t.icon ? icon(t.icon, 16) : ""}${U.esc(t.label)}${t.count !== undefined ? `<span class="tab-count">${t.count}</span>` : ""}</button>`)
      .join("")}</div>`;

  UI.bindTabs = (root, onChange) => {
    U.$$("[data-tab]", root).forEach((btn) => {
      btn.addEventListener("click", () => {
        U.$$("[data-tab]", btn.parentElement).forEach((b) => b.classList.toggle("active", b === btn));
        onChange(btn.dataset.tab);
      });
    });
  };

  /* ---------------- charts ---------------- */
  const uid = () => "g" + Math.random().toString(36).slice(2, 8);

  UI.chartLine = ({ labels = [], values = [], height = 220, color = "#4a7dc2", suffix = "", min = null, showArea = true }) => {
    if (!values.length) return UI.empty({ icon: "chart", title: "Belum ada data grafik" });
    const W = 760, H = height, pad = { l: 34, r: 14, t: 18, b: 28 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const vmax = Math.max.apply(null, values.concat([1]));
    const vmin = min !== null ? min : Math.min.apply(null, values.concat([0]));
    const top = vmax + (vmax - vmin) * 0.12 || 1;
    const bottom = Math.max(0, vmin - (vmax - vmin) * 0.12);
    const x = (i) => pad.l + (labels.length <= 1 ? iw / 2 : (i * iw) / (labels.length - 1));
    const y = (v) => pad.t + ih * (1 - (v - bottom) / (top - bottom || 1));
    const pts = values.map((v, i) => ({ x: x(i), y: y(v), v }));
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
    }
    const gid = uid();
    const area = showArea ? `${d} L ${pts[pts.length - 1].x} ${pad.t + ih} L ${pts[0].x} ${pad.t + ih} Z` : "";
    let grid = "";
    for (let i = 0; i <= 3; i++) {
      const gy = pad.t + (ih / 3) * i;
      const val = top - ((top - bottom) / 3) * i;
      grid += `<line x1="${pad.l}" y1="${gy}" x2="${W - pad.r}" y2="${gy}" class="chart-grid"/>
        <text x="${pad.l - 8}" y="${gy + 4}" text-anchor="end" class="chart-axis">${Math.round(val)}${suffix}</text>`;
    }
    let xlabels = "";
    const step = Math.ceil(labels.length / 7);
    labels.forEach((l, i) => {
      if (i % step !== 0 && i !== labels.length - 1) return;
      xlabels += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="chart-axis">${U.esc(l)}</text>`;
    });
    const dots = pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#fff" stroke="${color}" stroke-width="2"><title>${U.esc(labels[pts.indexOf(p)] || "")}: ${p.v}${suffix}</title></circle>`).join("");
    return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="chart" preserveAspectRatio="none">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity=".22"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid}
      ${area ? `<path d="${area}" fill="url(#${gid})"/>` : ""}
      <path d="${d}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>
      ${dots}${xlabels}
    </svg></div>`;
  };

  UI.chartBars = ({ labels = [], values = [], height = 200, color = "#4a7dc2", suffix = "", money = false }) => {
    if (!values.length) return UI.empty({ icon: "chart", title: "Belum ada data grafik" });
    const W = 760, H = height, pad = { l: 46, r: 12, t: 16, b: 30 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const max = Math.max.apply(null, values.concat([1])) * 1.12;
    const bw = Math.min(46, (iw / values.length) * 0.52);
    let bars = "";
    values.forEach((v, i) => {
      const cx = pad.l + (iw / values.length) * (i + 0.5);
      const h = (v / max) * ih;
      bars += `<rect x="${cx - bw / 2}" y="${pad.t + ih - h}" width="${bw}" height="${Math.max(2, h)}" rx="6" fill="${color}" opacity="${0.35 + (0.65 * (i + 1)) / values.length}">
        <title>${U.esc(labels[i] || "")}: ${money ? U.money(v) : v + suffix}</title></rect>
        <text x="${cx}" y="${H - 10}" text-anchor="middle" class="chart-axis">${U.esc(labels[i] || "")}</text>`;
    });
    let grid = "";
    for (let i = 0; i <= 3; i++) {
      const gy = pad.t + (ih / 3) * i;
      const val = max - (max / 3) * i;
      grid += `<line x1="${pad.l}" y1="${gy}" x2="${W - pad.r}" y2="${gy}" class="chart-grid"/>
        <text x="${pad.l - 8}" y="${gy + 4}" text-anchor="end" class="chart-axis">${money ? U.moneyShort(val) : Math.round(val)}</text>`;
    }
    return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="chart" preserveAspectRatio="none">${grid}${bars}</svg></div>`;
  };

  UI.donut = (segments, { size = 168, thickness = 16, centerLabel = "", centerValue = "" } = {}) => {
    const total = U.sum(segments, (s) => s.value) || 1;
    const r = 50 - thickness / 2;
    const c = 2 * Math.PI * r;
    let acc = 0;
    const rings = segments
      .filter((s) => s.value > 0)
      .map((s) => {
        const len = (s.value / total) * c;
        const el = `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${s.color}" stroke-width="${thickness}"
          stroke-dasharray="${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}" stroke-dashoffset="${-acc}" stroke-linecap="round"
          transform="rotate(-90 50 50)"><title>${U.esc(s.label)}: ${s.value}</title></circle>`;
        acc += len;
        return el;
      })
      .join("");
    return `<div class="donut" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="${thickness}"/>
        ${rings}
      </svg>
      <div class="donut-center"><strong>${U.esc(centerValue || total)}</strong><small>${U.esc(centerLabel)}</small></div>
    </div>`;
  };

  UI.legend = (segments) =>
    `<div class="legend">${segments.map((s) => `<div class="legend-item"><span class="legend-dot" style="background:${s.color}"></span><span>${U.esc(s.label)}</span><b>${s.value}</b></div>`).join("")}</div>`;

  UI.hbars = (items, total) => {
    const max = total || Math.max.apply(null, items.map((i) => i.value).concat([1]));
    return `<div class="hbars">${items
      .map((i) => `<div class="hbar-row"><div class="hbar-label"><span>${U.esc(i.label)}</span><b>${i.value}${i.suffix || ""}</b></div>
        <div class="hbar-track"><span style="width:${(i.value / max) * 100}%;background:${i.color || "var(--brand)"}"></span></div></div>`)
      .join("")}</div>`;
  };

  UI.spark = (values, color = "#4a7dc2") => {
    if (!values.length) return "";
    const max = Math.max.apply(null, values.concat([1]));
    const min = Math.min.apply(null, values);
    const pts = values.map((v, i) => `${(i / (values.length - 1 || 1)) * 100},${28 - ((v - min) / (max - min || 1)) * 24}`).join(" ");
    return `<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };

  /* ---------------- print ---------------- */
  UI.print = (html, title = "Dokumen NusaHR") => {
    const root = document.getElementById("print-root");
    root.innerHTML = `<div class="print-sheet">${html}</div>`;
    document.body.classList.add("printing");
    const prev = document.title;
    document.title = title;
    setTimeout(() => window.print(), 80);
    const cleanup = () => {
      document.body.classList.remove("printing");
      document.title = prev;
      setTimeout(() => { root.innerHTML = ""; }, 300);
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
  };

  UI.printHeader = (title, subtitle, meta = "") => {
    const s = HR.store.db.settings;
    return `<div class="pr-head">
      <div class="pr-brand"><div class="pr-logo">${U.esc(s.logoInitial || "N")}</div>
        <div><h1>${U.esc(s.company)}</h1><p>${U.esc(s.address)}</p><p>${U.esc(s.phone)} · ${U.esc(s.email)}</p></div></div>
      <div class="pr-meta"></div>
    </div>
    <div class="pr-title"><h2>${U.esc(title)}</h2><p>${U.esc(subtitle || "")}</p>${meta || ""}</div>`;
  };
  UI.printSign = (left = "Dibuat oleh", right = "Disetujui oleh", leftName = "", rightName = "") =>
    `<div class="pr-sign"><div><span>${U.esc(left)}</span><div class="pr-line"></div><b>${U.esc(leftName)}</b></div>
     <div><span>${U.esc(right)}</span><div class="pr-line"></div><b>${U.esc(rightName)}</b></div></div>`;
  UI.printFooter = () =>
    `<div class="pr-foot">Dicetak pada ${U.fmtDateFull(U.todayISO())} · ${U.esc(HR.store.db.settings.appName)} v${U.esc(HR.store.db.settings.version || "1.0")} · Dokumen ini dihasilkan otomatis oleh sistem.</div>`;

  /* ---------------- form helpers ---------------- */
  UI.formData = (form) => {
    const out = {};
    Array.from(form.elements).forEach((el) => {
      if (!el.name) return;
      if (el.type === "checkbox") out[el.name] = el.checked;
      else if (el.type === "radio") { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    });
    return out;
  };
  UI.shake = (root, names = []) => {
    names.forEach((n) => {
      const el = root.querySelector(`[name="${n}"]`);
      if (el) { el.classList.add("invalid"); el.addEventListener("input", () => el.classList.remove("invalid"), { once: true }); }
    });
    const first = root.querySelector(".invalid");
    if (first) first.focus();
  };
})();
