/* =========================================================
   NusaHR — Store (localStorage persistence + domain logic)
   ========================================================= */
(function () {
  "use strict";
  const HR = (window.HR = window.HR || {});
  const U = HR.util;

  const DB_KEY = "nusahr.db.v3";
  const LEGACY_DB_KEYS = ["nusahr.db.v2"];
  const SESSION_KEY = "nusahr.session.v1";

  /* ---------------- payroll calculator ---------------- */
  HR.calcPayroll = function (emp, period, attendance) {
    const recs = (attendance || (HR.store && HR.store.db ? HR.store.db.attendance : [])).filter(
      (a) => a.employeeId === emp.id && String(a.date).slice(0, 7) === period
    );
    const alphaDays = recs.filter((r) => r.status === "Alpha").length;
    const lateDays = recs.filter((r) => r.status === "Terlambat").length;
    const overtimeHours = U.sum(recs, (r) => r.overtimeHours);
    const basic = Number(emp.basicSalary) || 0;
    const allowPos = Number(emp.allowancePosition) || 0;
    const allowTransport = Number(emp.allowanceTransport) || 0;
    const allowMeal = Number(emp.allowanceMeal) || 0;
    const hourly = basic / 173;
    const overtimePay = Math.round(hourly * 1.5 * overtimeHours);
    const bonus = 0;
    const gross = basic + allowPos + allowTransport + allowMeal + overtimePay + bonus;
    const daily = basic / 22;
    const absentDeduction = Math.round(daily * alphaDays);
    const bpjsKes = Math.round(basic * 0.01);
    const bpjsTk = Math.round(basic * 0.02);
    const taxable = Math.max(0, gross - 4500000);
    const pph21 = Math.round(taxable * 0.05);
    const loan = 0;
    const totalDeduction = absentDeduction + bpjsKes + bpjsTk + pph21 + loan;
    const net = gross - totalDeduction;
    return {
      basic, allowPos, allowTransport, allowMeal, overtimeHours, overtimePay, bonus,
      gross, absentDeduction, alphaDays, lateDays, bpjsKes, bpjsTk, pph21, loan,
      totalDeduction, net,
    };
  };

  HR.payrollTotals = (run) => ({
    employees: run.items.length,
    gross: U.sum(run.items, (i) => i.gross),
    deductions: U.sum(run.items, (i) => i.totalDeduction),
    net: U.sum(run.items, (i) => i.net),
    tax: U.sum(run.items, (i) => i.pph21),
    overtime: U.sum(run.items, (i) => i.overtimePay),
  });

  /* ---------------- store ---------------- */
  const store = (HR.store = {
    db: null,
    session: null,
    lastSaved: null,

    init() {
      LEGACY_DB_KEYS.forEach((k) => U.storage.remove(k));
      let db = null;
      const raw = U.storage.get(DB_KEY);
      if (raw) {
        try { db = JSON.parse(raw); } catch (e) { db = null; }
      }
      if (!db || !db.employees || !db.settings) {
        db = HR.buildSeed();
      }
      ["departments", "positions", "employees", "users", "attendance", "leaves", "documents", "trainings", "participants", "payrolls", "logs"].forEach((k) => {
        if (!Array.isArray(db[k])) db[k] = [];
      });
      if (!db.perms) db.perms = { admin: [], manager: [], employee: [] };
      if (!db.meta) db.meta = { version: 1 };
      this.db = db;
      HR.db = db;
      this.save();
      // Pastikan setiap karyawan punya akun (username=NIP, password default=NIP)
      this.syncEmployeeUsers();
      try {
        const s = JSON.parse(U.storage.get(SESSION_KEY) || "null");
        if (s && s.userId && this.db.users.some((u) => u.id === s.userId)) this.session = s;
      } catch (e) { this.session = null; }
      return this;
    },

    save() {
      try {
        this.db.meta.updatedAt = new Date().toISOString();
        U.storage.set(DB_KEY, JSON.stringify(this.db));
        this.lastSaved = new Date();
        return true;
      } catch (e) {
        if (HR.ui && HR.ui.toast) HR.ui.toast("Penyimpanan penuh. Hapus beberapa file dokumen atau ekspor backup lalu reset data.", "danger", 7000);
        return false;
      }
    },

    /* ----- session & auth ----- */
    login(username, password) {
      const id = String(username || "").trim().toLowerCase();
      const pass = String(password || "");
      const u = this.db.users.find((x) => String(x.username).toLowerCase() === id);
      if (!u) return { ok: false, error: "Username tidak ditemukan." };
      if (u.status !== "Aktif") return { ok: false, error: "Akun ini tidak aktif. Hubungi administrator." };
      if (u.password !== pass) return { ok: false, error: "Password salah. Silakan coba lagi." };
      u.lastLogin = new Date().toISOString();
      this.session = { userId: u.id, at: new Date().toISOString() };
      U.storage.set(SESSION_KEY, JSON.stringify(this.session));
      this.log("Login", `${u.username} masuk ke aplikasi.`);
      this.save();
      return { ok: true, user: u };
    },

    changePassword(userId, currentPassword, nextPassword) {
      const u = this.db.users.find((x) => x.id === userId);
      if (!u) return { ok: false, error: "Akun tidak ditemukan." };
      if (String(u.password) !== String(currentPassword || "")) return { ok: false, error: "Password saat ini tidak sesuai." };
      const next = String(nextPassword || "");
      if (next.length < 6) return { ok: false, error: "Password baru minimal 6 karakter." };
      if (next === String(currentPassword || "")) return { ok: false, error: "Password baru harus berbeda dari password saat ini." };
      u.password = next;
      this.save();
      this.log("Akun", `Mengubah password akun ${u.username}.`);
      return { ok: true };
    },

    syncEmployeeUsers() {
      const result = { added: 0, skipped: 0 };
      this.db.employees.forEach((emp) => {
        const nip = String(emp.nip || "").trim();
        if (!nip) { result.skipped++; return; }
        const exists = this.db.users.some((u) => String(u.employeeId) === emp.id || String(u.username).toLowerCase() === nip.toLowerCase());
        if (exists) return;
        this.db.users.push({
          id: U.uid("u"),
          username: nip,
          password: nip, // default password = NIP
          role: "employee",
          employeeId: emp.id,
          status: "Aktif",
          lastLogin: null,
          createdAt: new Date().toISOString(),
        });
        result.added++;
      });
      if (result.added) {
        this.save();
        this.log("Pengguna", `Sinkronisasi akun karyawan: ${result.added} akun baru (username/password default = NIP).`);
      }
      return result;
    },

    importAttendance(input, mode) {
      const result = { added: 0, updated: 0, errors: [] };
      const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const normalizeStatus = (raw) => {
        const s = String(raw || "").trim().toLowerCase();
        if (!s) return "";
        if (/^(h|hadir|present|masuk)$/.test(s)) return "Hadir";
        if (/terlambat|telat|late/.test(s) || /\bt\b/.test(s)) return "Terlambat";
        if (/sakit|sick|\bs\b/.test(s)) return "Sakit";
        if (/izin|permission|permit|\bi\b/.test(s)) return "Izin";
        if (/cuti|leave|\bc\b/.test(s)) return "Cuti";
        if (/alpha|alpa|absen|tanpa.?keterangan|mangkir|\ba\b/.test(s)) return "Alpha";
        if (/^(w|wfh)$/.test(s)) return "Hadir"; // WFH dihitung hadir
        if (/^(d|dinas)$/.test(s)) return "Hadir"; // dinas dihitung hadir
        if (/^(l|lembur)$/.test(s)) return "Hadir";
        return "";
      };
      const dateVal = (raw) => {
        if (raw === "" || raw === null || raw === undefined) return "";
        const s = String(raw).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        if (/^\d{4,5}(\.\d+)?$/.test(s) && Number(s) > 20000) return U.excelSerialToISO(Number(s));
        const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (dmy) return `${dmy[3]}-${U.pad(dmy[2])}-${U.pad(dmy[1])}`;
        const p = U.parseISO(s);
        return p ? U.iso(p) : "";
      };

      const isRaw = Array.isArray(input) && Array.isArray(input[0]);

      // -------- matrix format (seperti absen.xlsx) --------
      const tryMatrix = (rawRows) => {
        const rows = rawRows.map((r) => Array.isArray(r) ? r : []);
        const findIdx = (pred) => rows.findIndex((r) => r.some((c) => pred(norm(c))));
        const headerRowIdx = findIdx((n) => n === "nik" || n === "nip" || n === "nomorinduk");
        if (headerRowIdx < 0) return null;
        const header = rows[headerRowIdx].map((c) => String(c == null ? "" : c).trim());
        const nikCol = header.findIndex((h) => ["nik", "nip", "nomorinduk"].includes(norm(h)));
        const nameCol = header.findIndex((h) => ["namakaryawan", "nama", "name"].includes(norm(h)));
        if (nikCol < 0) return null;
        // day columns: header is numeric 1..31
        const dayCols = [];
        header.forEach((h, i) => { if (/^\d{1,2}$/.test(h) && Number(h) >= 1 && Number(h) <= 31) dayCols.push({ i, day: Number(h) }); });
        if (!dayCols.length) return null;

        // parse period from top rows
        const periodText = rows.slice(0, Math.min(headerRowIdx, 8)).map((r) => r.join(" ")).join(" ");
        const monthNames = { january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12, januari:1,februari:2,maret:3,mei:5,juni:6,juli:7,agustus:8,oktober:10,november:11,desember:12, jan:1,feb:2,mar:3,apr:4,jun:6,jul:7,aug:8,agu:8,sep:9,oct:10,okt:10,nov:11,dec:12,des:12 };
        let startDate = null, endDate = null;
        const pm = periodText.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s*(?:s\/d|sd|-|sampai)\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i);
        if (pm) {
          const m1 = monthNames[pm[2].toLowerCase()], m2 = monthNames[pm[5].toLowerCase()];
          if (m1 && m2) { startDate = `${pm[3]}-${U.pad(m1)}-${U.pad(pm[1])}`; endDate = `${pm[6]}-${U.pad(m2)}-${U.pad(pm[4])}`; }
        }
        // fallback: infer from a "Tanggal Cetak" or use current month
        if (!startDate) {
          const now = new Date();
          const y = now.getFullYear(), m = now.getMonth() + 1;
          startDate = `${y}-${U.pad(m)}-01`;
          endDate = `${y}-${U.pad(m)}-${U.pad(new Date(y, m, 0).getDate())}`;
        }

        const dateForDay = (dayNum) => {
          // pick date in [startDate,endDate] whose day matches
          let d = U.parseISO(startDate);
          const end = U.parseISO(endDate);
          while (d <= end) {
            if (d.getDate() === dayNum) return U.iso(d);
            d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
          }
          // fallback: use month of startDate
          const s = U.parseISO(startDate);
          return `${s.getFullYear()}-${U.pad(s.getMonth() + 1)}-${U.pad(dayNum)}`;
        };

        const upsert = (emp, date, rawVal, rowLabel) => {
          const raw = String(rawVal == null ? "" : rawVal).trim();
          if (!raw || raw === "-" || raw === "–" || raw === "▒") return; // kosong/libur
          // detect overtime marker like "H (L)" or "H(L)"
          const hasOT = /\(\s*l\s*\)|\blembur\b/i.test(raw);
          const clean = raw.replace(/\(\s*l\s*\)/ig, "").trim();
          let status = normalizeStatus(clean);
          let note = "";
          if (!status) {
            // try first letter
            status = normalizeStatus(clean.charAt(0));
          }
          if (!status) { result.errors.push(`Baris ${rowLabel}: status "${raw}" tidak dikenali (${emp.nip} ${date}).`); return; }
          if (/^w(fh)?$/i.test(clean)) note = "WFH";
          if (/^d(inas)?$/i.test(clean)) note = "Dinas";
          if (hasOT) note = note ? note + ", Lembur" : "Lembur";
          const existing = this.db.attendance.find((a) => a.employeeId === emp.id && a.date === date);
          const data = {
            employeeId: emp.id, date, status,
            clockIn: existing ? existing.clockIn : "",
            clockOut: existing ? existing.clockOut : "",
            overtimeHours: hasOT ? (existing && existing.overtimeHours ? existing.overtimeHours : 1) : (existing ? existing.overtimeHours : 0),
            note: note || (existing ? existing.note : ""),
            location: existing ? existing.location : "Impor Excel",
            approvalStatus: existing ? existing.approvalStatus : "Manual",
            approvedBy: existing ? existing.approvedBy : null,
          };
          if (existing) {
            if (mode === "update") { Object.assign(existing, data); result.updated++; }
            else result.errors.push(`Baris ${rowLabel}: absensi ${emp.nip} ${date} sudah ada.`);
          } else {
            this.db.attendance.push(Object.assign({ id: U.uid("att") }, data));
            result.added++;
          }
        };

        for (let r = headerRowIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          const nip = String(row[nikCol] == null ? "" : row[nikCol]).trim();
          const name = nameCol >= 0 ? String(row[nameCol] == null ? "" : row[nameCol]).trim() : "";
          if (!nip && !name) continue;
          // skip group/summary rows
          if (!nip && name) continue;
          const emp = this.db.employees.find((e) => String(e.nip).toLowerCase() === nip.toLowerCase())
            || (name && this.db.employees.find((e) => norm(e.name) === norm(name)));
          if (!emp) {
            const joined = row.join(" ").toLowerCase();
            if (/total|grand|rekap|summary|keterangan|divisi|bank\s/.test(joined)) continue;
            // hanya laporkan jika baris ini memang berisi kode absensi di kolom tanggal
            const hasCode = dayCols.some(({ i }) => {
              const v = String(row[i] == null ? "" : row[i]).trim().toUpperCase();
              return /^(H|A|I|S|C|W|D|T|H\s*\(\s*L\s*\)|WFH|DINAS|ALPA|IZIN|SAKIT|CUTI|HADIR)$/.test(v);
            });
            if (nip && hasCode) result.errors.push(`Baris ${r + 1}: karyawan NIK/NIP "${nip}" tidak ditemukan.`);
            continue;
          }
          dayCols.forEach(({ i, day }) => {
            if (i >= row.length) return;
            const date = dateForDay(day);
            if (!date) return;
            upsert(emp, date, row[i], r + 1);
          });
        }
        return result;
      };

      // -------- flat format (array of objects) --------
      const flat = (objRows) => {
        objRows.forEach((row, idx) => {
          const get = (keys) => {
            for (const k of keys) {
              const found = Object.keys(row).find((h) => norm(h) === k);
              if (found !== undefined && String(row[found]).trim() !== "") return String(row[found]).trim();
            }
            return "";
          };
          const nip = get(["nip", "nik", "nomorinduk", "employeeid"]);
          const name = get(["nama", "namakaryawan", "name"]);
          const emp = (nip && this.db.employees.find((e) => String(e.nip).toLowerCase() === nip.toLowerCase()))
            || (name && this.db.employees.find((e) => norm(e.name) === norm(name)))
            || null;
          if (!emp) { result.errors.push(`Baris ${idx + 2}: karyawan "${nip || name || "-"}" tidak ditemukan.`); return; }
          const date = dateVal(get(["tanggal", "date", "tgl"]));
          if (!date) { result.errors.push(`Baris ${idx + 2}: tanggal tidak valid.`); return; }
          const status = normalizeStatus(get(["status", "keterangan", "attendance"])) || "Hadir";
          const clockIn = get(["jammasuk", "clockin", "masuk", "in"]);
          const clockOut = get(["jamkeluar", "clockout", "keluar", "out", "pulang"]);
          const overtime = U.parseNum(get(["lemburjam", "overtime", "lembur", "jamlembur"]));
          const note = get(["catatan", "note", "keteranganlain"]);
          const existing = this.db.attendance.find((a) => a.employeeId === emp.id && a.date === date);
          const data = {
            employeeId: emp.id,
            date,
            clockIn: clockIn || (existing ? existing.clockIn : ""),
            clockOut: clockOut || (existing ? existing.clockOut : ""),
            status,
            note: note || (existing ? existing.note : ""),
            overtimeHours: overtime || (existing ? existing.overtimeHours : 0),
            location: existing ? existing.location : "Impor Excel",
            approvalStatus: existing ? existing.approvalStatus : "Manual",
            approvedBy: existing ? existing.approvedBy : null,
          };
          if (existing) {
            if (mode === "update") { Object.assign(existing, data); result.updated++; }
            else result.errors.push(`Baris ${idx + 2}: absensi ${emp.nip} ${date} sudah ada.`);
          } else {
            this.db.attendance.push(Object.assign({ id: U.uid("att") }, data));
            result.added++;
          }
        });
        return result;
      };

      if (isRaw) {
        // detect if matrix
        const matrixRes = tryMatrix(input);
        if (matrixRes) {
          if (result.added || result.updated) { this.save(); this.log("Absensi", `Import Excel absensi (matriks): ${result.added} ditambahkan, ${result.updated} diperbarui.`); }
          return result;
        }
        // raw but not matrix -> convert to objects using first row as header
        const rawRows = input;
        if (!rawRows.length) return result;
        const headers = (rawRows[0] || []).map((h) => String(h == null ? "" : h).trim());
        const objects = rawRows.slice(1).map((r) => { const o = {}; headers.forEach((h, i) => { if (h) o[h] = r[i] == null ? "" : r[i]; }); return o; });
        flat(objects);
      } else {
        flat(input || []);
      }

      if (result.added || result.updated) {
        this.save();
        this.log("Absensi", `Import Excel absensi: ${result.added} ditambahkan, ${result.updated} diperbarui.`);
      }
      return result;
    },
    logout() {
      const u = this.currentUser();
      if (u) this.log("Logout", `${u.username} keluar dari aplikasi.`);
      this.session = null;
      U.storage.remove(SESSION_KEY);
      this.save();
    },
    currentUser() {
      if (!this.session) return null;
      return this.db.users.find((u) => u.id === this.session.userId) || null;
    },
    currentEmployee() {
      const u = this.currentUser();
      return u ? this.employee(u.employeeId) : null;
    },
    role() {
      const u = this.currentUser();
      return u ? u.role : null;
    },
    isAdmin() { return this.role() === "admin"; },
    isManager() { return this.role() === "manager"; },
    isEmployee() { return this.role() === "employee"; },
    can(perm) {
      const r = this.role();
      if (!r) return false;
      if (r === "admin") return true;
      const list = (this.db.perms && this.db.perms[r]) || [];
      return list.indexOf(perm) > -1;
    },
    roleLabel(r) {
      return { admin: "Administrator", manager: "Atasan / Manager", employee: "Karyawan" }[r || this.role()] || "-";
    },

    /* ----- lookups ----- */
    employee(id) { return this.db.employees.find((e) => e.id === id) || null; },
    employeeName(id) { const e = this.employee(id); return e ? e.name : "-"; },
    dept(id) { return this.db.departments.find((d) => d.id === id) || null; },
    deptName(id) { const d = this.dept(id); return d ? d.name : "-"; },
    pos(id) { return this.db.positions.find((p) => p.id === id) || null; },
    posName(id) { const p = this.pos(id); return p ? p.name : "-"; },
    user(id) { return this.db.users.find((u) => u.id === id) || null; },
    userName(id) { const u = this.user(id); return u ? u.username : "-"; },
    activeEmployees() { return this.db.employees.filter((e) => e.status !== "Resign" && e.status !== "PHK"); },
    allEmployees() { return this.db.employees.slice(); },
    employeesOf(deptId) { return this.db.employees.filter((e) => e.departmentId === deptId); },
    teamOf(managerEmpId) { return this.db.employees.filter((e) => e.managerId === managerEmpId); },

    /* ----- generic crud ----- */
    uid(prefix) { return U.uid(prefix); },
    remove(col, id) {
      const arr = this.db[col];
      if (!Array.isArray(arr)) return false;
      const i = arr.findIndex((x) => x.id === id);
      if (i > -1) { arr.splice(i, 1); this.save(); return true; }
      return false;
    },
    upsert(col, item) {
      const arr = this.db[col];
      const i = arr.findIndex((x) => x.id === item.id);
      if (i > -1) arr[i] = Object.assign({}, arr[i], item);
      else arr.push(item);
      this.save();
      return item;
    },
    log(action, detail) {
      const u = this.currentUser();
      this.db.logs.unshift({ id: U.uid("log"), at: new Date().toISOString(), userId: u ? u.id : "system", action, detail });
      if (this.db.logs.length > 250) this.db.logs.length = 250;
    },

    /* ----- attendance ----- */
    attendanceOf(empId, monthKey) {
      return this.db.attendance.filter((a) => a.employeeId === empId && (!monthKey || String(a.date).slice(0, 7) === monthKey));
    },
    attendanceOn(date, deptId) {
      return this.db.attendance.filter((a) => a.date === date && (!deptId || (this.employee(a.employeeId) || {}).departmentId === deptId));
    },
    attendanceSummary(empId, monthKey) {
      const recs = this.attendanceOf(empId, monthKey);
      const out = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Cuti: 0, Alpha: 0, total: recs.length, overtime: 0, lateCount: 0 };
      recs.forEach((r) => { out[r.status] = (out[r.status] || 0) + 1; out.overtime += Number(r.overtimeHours) || 0; });
      out.rate = out.total ? Math.round(((out.Hadir + out.Terlambat) / out.total) * 100) : 0;
      return out;
    },
    ensureToday() {
      const date = U.todayISO();
      if (U.isWeekend(date)) return 0;
      let created = 0;
      this.activeEmployees().forEach((e) => {
        if (e.joinDate > date) return;
        if (!this.db.attendance.some((a) => a.employeeId === e.id && a.date === date)) {
          this.db.attendance.push({
            id: U.uid("att"), employeeId: e.id, date, clockIn: "", clockOut: "", status: "Alpha",
            location: "-", note: "Belum melakukan absensi", overtimeHours: 0, approvalStatus: "Auto", approvedBy: null,
          });
          created++;
        }
      });
      if (created) this.save();
      return created;
    },
    leaveBalance(empId) {
      const year = new Date().getFullYear();
      const quota = Number(this.db.settings.annualLeave) || 12;
      const used = this.db.leaves
        .filter((l) => l.employeeId === empId && l.status === "Disetujui" && l.type === "Cuti Tahunan" && String(l.startDate).slice(0, 4) === String(year))
        .reduce((a, b) => a + (Number(b.days) || 0), 0);
      return { quota, used, remaining: Math.max(0, quota - used) };
    },
    todayRecord(empId) {
      return this.db.attendance.find((a) => a.employeeId === empId && a.date === U.todayISO()) || null;
    },
    clockIn(empId) {
      const date = U.todayISO();
      let rec = this.todayRecord(empId);
      if (rec && rec.clockIn) return { ok: false, error: "Anda sudah melakukan absen masuk hari ini." };
      const now = U.nowTime();
      const s = this.db.settings;
      const limit = U.timeToMinutes(s.workStart) + (Number(s.lateTolerance) || 0);
      const late = U.timeToMinutes(now) > limit;
      if (!rec) {
        rec = { id: U.uid("att"), employeeId: empId, date, clockIn: now, clockOut: "", status: late ? "Terlambat" : "Hadir", location: "Kantor Pusat — Jakarta", note: "", overtimeHours: 0, approvalStatus: "Auto", approvedBy: null };
        this.db.attendance.push(rec);
      } else {
        rec.clockIn = now;
        rec.status = late ? "Terlambat" : "Hadir";
        rec.note = "";
      }
      this.save();
      this.log("Absensi", `Absen masuk pukul ${now} (${rec.status}).`);
      return { ok: true, record: rec, late };
    },
    clockOut(empId) {
      const rec = this.todayRecord(empId);
      if (!rec || !rec.clockIn) return { ok: false, error: "Anda belum melakukan absen masuk." };
      if (rec.clockOut) return { ok: false, error: "Anda sudah melakukan absen keluar." };
      const now = U.nowTime();
      rec.clockOut = now;
      const minutes = U.timeToMinutes(now) - U.timeToMinutes(this.db.settings.workEnd);
      rec.overtimeHours = minutes > 30 ? Math.round((minutes / 60) * 10) / 10 : 0;
      this.save();
      this.log("Absensi", `Absen keluar pukul ${now}.`);
      return { ok: true, record: rec };
    },

    /* ----- payroll ----- */
    payroll(period) { return this.db.payrolls.find((p) => p.period === period) || null; },
    generatePayroll(period) {
      const employees = this.activeEmployees().filter((e) => U.monthKey(e.joinDate) <= period);
      const items = employees.map((e) => Object.assign({ employeeId: e.id }, HR.calcPayroll(e, period)));
      const existing = this.payroll(period);
      if (existing) {
        if (existing.status !== "Draft") return { ok: false, error: "Payroll periode ini sudah disetujui/dibayar dan tidak dapat digenerate ulang." };
        existing.items = items;
        existing.createdAt = new Date().toISOString();
        existing.createdBy = (this.currentUser() || {}).id;
      } else {
        this.db.payrolls.push({
          id: U.uid("pay"), period, status: "Draft", items,
          createdAt: new Date().toISOString(), createdBy: (this.currentUser() || {}).id,
          approvedBy: null, approvedAt: null, paidAt: null, note: "",
        });
      }
      this.db.payrolls.sort((a, b) => b.period.localeCompare(a.period));
      this.save();
      this.log("Payroll", `Generate payroll periode ${U.monthLabel(period)} (${items.length} karyawan).`);
      return { ok: true };
    },
    setPayrollStatus(period, status) {
      const run = this.payroll(period);
      if (!run) return { ok: false, error: "Payroll tidak ditemukan." };
      run.status = status;
      const u = this.currentUser();
      if (status === "Disetujui") { run.approvedBy = u ? u.id : null; run.approvedAt = new Date().toISOString(); }
      if (status === "Dibayar") { run.paidAt = new Date().toISOString(); if (!run.approvedBy) { run.approvedBy = u ? u.id : null; run.approvedAt = new Date().toISOString(); } }
      this.save();
      this.log("Payroll", `Status payroll ${U.monthLabel(period)} diubah menjadi ${status}.`);
      return { ok: true };
    },

    /* ----- stats & notifications ----- */
    notifications() {
      const out = [];
      const today = U.todayISO();
      const pending = this.db.leaves.filter((l) => l.status === "Menunggu");
      if (pending.length) out.push({ icon: "clock", tone: "warn", title: `${pending.length} pengajuan cuti menunggu`, text: "Perlu persetujuan atasan.", route: "#/attendance?tab=leaves" });

      const expiringContracts = this.activeEmployees().filter((e) => e.status === "Kontrak" && e.endDate && U.diffDays(today, e.endDate) >= 0 && U.diffDays(today, e.endDate) <= 45);
      if (expiringContracts.length) out.push({ icon: "briefcase", tone: "danger", title: `${expiringContracts.length} kontrak akan berakhir`, text: "Dalam 45 hari ke depan.", route: "#/employees?status=Kontrak" });

      const expDocs = this.db.documents.filter((d) => d.expiryDate && U.diffDays(today, d.expiryDate) <= 45);
      if (expDocs.length) out.push({ icon: "file", tone: "danger", title: `${expDocs.length} dokumen kedaluwarsa / hampir`, text: "Periksa arsip karyawan.", route: "#/documents?status=expiring" });

      const upcoming = this.db.trainings.filter((t) => t.startDate >= today && U.diffDays(today, t.startDate) <= 14);
      if (upcoming.length) out.push({ icon: "graduation", tone: "brand", title: `${upcoming.length} training segera dimulai`, text: "Dalam 14 hari ke depan.", route: "#/training" });

      const draft = this.db.payrolls.find((p) => p.status === "Draft");
      if (draft && this.can("payroll.manage")) out.push({ icon: "wallet", tone: "info", title: `Payroll ${U.monthLabel(draft.period)} masih draft`, text: "Review dan setujui payroll.", route: "#/payroll" });
      return out;
    },

    storageBytes() { return U.storage.bytes(); },

    /* ----- reset / import / export ----- */
    resetDemo() {
      const current = this.session;
      this.db = HR.buildSeed();
      HR.db = this.db;
      this.session = current && this.db.users.some((u) => u.id === current.userId) ? current : null;
      this.save();
      this.syncEmployeeUsers();
      this.log("Sistem", "Data karyawan dimuat ulang dari dataset Excel.");
    },
    replaceDb(obj) {
      if (!obj || !obj.employees || !obj.settings) throw new Error("Struktur file database tidak valid.");
      this.db = obj;
      HR.db = obj;
      this.save();
      this.syncEmployeeUsers();
      this.log("Sistem", "Database dipulihkan dari file backup.");
    },

    employeeRows(list) {
      const rows = [["NIP", "Nama", "Jenis Kelamin", "Agama", "Tanggal Lahir", "Email", "Telepon", "Alamat", "Kota", "Departemen", "Jabatan", "Status", "Tipe Kerja", "Tanggal Masuk", "Tanggal Selesai", "Atasan", "Gaji Pokok", "Tunj. Jabatan", "Tunj. Transport", "Tunj. Makan", "Bank", "No. Rekening", "NPWP"]];
      (list || this.db.employees).forEach((e) => {
        const m = e.managerId ? this.employee(e.managerId) : null;
        rows.push([e.nip, e.name, e.gender === "L" ? "Laki-laki" : "Perempuan", e.religion || "", e.birthDate, e.email, e.phone, e.address, e.city,
          this.deptName(e.departmentId), this.posName(e.positionId), e.status, e.employmentType, e.joinDate, e.endDate || "",
          m ? m.name : "", e.basicSalary, e.allowancePosition, e.allowanceTransport, e.allowanceMeal, e.bankName, e.bankAccount, e.npwp]);
      });
      return rows;
    },

    attendanceRows(records) {
      const rows = [["Tanggal", "NIP", "Nama", "Departemen", "Jam Masuk", "Jam Keluar", "Status", "Lembur (jam)", "Catatan"]];
      records.forEach((a) => {
        const e = this.employee(a.employeeId) || {};
        rows.push([a.date, e.nip || "", e.name || "", this.deptName(e.departmentId), a.clockIn || "", a.clockOut || "", a.status, a.overtimeHours || 0, a.note || ""]);
      });
      return rows;
    },

    payrollRows(run) {
      const rows = [["Periode", "NIP", "Nama", "Departemen", "Gaji Pokok", "Tunj. Jabatan", "Tunj. Transport", "Tunj. Makan", "Lembur", "Bonus", "Bruto", "Pot. Alpha", "BPJS KES", "BPJS TK", "PPh 21", "Total Potongan", "Take Home Pay"]];
      run.items.forEach((i) => {
        const e = this.employee(i.employeeId) || {};
        rows.push([U.monthLabel(run.period), e.nip || "", e.name || "", this.deptName(e.departmentId), i.basic, i.allowPos, i.allowTransport, i.allowMeal, i.overtimePay, i.bonus, i.gross, i.absentDeduction, i.bpjsKes, i.bpjsTk, i.pph21, i.totalDeduction, i.net]);
      });
      return rows;
    },

    buildSheets() {
      const d = this.db;
      const sheets = [];
      sheets.push({ name: "Karyawan", rows: this.employeeRows(), widths: [16, 24, 14, 12, 14, 30, 16, 34, 16, 20, 22, 12, 12, 14, 14, 22, 14, 14, 16, 14, 10, 18, 24] });
      const latest = d.payrolls[0];
      if (latest) sheets.push({ name: "Payroll " + latest.period, rows: this.payrollRows(latest), widths: [12, 16, 24, 20, 14, 14, 15, 14, 12, 12, 14, 12, 12, 12, 12, 14, 16] });
      sheets.push({ name: "Absensi", rows: this.attendanceRows(d.attendance.filter((a) => String(a.date).slice(0, 7) === U.monthKey(U.todayISO()))), widths: [12, 16, 24, 20, 12, 12, 12, 12, 26] });
      sheets.push({ name: "Cuti & Izin", rows: this.leaveRows(), widths: [16, 24, 18, 12, 12, 10, 26, 12, 20] });
      sheets.push({ name: "Dokumen", rows: this.documentRows(), widths: [24, 20, 16, 18, 14, 14, 12, 12] });
      sheets.push({ name: "Training", rows: this.trainingRows(), widths: [14, 36, 16, 16, 14, 12, 12, 10, 14, 12] });
      sheets.push({ name: "Peserta Training", rows: this.participantRows(), widths: [30, 24, 12, 12, 22] });
      sheets.push({ name: "Departemen", rows: [["Kode", "Nama Departemen", "Kepala", "Deskripsi"]].concat(d.departments.map((x) => [x.code, x.name, this.employeeName(x.headId), x.description || ""])), widths: [10, 26, 24, 46] });
      sheets.push({ name: "Jabatan", rows: [["Nama Jabatan", "Departemen", "Level", "Grade"]].concat(d.positions.map((p) => [p.name, this.deptName(p.departmentId), p.level, p.grade])), widths: [30, 24, 8, 8] });
      return sheets;
    },

    leaveRows() {
      const rows = [["NIP", "Nama", "Jenis", "Mulai", "Selesai", "Hari", "Alasan", "Status", "Disetujui Oleh"]];
      this.db.leaves.forEach((l) => {
        const e = this.employee(l.employeeId) || {};
        rows.push([e.nip || "", e.name || "", l.type, l.startDate, l.endDate, l.days, l.reason, l.status, l.approvedBy ? this.employeeName(l.approvedBy) : ""]);
      });
      return rows;
    },
    documentRows() {
      const rows = [["Nama Dokumen", "Karyawan", "Kategori", "Nomor", "Tanggal Terbit", "Berlaku Sampai", "Tipe File", "Ukuran"]];
      this.db.documents.forEach((d) => {
        const e = this.employee(d.employeeId) || {};
        rows.push([d.name, e.name || "", d.category, d.number || "", d.issuedDate || "", d.expiryDate || "", d.fileType || "", U.fileSize(d.fileSize)]);
      });
      return rows;
    },
    trainingRows() {
      const rows = [["Kode", "Judul", "Kategori", "Trainer", "Penyelenggara", "Mode", "Mulai", "Selesai", "Durasi (jam)", "Biaya", "Kuota", "Status"]];
      this.db.trainings.forEach((t) => rows.push([t.code, t.title, t.category, t.trainer, t.provider, t.mode, t.startDate, t.endDate, t.duration, t.cost, t.quota, t.status]));
      return rows;
    },
    participantRows() {
      const rows = [["Training", "Karyawan", "Status", "Nilai", "Sertifikat"]];
      this.db.participants.forEach((p) => {
        const t = this.db.trainings.find((x) => x.id === p.trainingId) || {};
        rows.push([t.title || "", this.employeeName(p.employeeId), p.status, p.score || "", p.certificate || ""]);
      });
      return rows;
    },

    importEmployees(rows, mode) {
      // rows: array of objects keyed by normalized header
      const result = { added: 0, updated: 0, errors: [] };
      const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      rows.forEach((row, idx) => {
        const get = (keys) => {
          for (const k of keys) {
            const found = Object.keys(row).find((h) => norm(h) === k);
            if (found !== undefined && String(row[found]).trim() !== "") return String(row[found]).trim();
          }
          return "";
        };
        const dateVal = (raw) => (raw && /^\d{4,5}(\.\d+)?$/.test(raw) && Number(raw) > 20000 ? U.excelSerialToISO(Number(raw)) : raw);
        const name = get(["nama", "namakaryawan", "name", "fullname"]);
        const nip = get(["nip", "nik", "nomorinduk", "employeeid"]);
        if (!name) { result.errors.push(`Baris ${idx + 2}: nama wajib diisi.`); return; }
        const deptName = get(["departemen", "department", "divisi"]);
        const posName = get(["jabatan", "position", "posisi", "title"]);
        let dept = this.db.departments.find((d) => norm(d.name) === norm(deptName) || norm(d.code) === norm(deptName));
        let pos = this.db.positions.find((p) => norm(p.name) === norm(posName));
        if (deptName && !dept) { result.errors.push(`Baris ${idx + 2}: departemen "${deptName}" tidak ditemukan.`); return; }
        if (posName && !pos) { result.errors.push(`Baris ${idx + 2}: jabatan "${posName}" tidak ditemukan.`); return; }
        const joinDate = dateVal(get(["tanggalmasuk", "joindate", "tglmasuk", "startdate"])) || U.todayISO();
        const existing = (nip && this.db.employees.find((e) => e.nip === nip)) || null;
        const statusRaw = get(["status", "statuskaryawan"]) || "Tetap";
        const status = /kontrak|pkwt/i.test(statusRaw) ? "Kontrak" : /magang|intern/i.test(statusRaw) ? "Magang" : /resign|keluar/i.test(statusRaw) ? "Resign" : "Tetap";
        const basic = U.parseNum(get(["gajipokok", "basicsalary", "salary"]));
        const data = {
          name, nip: nip || (existing ? existing.nip : `IMP-${Date.now().toString().slice(-6)}-${idx}`),
          gender: /p|female|perempuan/i.test(get(["jeniskelamin", "gender"])) ? "P" : "L",
          religion: get(["agama", "religion"]) || (existing ? existing.religion : ""),
          birthDate: dateVal(get(["tanggallahir", "birthdate"])) || "",
          email: get(["email", "surel"]) || "",
          phone: get(["telepon", "phone", "nohp", "hp"]) || "",
          address: get(["alamat", "address"]) || "",
          city: get(["kota", "city"]) || "",
          departmentId: dept ? dept.id : (existing ? existing.departmentId : this.db.departments[0].id),
          positionId: pos ? pos.id : (existing ? existing.positionId : this.db.positions[0].id),
          status, employmentType: status === "Kontrak" ? "PKWT" : "PKWTT",
          joinDate, endDate: get(["tanggalselesai", "enddate"]) || "",
          basicSalary: basic || (existing ? existing.basicSalary : 5000000),
          bankName: get(["bank", "namabank"]) || "",
          bankAccount: get(["norekening", "norek", "bankaccount", "accountnumber"]) || "",
        };
        if (existing) {
          if (mode === "update") {
            Object.assign(existing, data);
            result.updated++;
          } else {
            result.errors.push(`Baris ${idx + 2}: NIP ${nip} sudah ada (mode tambah saja).`);
          }
        } else {
          const emp = Object.assign({
            id: U.uid("emp"), allowancePosition: Math.round((data.basicSalary * 0.12) / 100000) * 100000,
            allowanceTransport: 750000, allowanceMeal: 600000, religion: "", maritalStatus: "", bloodType: "",
            province: "", postalCode: "", managerId: "", bankHolder: data.name, npwp: "", bpjsKes: "", bpjsTk: "",
            emergencyName: "", emergencyRelation: "", emergencyPhone: "", education: [], skills: [], photo: "", notes: "",
            createdAt: new Date().toISOString(),
          }, data);
          this.db.employees.push(emp);
          result.added++;
        }
      });
      if (result.added || result.updated) {
        this.save();
        this.syncEmployeeUsers();
        this.log("Karyawan", `Import Excel: ${result.added} ditambahkan, ${result.updated} diperbarui.`);
      }
      return result;
    },
  });
})();
