---
version: "1.0"
name: "CertiProof Design System"
description: >-
  Hybrid Trust-Workbench design system untuk CertiProof DApp. Mengadaptasi
  palet warm-editorial (tinted cream canvas, accessible warm coral, dark
  cryptographic surface) menjadi antarmuka verifikasi dokumen tanpa-wallet
  dan portal operasional Issuer/Admin berbasis Tailwind CSS v4 + shadcn/ui.
colors:
  bg: "#faf9f5"
  surface: "#efe9de"
  surface-soft: "#f5f0e8"
  surface-strong: "#e8e0d2"
  surface-dark: "#181715"
  surface-dark-soft: "#1f1e1b"
  surface-dark-elevated: "#252320"
  primary: "#a9583e"
  primary-active: "#8f462f"
  primary-disabled: "#e6dfd8"
  accent: "#cc785c"
  accent-teal: "#5db8a6"
  accent-amber: "#e8a55a"
  text: "#141413"
  body: "#3d3d3a"
  muted: "#5c5a54"
  on-primary: "#ffffff"
  on-dark: "#faf9f5"
  on-dark-soft: "#a09d96"
  border: "#e6dfd8"
  border-soft: "#ebe6df"
  success: "#2f7a44"
  success-soft: "#edf6ef"
  dark-success: "#5db872"
  warning: "#8a6200"
  warning-soft: "#fdf6e7"
  error: "#b33636"
  error-soft: "#fbeeee"
typography:
  sans: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  display: "Newsreader, Georgia, 'Times New Roman', serif"
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
  scale:
    display-lg:
      fontFamily: "{typography.display}"
      fontSize: "40px"
      fontWeight: 400
      lineHeight: 1.12
      letterSpacing: "-0.02em"
    display-md:
      fontFamily: "{typography.display}"
      fontSize: "28px"
      fontWeight: 400
      lineHeight: 1.2
      letterSpacing: "-0.015em"
    title-lg:
      fontFamily: "{typography.sans}"
      fontSize: "20px"
      fontWeight: 600
      lineHeight: 1.3
      letterSpacing: "0em"
    title-md:
      fontFamily: "{typography.sans}"
      fontSize: "16px"
      fontWeight: 600
      lineHeight: 1.4
      letterSpacing: "0em"
    body-md:
      fontFamily: "{typography.sans}"
      fontSize: "15px"
      fontWeight: 400
      lineHeight: 1.55
      letterSpacing: "0em"
    body-sm:
      fontFamily: "{typography.sans}"
      fontSize: "14px"
      fontWeight: 400
      lineHeight: 1.5
      letterSpacing: "0em"
    caption:
      fontFamily: "{typography.sans}"
      fontSize: "12px"
      fontWeight: 500
      lineHeight: 1.4
      letterSpacing: "0.01em"
    caption-uppercase:
      fontFamily: "{typography.sans}"
      fontSize: "11px"
      fontWeight: 600
      lineHeight: 1.3
      letterSpacing: "0.08em"
    code:
      fontFamily: "{typography.mono}"
      fontSize: "13px"
      fontWeight: 400
      lineHeight: 1.55
      letterSpacing: "0em"
    button:
      fontFamily: "{typography.sans}"
      fontSize: "14px"
      fontWeight: 500
      lineHeight: 1
      letterSpacing: "0em"
radius:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
  full: "9999px"
