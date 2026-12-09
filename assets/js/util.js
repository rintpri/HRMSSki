/* =========================================================
   NusaHR — Utilities
   ========================================================= */
(function () {
  "use strict";
  const HR = (window.HR = window.HR || {});

  const U = {};
  HR.util = U;
  HR.views = HR.views || {};
  HR.viewState = HR.viewState || {};

  /* ---------- DOM ---------- */
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.el = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  U.esc = (v) =>
    String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  /* ---------- misc ---------- */
  let seq = 0;
  U.uid = (prefix = "id") => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  U.clone = (o) => JSON.parse(JSON.stringify(o));
  U.debounce = (fn, ms = 250) => {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  };
  U.sum = (arr, fn = (x) => x) => arr.reduce((a, b) => a + (Number(fn(b)) || 0), 0);
  U.avg = (arr, fn) => (arr.length ? U.sum(arr, fn) / arr.length : 0);
  U.uniq = (arr) => Array.from(new Set(arr));
  U.groupBy = (arr, fn) => arr.reduce((acc, item) => { const k = fn(item); (acc[k] = acc[k] || []).push(item); return acc; }, {});
  U.sortBy = (arr, fn, dir = 1) => arr.slice().sort((a, b) => { const x = fn(a), y = fn(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  U.pad = (n, len = 2) => String(n).padStart(len, "0");
  U.slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  /* ---------- number & currency ---------- */
  const nf = new Intl.NumberFormat("id-ID");
  U.num = (n) => nf.format(Number(n) || 0);
  U.money = (n) => "Rp " + nf.format(Math.round(Number(n) || 0));
  U.moneyShort = (n) => {
    n = Number(n) || 0;
    if (Math.abs(n) >= 1e9) return "Rp " + (n / 1e9).toFixed(n % 1e9 === 0 ? 0 : 1).replace(".", ",") + " M";
    if (Math.abs(n) >= 1e6) return "Rp " + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1).replace(".", ",") + " jt";
    if (Math.abs(n) >= 1e3) return "Rp " + Math.round(n / 1e3) + " rb";
    return "Rp " + n;
  };
  U.parseNum = (v) => {
    if (typeof v === "number") return v;
    if (!v) return 0;
    const clean = String(v).replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".");
    return Number(clean) || 0;
  };
  U.pct = (a, b, digits = 1) => (b ? ((a / b) * 100).toFixed(digits).replace(".", ",") : "0");

  /* ---------- dates ---------- */
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const DAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  U.MONTHS = MONTHS;
  U.MONTHS_SHORT = MONTHS_SHORT;
  U.DAYS = DAYS;
  U.DAYS_SHORT = DAYS_SHORT;

  U.todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`;
  };
  U.nowTime = () => {
    const d = new Date();
    return `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`;
  };
  U.parseISO = (s) => {
    if (!s) return null;
    const p = String(s).slice(0, 10).split("-").map(Number);
    if (p.length < 3 || !p[0]) return null;
    const d = new Date(p[0], p[1] - 1, p[2]);
    return isNaN(d.getTime()) ? null : d;
  };
  U.iso = (d) => (d instanceof Date && !isNaN(d) ? `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}` : "");
  U.fmtDate = (s, opt) => {
    const d = U.parseISO(s);
    if (!d) return "-";
    const short = opt === "short";
    return `${d.getDate()} ${(short ? MONTHS_SHORT : MONTHS)[d.getMonth()]} ${d.getFullYear()}`;
  };
  U.fmtDateFull = (s) => {
    const d = U.parseISO(s);
    return d ? `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "-";
  };
  U.fmtDateShort = (s) => {
    const d = U.parseISO(s);
    return d ? `${U.pad(d.getDate())}/${U.pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}` : "-";
  };
  U.addDays = (s, n) => {
    const d = U.parseISO(s);
    if (!d) return "";
    d.setDate(d.getDate() + n);
    return U.iso(d);
  };
  U.diffDays = (a, b) => {
    const d1 = U.parseISO(a), d2 = U.parseISO(b);
    if (!d1 || !d2) return 0;
    return Math.round((d2 - d1) / 86400000);
  };
  U.isWeekend = (s) => {
    const d = U.parseISO(s);
    return !!d && (d.getDay() === 0 || d.getDay() === 6);
  };
  U.monthKey = (s) => String(s || "").slice(0, 7);
  U.monthLabel = (key, short) => {
    const [y, m] = String(key || "").split("-").map(Number);
    if (!y || !m) return key || "-";
    return `${(short ? MONTHS_SHORT : MONTHS)[m - 1]} ${y}`;
  };
  U.monthRange = (key) => {
    const [y, m] = String(key).split("-").map(Number);
    const last = new Date(y, m, 0).getDate();
    return { start: `${key}-01`, end: `${key}-${U.pad(last)}`, days: last };
  };
  U.rangeDates = (start, end) => {
    const out = [];
    let d = U.parseISO(start), e = U.parseISO(end);
    if (!d || !e) return out;
    while (d <= e && out.length < 400) {
      out.push(U.iso(d));
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
    return out;
  };
  U.workdaysInMonth = (key) => {
    const { start, end } = U.monthRange(key);
    return U.rangeDates(start, end).filter((d) => !U.isWeekend(d)).length;
  };
  U.age = (birth) => {
    const d = U.parseISO(birth);
    if (!d) return "-";
    const now = new Date();
    let a = now.getFullYear() - d.getFullYear();
    if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--;
    return a;
  };
  U.tenure = (joinDate, endDate) => {
    const a = U.parseISO(joinDate);
    const b = endDate ? U.parseISO(endDate) : new Date();
    if (!a || !b) return "-";
    let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) months--;
    months = Math.max(0, months);
    const y = Math.floor(months / 12), m = months % 12;
    if (y <= 0) return `${m} bln`;
    return `${y} thn${m ? " " + m + " bln" : ""}`;
  };
  U.timeToMinutes = (t) => {
    if (!t) return 0;
    const [h, m] = String(t).split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  U.minutesToTime = (m) => `${U.pad(Math.floor(m / 60) % 24)}:${U.pad(m % 60)}`;
  U.timeDiff = (a, b) => U.timeToMinutes(b) - U.timeToMinutes(a);
  U.relTime = (ts) => {
    if (!ts) return "-";
    const diff = Date.now() - new Date(ts).getTime();
    const min = Math.floor(diff / 60000);
    if (min < 1) return "baru saja";
    if (min < 60) return `${min} menit lalu`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h} jam lalu`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d} hari lalu`;
    return U.fmtDate(new Date(ts).toISOString().slice(0, 10));
  };

  /* ---------- text / avatar ---------- */
  U.initials = (name) => {
    const parts = String(name || "-").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  };
  const AV_COLORS = ["#4f46e5", "#0ea5e9", "#059669", "#d97706", "#db2777", "#7c3aed", "#0891b2", "#e11d48", "#65a30d", "#c026d3"];
  U.colorFor = (seed) => {
    let h = 0;
    for (const c of String(seed || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return AV_COLORS[h % AV_COLORS.length];
  };
  U.avatar = (name, size = 40, color) => {
    const bg = color || U.colorFor(name);
    return `<span class="avatar" style="--av-size:${size}px;--av-bg:${bg}">${U.esc(U.initials(name))}</span>`;
  };
  U.truncate = (s, n = 40) => (String(s || "").length > n ? String(s).slice(0, n - 1) + "…" : String(s || ""));

  /* ---------- storage (safe) ---------- */
  const mem = {};
  U.storage = {
    get(key) {
      try {
        const v = window.localStorage.getItem(key);
        return v === null ? mem[key] : v;
      } catch (e) {
        return mem[key];
      }
    },
    set(key, val) {
      mem[key] = val;
      try {
        window.localStorage.setItem(key, val);
      } catch (e) {
        console.warn("Storage penuh / tidak tersedia:", e);
        throw e;
      }
    },
    remove(key) {
      delete mem[key];
      try { window.localStorage.removeItem(key); } catch (e) {}
    },
    bytes() {
      try {
        let total = 0;
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          total += (k.length + (window.localStorage.getItem(k) || "").length) * 2;
        }
        return total;
      } catch (e) { return 0; }
    },
  };

  /* ---------- files ---------- */
  U.download = (filename, blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1200);
  };
  U.downloadText = (filename, text, type = "text/plain;charset=utf-8") =>
    U.download(filename, new Blob([text], { type }));
  U.readFile = (file, mode = "text") =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      if (mode === "dataurl") r.readAsDataURL(file);
      else if (mode === "arraybuffer") r.readAsArrayBuffer(file);
      else r.readAsText(file, "utf-8");
    });
  U.fileSize = (bytes) => {
    if (!bytes) return "-";
    const u = ["B", "KB", "MB", "GB"];
    let i = 0, n = bytes;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${u[i]}`;
  };

  /* ---------- CSV ---------- */
  function csvCell(v) {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  U.toCSV = (rows, delimiter = ",") => "\ufeff" + rows.map((r) => r.map(csvCell).join(delimiter)).join("\r\n");
  U.parseCSV = (text) => {
    text = String(text || "").replace(/^\ufeff/, "");
    const firstLine = text.split(/\r?\n/)[0] || "";
    let delim = ",";
    const counts = { ",": (firstLine.match(/,/g) || []).length, ";": (firstLine.match(/;/g) || []).length, "\t": (firstLine.match(/\t/g) || []).length };
    if (counts[";"] > counts[","] && counts[";"] >= counts["\t"]) delim = ";";
    if (counts["\t"] > counts[","] && counts["\t"] > counts[";"]) delim = "\t";

    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === delim) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c === "\r") { /* skip */ }
      else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ""));
  };

  /* ---------- XLSX writer (no dependency) ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    let crc = 0 ^ -1;
    for (let i = 0; i < u8.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ u8[i]) & 0xff];
    return (crc ^ -1) >>> 0;
  }
  const enc = new TextEncoder();
  function zipStore(files) {
    const chunks = [], central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xffff;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

    files.forEach((f) => {
      const name = enc.encode(f.name);
      const data = f.content;
      const crc = crc32(data);
      const lh = new Uint8Array(30 + name.length);
      const dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dosTime, true);
      dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true);
      dv.setUint16(28, 0, true);
      lh.set(name, 30);
      chunks.push(lh, data);

      const cd = new Uint8Array(46 + name.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      offset += lh.length + data.length;
    });

    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return new Blob([...chunks, ...central, eocd], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  const COL = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const xmlEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function sheetXml(rows, widths) {
    let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    if (widths && widths.length) {
      xml += "<cols>" + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("") + "</cols>";
    }
    xml += "<sheetData>";
    rows.forEach((row, r) => {
      if (!row || !row.length) return;
      xml += `<row r="${r + 1}">`;
      row.forEach((v, c) => {
        if (v === null || v === undefined || v === "") return;
        const ref = COL(c + 1) + (r + 1);
        const style = r === 0 ? ' s="1"' : "";
        if (typeof v === "number" && isFinite(v)) {
          xml += `<c r="${ref}"${style}><v>${v}</v></c>`;
        } else if (typeof v === "boolean") {
          xml += `<c r="${ref}"${style} t="b"><v>${v ? 1 : 0}</v></c>`;
        } else {
          xml += `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
        }
      });
      xml += "</row>";
    });
    return xml + "</sheetData></worksheet>";
  }
  U.buildXlsx = (sheets) => {
    // sheets: [{name, rows: [[...]], widths: [...]}]
    const safeName = (n, i) => String(n || "Sheet" + (i + 1)).replace(/[\\\/\?\*\[\]:]/g, " ").slice(0, 31) || "Sheet" + (i + 1);
    const files = [];
    const ct = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'];
    sheets.forEach((s, i) => ct.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`));
    ct.push("</Types>");
    files.push({ name: "[Content_Types].xml", content: enc.encode(ct.join("")) });

    files.push({ name: "_rels/.rels", content: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });

    const wbSheets = sheets.map((s, i) => `<sheet name="${xmlEsc(safeName(s.name, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("");
    files.push({
      name: "xl/workbook.xml",
      content: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + wbSheets + "</sheets></workbook>"),
    });

    const rels = sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("");
    files.push({
      name: "xl/_rels/workbook.xml.rels",
      content: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    });

    files.push({
      name: "xl/styles.xml",
      content: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>'),
    });

    sheets.forEach((s, i) => {
      files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, content: enc.encode(sheetXml(s.rows || [], s.widths)) });
    });

    return zipStore(files);
  };
  U.downloadXlsx = (filename, sheets) => {
    const blob = U.buildXlsx(sheets);
    U.download(filename.endsWith(".xlsx") ? filename : filename + ".xlsx", blob);
  };
  U.xlsxBase64 = (sheets) =>
    new Promise((resolve) => {
      const blob = U.buildXlsx(sheets);
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1]);
      r.readAsDataURL(blob);
    });

  /* ---------- XLSX reader (Excel .xlsx import) ---------- */
  const decoder = new TextDecoder("utf-8");
  const xmlDoc = (text) => {
    const d = new DOMParser().parseFromString(text, "application/xml");
    if (d.getElementsByTagName("parsererror").length) throw new Error("Struktur XML di dalam file XLSX tidak valid.");
    return d;
  };
  const xmlText = (el) =>
    Array.from(el.children || [])
      .filter((c) => c.localName !== "rPh")
      .map((c) => (c.localName === "t" ? c.textContent : xmlText(c)))
      .join("");
  const colIndex = (ref) => {
    let n = 0;
    String(ref).replace(/[^A-Za-z]/g, "").toUpperCase().split("").forEach((ch) => { n = n * 26 + (ch.charCodeAt(0) - 64); });
    return Math.max(0, n - 1);
  };
  const excelSerialToISO = (n) => {
    const d = new Date(Math.round((Number(n) - 25569) * 86400000));
    return isNaN(d.getTime()) ? String(n) : d.toISOString().slice(0, 10);
  };
  U.excelSerialToISO = excelSerialToISO;

  async function unzipXlsx(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("File bukan arsip XLSX yang valid.");
    const count = view.getUint16(eocd + 10, true);
    let ptr = view.getUint32(eocd + 16, true);
    const entries = {};
    for (let i = 0; i < count; i++) {
      if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOff = view.getUint32(ptr + 42, true);
      const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      entries[name] = { method, compSize, localOff };
      ptr += 46 + nameLen + extraLen + commentLen;
    }
    const cache = {};
    async function read(name) {
      if (cache[name]) return cache[name];
      const e = entries[name];
      if (!e) return null;
      if (view.getUint32(e.localOff, true) !== 0x04034b50) throw new Error("Struktur ZIP di dalam XLSX rusak.");
      const nameLen = view.getUint16(e.localOff + 26, true);
      const extraLen = view.getUint16(e.localOff + 28, true);
      const start = e.localOff + 30 + nameLen + extraLen;
      const raw = bytes.subarray(start, start + e.compSize);
      let out;
      if (e.method === 0) out = raw;
      else if (e.method === 8) {
        if (typeof DecompressionStream === "undefined") {
          throw new Error("Browser ini belum mendukung impor .xlsx. Simpan file sebagai CSV atau gunakan browser terbaru.");
        }
        const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        out = new Uint8Array(await new Response(stream).arrayBuffer());
      } else throw new Error("Metode kompresi file XLSX tidak didukung.");
      cache[name] = out;
      return out;
    }
    return read;
  }

  U.readXlsx = async (file) => {
    const read = await unzipXlsx(await U.readFile(file, "arraybuffer"));

    const shared = [];
    const ssBuf = await read("xl/sharedStrings.xml");
    if (ssBuf) {
      Array.from(xmlDoc(decoder.decode(ssBuf)).getElementsByTagName("si")).forEach((si) => shared.push(xmlText(si)));
    }

    const dateStyle = await (async () => {
      const styleBuf = await read("xl/styles.xml");
      if (!styleBuf) return () => false;
      const doc = xmlDoc(decoder.decode(styleBuf));
      const custom = {};
      Array.from(doc.getElementsByTagName("numFmt")).forEach((n) => { custom[n.getAttribute("numFmtId")] = n.getAttribute("formatCode") || ""; });
      const xfs = doc.getElementsByTagName("cellXfs")[0];
      const list = xfs ? Array.from(xfs.getElementsByTagName("xf")).map((x) => Number(x.getAttribute("numFmtId") || 0)) : [];
      const dateIds = [14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58];
      return (idx) => {
        const id = list[idx];
        if (id === undefined) return false;
        if (dateIds.indexOf(id) > -1) return true;
        const code = custom[id];
        if (!code) return false;
        const clean = String(code).replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "");
        return /[yd]/i.test(clean) || (/h/i.test(clean) && /:/.test(clean));
      };
    })();

    let sheetPath = "xl/worksheets/sheet1.xml";
    const wbBuf = await read("xl/workbook.xml");
    if (wbBuf) {
      const wb = xmlDoc(decoder.decode(wbBuf));
      const sh = Array.from(wb.getElementsByTagName("sheet"))[0];
      const rid = sh && (sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
      const relBuf = await read("xl/_rels/workbook.xml.rels");
      if (rid && relBuf) {
        const rel = Array.from(xmlDoc(decoder.decode(relBuf)).getElementsByTagName("Relationship")).find((x) => x.getAttribute("Id") === rid);
        const target = rel && rel.getAttribute("Target");
        if (target) sheetPath = target.charAt(0) === "/" ? target.slice(1) : "xl/" + target;
      }
    }
    let sheetBuf = await read(sheetPath);
    if (!sheetBuf) sheetBuf = await read("xl/worksheets/sheet1.xml");
    if (!sheetBuf) throw new Error("Worksheet pertama tidak ditemukan di dalam file Excel.");

    const rows = [];
    Array.from(xmlDoc(decoder.decode(sheetBuf)).getElementsByTagName("row")).forEach((rowEl) => {
      const rNum = Number(rowEl.getAttribute("r")) || rows.length + 1;
      while (rows.length < rNum - 1) rows.push([]);
      const arr = [];
      Array.from(rowEl.getElementsByTagName("c")).forEach((c) => {
        const col = colIndex(c.getAttribute("r") || "");
        const type = c.getAttribute("t") || "n";
        const style = Number(c.getAttribute("s") || -1);
        const v = c.getElementsByTagName("v")[0];
        let val = "";
        if (type === "s") val = shared[Number(v ? v.textContent : -1)] || "";
        else if (type === "inlineStr") {
          const is = c.getElementsByTagName("is")[0];
          val = is ? xmlText(is) : "";
        } else if (type === "b") val = !!v && v.textContent === "1";
        else if (type === "str" || type === "e" || type === "d") val = v ? v.textContent : "";
        else if (v && v.textContent !== "") {
          const num = Number(v.textContent);
          val = isNaN(num) ? v.textContent : dateStyle(style) && num > 0 ? excelSerialToISO(num) : num;
        }
        arr[col] = val;
      });
      for (let i = 0; i < arr.length; i++) if (arr[i] === undefined) arr[i] = "";
      rows[rNum - 1] = arr;
    });
    return rows.filter((r) => r.some((x) => String(x).trim() !== ""));
  };

  /* ---------- small formatting helpers ---------- */
  U.statusTone = (status) => {
    const map = {
      "Tetap": "success", "Kontrak": "warn", "Magang": "info", "Resign": "muted", "PHK": "danger",
      "Hadir": "success", "Terlambat": "warn", "Izin": "info", "Sakit": "violet", "Cuti": "brand", "Alpha": "danger",
      "Disetujui": "success", "Menunggu": "warn", "Ditolak": "danger", "Draft": "muted", "Dibayar": "success",
      "Selesai": "success", "Berlangsung": "info", "Akan Datang": "warn", "Aktif": "success", "Nonaktif": "muted",
      "Lulus": "success", "Gagal": "danger", "Terdaftar": "info",
    };
    return map[status] || "muted";
  };
  U.greeting = () => {
    const h = new Date().getHours();
    if (h < 11) return "Selamat pagi";
    if (h < 15) return "Selamat siang";
    if (h < 18) return "Selamat sore";
    return "Selamat malam";
  };
  U.periodOptions = (n = 12) => {
    const out = [];
    const d = new Date();
    for (let i = 0; i < n; i++) {
      const key = `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}`;
      out.push(key);
      d.setMonth(d.getMonth() - 1);
    }
    return out;
  };
})();
