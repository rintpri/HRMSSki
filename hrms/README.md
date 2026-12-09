# NusaHR — Human Capital Management

Aplikasi HRMS (Human Resource Management System) modern untuk **PT Nusantara Digital Prima**.
Dibangun sebagai aplikasi web statis tanpa proses build dan tanpa dependensi eksternal — cukup buka `index.html` di browser.

---

## Menjalankan Aplikasi

1. Buka folder `hrms`.
2. Klik dua kali `index.html`, atau buka melalui browser:
   `file:///C:/Users/HP/hrms/index.html`
3. Masuk menggunakan akun administrator di bawah.

Tidak diperlukan instalasi, server lokal, atau koneksi internet (font sistem akan digunakan bila Google Fonts tidak tersedia).

---

## Akun Masuk

| Peran | Username | Password default |
|---|---|---|
| Administrator | `admin` | `admin123` |
| Karyawan | **NIP karyawan** | **NIP yang sama** |

Database awal berisi **92 karyawan** hasil impor `Karyawan_2026-12-07 (1).xlsx`, **17 departemen**, dan **14 jabatan**. Akun karyawan dibuat otomatis (username = NIP, password default = NIP). Karyawan dapat mengganti password setelah login melalui **Profil Saya → Ubah Password**. Admin juga bisa sinkronkan ulang akun lewat **Pengaturan → Database & Excel → Sinkronkan Akun NIP**.

Catatan normalisasi impor:
- Status `Aktif` dipetakan menjadi `Tetap` (PKWTT) agar sesuai model status aplikasi.
- Kolom gaji pokok pada file bernilai `0`, sehingga nilai tersebut dipertahankan.
- Uang makan/transport harian dikonversi ke tunjangan bulanan (×22 hari kerja); nilai harian tetap disimpan dan tampil di detail karyawan.

---

## Fitur Utama

### 1. Manajemen Karyawan
- Profil lengkap: identitas, agama, kontak, alamat, pendidikan, keahlian, data bank, NPWP, BPJS, kontak darurat.
- Filter berdasarkan status, departemen, dan pencarian; pagination; kolom agama pada daftar karyawan.
- Detail karyawan dalam drawer dengan tab Profil, Absensi, Dokumen, Training, dan Payroll.
- Tambah, edit, hapus, serta cetak profil karyawan.

### 2. Absensi
- Absensi harian dengan clock in / clock out untuk karyawan.
- Koreksi absensi oleh admin/atasan (status, jam masuk/keluar, lembur).
- Rekap bulanan dalam bentuk matriks kehadiran.
- Pengajuan cuti/izin, persetujuan atasan, saldo cuti tahunan.
- **Impor absensi dari Excel (.xlsx) / CSV** dengan template, mode tambah/perbarui (berdasarkan NIP + tanggal).
- Ekspor dan cetak rekap absensi.

### 3. Dokumen & Arsip
- Arsip dokumen per karyawan (KTP, NPWP, kontrak, ijazah, sertifikat, dll.).
- Unggah file (maks. 350 KB, disimpan sebagai base64 di localStorage).
- Status kedaluwarsa otomatis, unduh, cetak, dan hapus.
- Tampilan khusus karyawan untuk mengakses dokumen pribadi.

### 4. Training & Pengembangan
- Program pelatihan dengan jadwal, penyedia, biaya, dan kuota.
- Pendaftaran peserta, penilaian, dan status kelulusan.
- Cetak sertifikat peserta.

### 5. Payroll
- Perhitungan gaji otomatis: gaji pokok, tunjangan jabatan/transport/makan, lembur, bonus.
- Potongan: alpha, BPJS Kesehatan, BPJS Ketenagakerjaan, PPh 21.
- Alur status: Draft → Disetujui → Dibayar.
- Slip gaji siap cetak dan rekap payroll Excel.
- Karyawan dapat melihat slip gaji pribadi.

### 6. Multiuser & Hak Akses
- Tiga peran: Administrator, Atasan/Manager, Karyawan.
- Matriks hak akses granular per peran (lihat, kelola, setujui).
- Manajemen akun pengguna dan penautan ke data karyawan.

### 7. Pengaturan
- Profil aplikasi dan perusahaan.
- Departemen dan jabatan (CRUD).
- Database & Excel: ekspor workbook, impor Excel/CSV, backup/restore JSON, reset dataset.
- Preferensi operasional (jam kerja, toleransi keterlambatan, kuota cuti, dll.).
- Audit log aktivitas.

### 8. Dashboard & Analitik
- KPI SDM: total karyawan, kehadiran, payroll, training, dokumen.
- Grafik tren kehadiran, komposisi departemen, distribusi status, dan aktivitas terbaru.
- Dashboard khusus karyawan dengan jam langsung dan ringkasan pribadi.

### 9. Laporan & Rekap
- Laporan karyawan, absensi, payroll, training, dokumen, cuti, dan turnover.
- Filter per departemen/periode, pratinjau, cetak A4, dan ekspor Excel.

### 10. Impor & Ekspor Excel
- Ekspor multi-sheet `.xlsx` asli (tanpa library eksternal).
- Impor karyawan langsung dari **Excel `.xlsx`** atau CSV UTF-8, termasuk kolom agama.
- Template impor Excel siap pakai dan backup/restore database dalam format JSON.

---

## Catatan Teknis

- **Penyimpanan:** `localStorage` (`nusahr.db.v3`, `nusahr.session.v1`). Data bertahan setelah browser ditutup. Key lama `nusahr.db.v2` otomatis dibersihkan.
- **Format file:** ekspor `.xlsx` dibuat langsung dengan ZIP writer bawaan (stored, tanpa kompresi).
- **Cetak:** gunakan tombol cetak pada tiap halaman; layout A4 telah disiapkan.
- **Reset data:** **Pengaturan → Database & Excel → Reset Data** mengembalikan data ke dataset karyawan hasil impor (bukan data demo lama).
- **Kompatibilitas:** Chrome, Edge, Firefox, dan Safari modern.

---

## Struktur Proyek

```
hrms/
├── index.html
└── assets/
    ├── css/
    │   └── app.css
    └── js/
        ├── util.js        # helper, CSV, XLSX writer/reader, storage
        ├── icons.js       # kumpulan ikon SVG
        ├── data-karyawan.js # dataset karyawan hasil impor Excel
        ├── seed.js        # builder database dari dataset karyawan
        ├── store.js       # state, autentikasi, CRUD, payroll
        ├── ui.js          # komponen UI, chart, modal, cetak
        ├── app.js         # shell, navigasi, router
        └── views/
            ├── dashboard.js
            ├── employees.js
            ├── attendance.js
            ├── documents.js
            ├── training.js
            ├── payroll.js
            ├── reports.js
            ├── settings.js
            └── profile.js
```

© 2026 PT Nusantara Digital Prima — NusaHR v1.0