spacing:
  unit: "4px"
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  public-header:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    borderBottom: "1px solid {colors.border}"
    height: "64px"
  portal-shell-sidebar:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.text}"
    borderRight: "1px solid {colors.border}"
    width: "256px"
  portal-topbar:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    borderBottom: "1px solid {colors.border}"
    height: "64px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 18px"
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "{colors.on-primary}"
  button-primary-disabled:
    backgroundColor: "{colors.primary-disabled}"
    textColor: "{colors.muted}"
  button-secondary:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 18px"
  button-destructive:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-primary}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 18px"
  workbench-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "{radius.lg}"
    padding: "24px"
  dropzone-surface:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    border: "1.5px dashed {colors.accent}"
    rounded: "{radius.lg}"
    padding: "32px 24px"
  proof-inspector-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    innerCodeSurface: "{colors.surface-dark-soft}"
    rounded: "{radius.lg}"
    padding: "24px"
  text-input:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 14px"
  status-badge-valid:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success}"
    border: "1px solid {colors.success}"
    rounded: "{radius.pill}"
  status-badge-revoked:
    backgroundColor: "{colors.error-soft}"
    textColor: "{colors.error}"
    border: "1px solid {colors.error}"
    rounded: "{radius.pill}"
  status-badge-expired:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning}"
    border: "1px solid {colors.warning}"
    rounded: "{radius.pill}"
  status-badge-not-found:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    border: "1px solid {colors.border}"
    rounded: "{radius.pill}"
  footer:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark-soft}"
    padding: "32px 24px"
---

# DESIGN.md

> Kebutuhan fungsional, aturan bisnis, dan state status sertifikat didefinisikan di [PRD.md](./PRD.md). Struktur teknis, batas modul, dan stack frontend didefinisikan di [ARCHITECTURE.md](./ARCHITECTURE.md). Dokumen ini hanya mengatur bahasa visual, token UI, perilaku aksesibilitas, dan komponen antarmuka.

## 1. Visual Theme & Atmosphere

**Mode Desain Utama:** **Hybrid Trust-Workbench** (*Product/Workspace* dengan sentuhan otoritas editorial akademis).

CertiProof menggantikan nuansa *cyber-neon* Web3 yang generik dengan atmosfer dokumen resmi yang tenang, hangat, dan kredibel:
- **Kanvas Kertas Hangat (`{colors.bg}` `#faf9f5`):** Latar utama menyerupai kertas arsip hangat, menjaga kenyamanan baca tinggi saat memeriksa metadata sertifikat maupun riwayat tabel.
- **Permukaan Kriptografis Gelap (`{colors.surface-dark}` `#181715`):** Dikhususkan secara fungsional untuk **Cryptographic Proof Inspector** (ringkasan hash `SHA-256`, bukti transaksi blok, alamat `ERC1967Proxy`) dan *footer* ringkas — membedakan secara visual mana data manusia (*metadata sertifikat*) dan mana bukti kriptografis mentah.
- **Aksen Terracotta Hangat (`{colors.primary}` `#a9583e` & `{colors.accent}` `#cc785c`):** Digunakan hemat pada CTA utama, indikator tab aktif, dan garis fokus agar alur verifikasi tetap terarah tanpa distraksi visual.
- **Prinsip Segera Bekerja (*Above-the-Fold Utility*):** Halaman verifikasi publik langsung menampilkan tab *Upload File* dan *Certificate ID / QR* tanpa *marketing hero* setinggi 96px.

## 2. Color Palette & Roles

Seluruh pasangan teks dan latar pada dokumen ini terverifikasi memenuhi baseline **WCAG 2.2 Level AA** (`>= 4.5:1` untuk teks normal, `>= 3:1` untuk teks besar dan batas komponen UI aktif).

### Brand, Surface & Text

