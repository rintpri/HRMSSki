/* =========================================================
   NusaHR — Dataset builder
   Sumber data: Karyawan_2026-12-07 (1).xlsx (lihat data-karyawan.js)
   ========================================================= */
(function () {
  "use strict";
  const HR = (window.HR = window.HR || {});

  HR.buildSeed = function () {
    const source = HR.seedKaryawan || { departments: [], positions: [], employees: [] };

    const departments = (source.departments || []).map((d) => Object.assign({}, d));
    const positions = (source.positions || []).map((p) => Object.assign({}, p));
    const employees = (source.employees || []).map((e) => Object.assign({}, e));

    departments.forEach((d) => {
      d.headId = d.headId || "";
      d.headName = d.headId ? ((employees.find((e) => e.id === d.headId) || {}).name || "-") : "-";
    });

    const users = [
      { id: "u_admin", username: "admin", password: "admin123", role: "admin", employeeId: "", status: "Aktif", lastLogin: null, createdAt: "2024-01-01T08:00:00.000Z" },
    ];

    const perms = {
      admin: ["employees.view", "employees.manage", "attendance.view", "attendance.manage", "attendance.approve", "documents.view", "documents.manage", "training.view", "training.manage", "payroll.view", "payroll.manage", "reports.view", "settings.manage", "users.manage"],
      manager: ["employees.view", "attendance.view", "attendance.manage", "attendance.approve", "documents.view", "training.view", "training.manage", "payroll.view", "reports.view"],
      employee: [],
    };

    const logs = [
      { id: "log_import", at: new Date().toISOString(), userId: "u_admin", action: "Karyawan", detail: `Impor ${employees.length} karyawan dari ${source.source || "file Excel"}.` },
    ];

    const settings = {
      appName: "NusaHR",
      company: "PT Nusantara Digital Prima",
      tagline: "Human Capital Management",
      logoInitial: "N",
      address: "Jl. Gatot Subroto Kav. 21, Jakarta Selatan 12930",
      phone: "+62 21 5099 8811",
      email: "people@nusadigital.co.id",
      website: "www.nusadigital.co.id",
      currency: "IDR",
      timezone: "Asia/Jakarta",
      workStart: "08:00",
      workEnd: "17:00",
      lateTolerance: 15,
      annualLeave: 12,
      payday: 25,
      theme: "light",
      density: "comfortable",
      dbMode: "Browser Storage (Excel-compatible)",
      autoBackup: true,
      lastBackup: null,
      version: "3.0.0",
      onboardYear: "1992",
    };

    return {
      meta: { version: 2, dataset: source.source || "karyawan", createdAt: new Date().toISOString(), app: "NusaHR" },
      settings, perms, departments, positions, employees, users,
      attendance: [], leaves: [], documents: [], trainings: [], participants: [], payrolls: [], logs,
    };
  };
})();