| Token | Hex | Peran & Batasan Pemakaian | Kontras Terverifikasi |
| :--- | :--- | :--- | :--- |
| `{colors.bg}` | `#faf9f5` | Kanvas utama aplikasi & input field | Dasar kanvas |
| `{colors.surface-soft}` | `#f5f0e8` | Latar sidebar Portal & pita pemisah lembut | — |
| `{colors.surface}` | `#efe9de` | Kartu form penerbitan, ringkasan metadata, kotak konfirmasi | `ink` 15.26:1 · `body` 9.02:1 |
| `{colors.surface-strong}` | `#e8e0d2` | Tab/navigasi aktif pada permukaan terang | — |
| `{colors.surface-dark}` | `#181715` | Proof Inspector kriptografis & footer ringkas | `on-dark` 17.00:1 |
| `{colors.surface-dark-soft}` | `#1f1e1b` | Blok kode/hash `SHA-256` di dalam Proof Inspector | — |
| `{colors.surface-dark-elevated}` | `#252320` | Tombol sekunder & bar status di atas permukaan gelap | — |
| `{colors.primary}` | `#a9583e` | CTA utama (`on-primary` `#ffffff`) & tautan inline di kanvas | 5.06:1 (`#fff`) · 4.80:1 (`bg`) |
| `{colors.primary-active}` | `#8f462f` | State tekan CTA & tautan inline di atas `{colors.surface}` | 6.81:1 (`#fff`) · 5.63:1 (`surface`) |
| `{colors.accent}` | `#cc785c` | Garis dropzone, ikon aksen, teks sorotan di atas `#181715` | 5.47:1 (`surface-dark`) |
| `{colors.text}` | `#141413` | Judul halaman, nilai utama sertifikat, label aktif | 17.50:1 (`bg`) |
| `{colors.body}` | `#3d3d3a` | Teks paragraf, deskripsi langkah, isi tabel | 10.34:1 (`bg`) |
| `{colors.muted}` | `#5c5a54` | Subjudul, label sekunder, caption (pengganti abu-abu pucat) | 6.55:1 (`bg`) · 5.71:1 (`surface`) |
| `{colors.border}` | `#e6dfd8` | Garis batas 1px kartu, input, pemisah baris tabel | Batas elevasi halus |

### Semantic Status & Domain Signals

Aturan keras: status tidak boleh dikomunikasikan melalui warna saja — setiap badge wajib menyertakan **ikon `lucide-react` + label teks eksplisit**.

| Status / Sinyal | Teks & Ikon | Latar Pill | Garis / Peran Tambahan | Kontras |
| :--- | :--- | :--- | :--- | :--- |
| **VALID** | `{colors.success}` (`#2f7a44`) | `{colors.success-soft}` (`#edf6ef`) | `ShieldCheck`; `{colors.dark-success}` (`#5db872`) untuk titik status di `#181715` | 4.77:1 (`success-soft`) · 5.00:1 (`bg`) |
| **REVOKED / Error** | `{colors.error}` (`#b33636`) | `{colors.error-soft}` (`#fbeeee`) | `ShieldAlert` / `XCircle`; juga dipakai pada tombol destruktif `Revoke` | 5.31:1 (`error-soft`) · 5.70:1 (`bg`) |
| **EXPIRED / Warning** | `{colors.warning}` (`#8a6200`) | `{colors.warning-soft}` (`#fdf6e7`) | `ClockAlert`; juga dipakai pada banner peringatan privasi & jaringan salah | 5.10:1 (`warning-soft`) · 5.21:1 (`bg`) |
| **NOT_FOUND / Neutral** | `{colors.muted}` (`#5c5a54`) | `{colors.surface}` (`#efe9de`) | `FileQuestion`; menyatakan catatan tidak ditemukan pada kontrak aktif | 5.71:1 (`surface`) |
| **Network & Proof Accents** | `{colors.accent-teal}` / `{colors.accent-amber}` | `{colors.surface-dark}` | Hanya di permukaan gelap (`#181715`) untuk status RPC/network badge | 7.57:1 / 8.50:1 (`surface-dark`) |

## 3. Typography Rules

Menggunakan font *open-source* yang dibundel langsung di aplikasi web Vite lewat `@fontsource/newsreader`, `@fontsource/inter`, dan `@fontsource/jetbrains-mono` tanpa lisensi komersial atau request eksternal:

- **Display Serif (`{typography.display}`):** `Newsreader` (weight `400` dan `500` saja, **jangan pernah `700`**) untuk judul utama halaman (`display-lg` 40px, `display-md` 28px) dan nama sertifikat/program pada kartu hasil verifikasi agar terasa seperti piagam resmi yang modern.
- **UI & Body Sans (`{typography.sans}`):** `Inter` (weight `400` reguler untuk teks jalan, `500`–`600` untuk label, tombol, dan header kolom tabel).
- **Cryptographic Monospace (`{typography.mono}`):** `JetBrains Mono` dengan `font-variant-numeric: tabular-nums` wajib untuk `bytes32` SHA-256 hash, alamat wallet (`0x...`), `certificateId`, `blockNumber`, dan `txHash` agar angka sejajar dan tidak bergetar saat nilai diperbarui.

| Peran Tipografi | Token | Ukuran / Line-Height | Tracking | Pemakaian Konkret |
| :--- | :--- | :--- | :--- | :--- |
| Judul Halaman Utama | `display-lg` | `40px` (mobile `28px`) / `1.12` | `-0.02em` | Judul portal verifikasi publik |
| Judul Seksi / Kartu Hasil | `display-md` | `28px` (mobile `24px`) / `1.2` | `-0.015em` | Nama penerima / judul kartu hasil |
| Judul Panel / Dialog | `title-lg` | `20px` / `1.3` | `0em` | Header modal konfirmasi & tabel portal |
| Subjudul / Label Seksi | `title-md` | `16px` / `1.4` | `0em` | Judul sub-panel dropzone & form |
| Teks Utama | `body-md` | `15px` / `1.55` | `0em` | Penjelasan privasi, deskripsi status |
| Teks Sekunder / Tabel | `body-sm` | `14px` / `1.5` | `0em` | Sel tabel riwayat, hint validasi input |
| Label & Badge | `caption` | `12px` / `1.4` | `+0.01em` | Status pill, timestamp, caption form |
| Overline Kategori | `caption-uppercase` | `11px` / `1.3` | `+0.08em` | Label field `DOCUMENT HASH`, `ISSUER` |
| Data Kriptografis | `code` | `13px` / `1.55` | `0em` | Hash SHA-256, alamat wallet, TX link |

## 4. Component Stylings

Seluruh komponen dibangun di atas primitif **`shadcn/ui` (`new-york`, unified `radix-ui`, `web/components.json` + `web/src/lib/utils.ts`) + Tailwind CSS v4** dengan pemetaan token dari frontmatter YAML.

### Dual-Shell Navigation Chrome (*Separate Shells*)

1. **Public Verification Shell (`/`, `/verify`):**
   - Header ramping `64px` di kanvas `{colors.bg}` dengan garis batas bawah `{colors.border}`.
   - Kiri: logo radial-seal CertiProof (hitam/ink `#141413` + titik aksen `{colors.accent}`) dan wordmark serif.
   - Kanan: satu tautan sekunder teks/outline ringkas menuju **Portal Issuer / Admin** (`/issuer`). **Dilarang** menampilkan tombol *Connect Wallet* atau modal wallet yang mengganggu verifikator publik.
2. **Portal Workspace Shell (`/issuer`, `/admin`):**
   - Sidebar kiri (`256px`, latar `{colors.surface-soft}`) berisi navigasi peran (`Terbitkan Sertifikat`, `Riwayat Saya`, serta grup `Super Admin`: `Kelola Issuer`, `Transfer Ownership`, `Audit Semua Sertifikat`). Item yang tidak relevan dengan peran tetap jelas atau terkunci dengan status informatif, bukan sekadar hilang tanpa konteks.
   - Topbar (`64px`, `{colors.bg}`) menampilkan **Network Pill** (mis. `Sepolia · 11155111` atau `Anvil · 31337` + tombol `Pindah Jaringan` jika salah), **Role Badge** (`Owner`, `Authorized Issuer`, atau `Tidak Terotorisasi`), dan **Wallet Pill** EIP-6963 (alamat terpotong `0x1234…5678` + aksi putus koneksi).

### Komponen Inti Domain

- **Verification Workbench Tabs (`File Sertifikat` vs `Certificate ID / QR`):**
  - Tab aktif berlatar `{colors.surface-strong}` dengan teks `{colors.text}` tebal `500` dan radius `{radius.md}` (`8px`).
  - Wajib menampilkan penjelas semantik di atas area hasil untuk membedakan **Verifikasi Integritas File** (*hash byte cocok dengan catatan on-chain*) vs **Verifikasi Catatan ID/QR** (*membaca status on-chain, tidak memvalidasi file fisik yang mungkin dipegang*).
- **Client-Side File Dropzone (`{component.dropzone-surface}`):**
  - Area `border-dashed` (`{colors.accent}`), radius `{radius.lg}` (`12px`), menerima klik, *drag-and-drop*, dan fokus keyboard penuh (`<button>`/`<input type="file">` native — tidak boleh bergantung pada *drag* semata).
  - Menampilkan badge jaminan lokal (`"Diproses 100% di browser · Maks 10 MB · PDF/PNG/JPG"`) dengan ikon `Lock` / `Cpu`.
- **Cryptographic Proof Inspector (`{component.proof-inspector-dark}`):**
  - Kartu gelap `{colors.surface-dark}` (`#181715`) yang menampung blok `{colors.surface-dark-soft}` untuk `documentHash` (`0x...` dengan tombol `Salin Hash` berumpan balik `"Tersalin"`), `certificateId`, alamat wallet penerbit/Proxy, tautan Block Explorer, serta aksi opsional on-demand `Cari Bukti TX (getLogs)` untuk memuat nomor blok, `txHash`, dan TX pencabutan.
  - String hex panjang membungkus rapi (`break-all` atau scroll horizontal aman di layar sempit) tanpa memicu overflow halaman.
- **Certificate Result Card & QR Code Viewer:**
  - Latar `{colors.surface}` (`#efe9de`) dengan header berisi **Status Badge** (`VALID` / `REVOKED` / `EXPIRED` / `NOT_FOUND`), judul program dalam `Newsreader`, kisi metadata (*Penerima*, *Penerbit*, *Tanggal Terbit*, *Kedaluwarsa*, serta blok **Alasan & Waktu Pencabutan** jika `REVOKED`), dan `ProofInspector` tetap tampil pada `NOT_FOUND` untuk hash/ID lokal.
  - **QR Code Card** merender SVG di latar putih murni `#ffffff` di dalam bingkai `{colors.bg}` dengan *quiet zone* minimal `16px` agar kamera ponsel selalu terbaca andal, disertai tombol `Unduh QR (SVG/PNG)` dan `Salin Tautan Verifikasi`.
- **Privacy Notice & Consent Callout (`#issuer`):**
  - Banner `{colors.warning-soft}` bergaris kiri `{colors.warning}` (`4px`) yang mengingatkan sifat permanen dan publik data blockchain, dipasangkan dengan `<Checkbox>` wajib yang terhubung (`aria-describedby`) ke tombol `Terbitkan Sertifikat`.
- **Transaction Progress Stepper & Error Recovery Banner:**
  - Memisahkan secara eksplisit 4 fase transaksi: `1. Hashing Lokal (Browser)` → `2. Pra-cek Duplikasi (RPC Read)` → `3. Persetujuan Wallet` → `4. Konfirmasi Blok`.
  - Setiap tombol aksi utama/berisiko (`Terbitkan`, `Cabut Sertifikat`, `Tambah/Cabut Issuer`, `Terima Ownership`) memiliki ukuran target minimal `44 × 44px` dan fokus ring `3px` berwarna `{colors.primary}` (`rgba(169, 88, 62, 0.25)`).

### Kontrak Visual 4+ State UI

Setiap alur asinkron wajib merender state eksplisit berikut tanpa *layout shift*:
1. **Initial / Empty:** Instruksi jelas + contoh format `Certificate ID` atau dropzone siap pakai (bukan kanvas kosong).
2. **Loading (`hashing-local` vs `rpc-loading` vs `tx-confirming`):** Indikator progres spesifik fase (mis. `"Menghitung SHA-256 di browser..."` vs `"Memeriksa catatan di blockchain..."` vs `"Menunggu konfirmasi wallet..."`), tombol submit dalam keadaan `aria-busy="true"` & terkunci agar tidak terjadi *double-submit*.
3. **Error / Rejected / Wrong Network:** Banner `{colors.error-soft}` / `{colors.warning-soft}` berisi penyebab spesifik (*user menolak transaksi*, *saldo uji kurang*, *file > 10 MB / format tidak didukung*, *jaringan salah*, *RPC gagal*) + tombol pemulihan (`Coba Lagi` / `Pindah Jaringan`) serta mempertahankan input form yang sudah diisi.
4. **Success:** Hasil status lengkap (`VALID | REVOKED | EXPIRED | NOT_FOUND` untuk verifikasi; atau `Certificate ID` + `QR Code` + tautan `Block Explorer` untuk penerbitan).

## 5. Layout Principles

- **Sistem Grid & Spasi:** Unit dasar `4px` (`{spacing.unit}`). Lebar konten maksimum area publik `960px` (fokus 1–2 kolom terpusat); lebar maksimum Portal Workspace `1280px` (`256px` sidebar + area kerja fleksibel).
- **Ritme Vertikal Ringkas:** Jarak antar seksi di *workbench* `24px`–`32px` (`{spacing.lg}`–`{spacing.xl}`), bukan `96px` ala halaman pemasaran. Padding internal kartu `24px` (`{spacing.lg}`).
- **Hirarki Halaman Verifikasi (`/verify`):**
  1. Judul ringkas + indikator jaringan target (read-only) — maksimal 12% tinggi layar.
  2. Panel *Workbench* (Tab File / ID + Dropzone atau Input ID) langsung terlihat di layar pertama (*above the fold*).
  3. Kartu Hasil Sertifikat & Proof Inspector Gelap muncul tepat di bawah *workbench* saat hasil tersedia (atau bersebelahan `7/5` pada desktop lebar setelah terisi).
- **Keterbacaan Tabel Portal:** Tabel riwayat sertifikat & daftar Issuer menggunakan perataan kiri untuk teks/alamat, `tabular-nums` rata kanan untuk ID/tanggal/blok, dan baris setinggi minimal `48px` agar aksi `Cabut` mudah diklik.

## 6. Depth & Elevation

Mengikuti prinsip **Color-Block First, Shadow Minimal**:
- **Datar (Level 0):** Kanvas `{colors.bg}`, topbar, dan konten utama tanpa bayangan.
- **Hairline Step (Level 1):** Garis batas `1px solid {colors.border}` (`#e6dfd8`) untuk input, tabel, dan kontainer sekunder.
- **Tonal Card (Level 2):** Permukaan `{colors.surface}` (`#efe9de`) atau `{colors.surface-dark}` (`#181715`) menciptakan pemisahan kedalaman melalui kontras warna blok, bukan *drop shadow* berat.
- **Overlay / Dialog (Level 3):** Hanya untuk modal konfirmasi destruktif (`Revoke Certificate`, `Transfer Ownership`) dan *mobile sheet*, menggunakan latar `{colors.bg}`, border `1px solid {colors.border}`, dan bayangan halus `0 8px 24px rgba(20, 20, 19, 0.10)`.

## 7. Do's and Don'ts

### Do
- Pertahankan pasangan kanvas hangat `#faf9f5` + kartu `#efe9de` + blok kriptografis gelap `#181715` sebagai identitas konsisten di seluruh rute.
- Pastikan setiap status (`VALID`, `REVOKED`, `EXPIRED`, `NOT_FOUND`) selalu memadukan warna AA + ikon + teks literal.
- Beri ruang *quiet zone* putih `#ffffff` di sekeliling SVG QR Code agar selalu mudah dipindai kamera ponsel.
- Hormati `prefers-reduced-motion: reduce` — nonaktifkan animasi transisi dekoratif/pulse sambil tetap menjaga perubahan state dan indikator *busy* tetap terlihat jelas.
- Pertahankan label terlihat (`<label>`) di atas setiap input; *placeholder* hanya sebagai contoh format.

### Don't (Negative Constraints)
- **Jangan** menampilkan modal atau CTA *Connect Wallet* yang memblokir halaman verifikasi publik (`/`, `/verify`).
- **Jangan** memakai latar putih murni `#ffffff` sebagai kanvas halaman atau biru/ungu neon generik ala template kripto.
- **Jangan** memakai warna `#cc785c` untuk teks tombol putih atau tautan kecil di kanvas terang (kontras di bawah 4.5:1); gunakan `{colors.primary}` (`#a9583e`) atau `{colors.primary-active}` (`#8f462f`).
- **Jangan** menebalkan font serif `Newsreader` hingga `font-weight: 700` atau memakainya untuk label tabel/angka hash.
- **Jangan** membungkus seluruh antarmuka dalam efek *glassmorphism*, gradien mencolok, *parallax*, atau animasi berat yang mengorbankan INP (`<= 100ms`) dan keterbacaan.
- **Jangan** menyamakan tampilan hasil verifikasi `ID/QR` dengan verifikasi `File` tanpa keterangan pembeda yang eksplisit.
- **Jangan** menyembunyikan informasi atau aksi penting hanya di balik `:hover`.

## 8. Responsive Behavior & Breakpoints

| Breakpoint | Rentang Lebar | Adaptasi Tata Letak |
| :--- | :--- | :--- |
| **Mobile** | `< 768px` | Public & Portal topbar ringkas; sidebar Portal berubah menjadi *Sheet drawer* dengan tombol menu `44 × 44px`; *Workbench* 1 kolom penuh; hasil verifikasi + Proof Inspector bertumpuk vertikal; tabel riwayat beralih ke tampilan kartu ringkas (*stacked record cards*) tanpa scroll horizontal paksa; tombol utama selebar 100%. |
| **Tablet** | `768px – 1023px` | Sidebar Portal dapat dilipat (*collapsible drawer*); grid metadata sertifikat `2` kolom; kartu hasil dan QR Code tersusun atas-bawah atau `7/5`. |
| **Desktop** | `1024px – 1439px` | Sidebar Portal tetap (`256px`); *Public Workbench* terpusat (`960px`); tabel riwayat penuh dengan `tabular-nums`; kartu hasil metadata + QR berdampingan rapi. |
| **Wide** | `>= 1440px` | Kontainer tetap dibatasi (`960px` publik, `1280px` portal) dengan ruang napas kanvas simetris di kiri-kanan; panjang baris teks prose tetap `<= 68ch`. |

**Target Sentuh & Zoom:**
- Seluruh kontrol primer, tombol destruktif (`Cabut`), pemicu menu mobile, dan input form minimal `44 × 44px`; kontrol sekunder kompak minimal `24 × 24px` dengan jarak aman antar tombol destruktif dan aman minimal `12px`.
- Tata letak harus tetap utuh tanpa pemotongan teks atau *2D scroll* pada perbesaran teks `200%` maupun viewport selebar `320px`.

## 9. Agent Prompt Guide

Saat mengimplementasikan atau mengulas UI CertiProof menggunakan dokumen ini:
1. **Patuhi Batas Spesifikasi:** Baca aturan bisnis di [PRD.md](./PRD.md) dan struktur folder/port di [ARCHITECTURE.md](./ARCHITECTURE.md); `DESIGN.md` hanya menjadi rujukan visual, token, komponen UI, dan aksesibilitas.
2. **Mapping ke Tailwind v4 (`web/src/styles.css`):** Petakan token YAML frontmatter ke `@theme` CSS variables (`--color-canvas`, `--color-surface`, `--color-primary`, `--color-surface-dark`, `--font-display`, `--font-sans`, `--font-mono`) dan hubungkan ke token semantik `shadcn/ui` tanpa *hardcode* hex acak di komponen.
3. **Verifikasi Wajib Sebelum Selesai:**
   - Cek semua rute (`/verify`, `/issuer`, `/admin`) pada lebar `375px`, `768px`, dan `1280px`.
   - Uji navigasi keyboard penuh (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` pada dialog & dropzone) dan pastikan fokus selalu terlihat.
   - Uji 4 state antarmuka (`hashing-local`, `loading`, `error/rejected`, `success`) serta keempat hasil status (`VALID`, `REVOKED`, `EXPIRED`, `NOT_FOUND`).
   - Pastikan tidak ada elemen yang menyiratkan file diunggah ke server atau verifikasi ID memvalidasi keaslian file biner.
