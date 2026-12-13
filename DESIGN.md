---
version: "3.0"
name: "CertiProof Cryptographic Dark & Editorial Design System"
description: >-
  Sistem desain Deep Cryptographic Dark (#0e0d0c) & Warm Cream Light (#faf9f5) untuk CertiProof DApp.
  Aksen coral bercahaya (#d96a43 / #f07c56), emerald status (#4ade80 dark / #166534 light),
  tipografi Newsreader skala editorial + JetBrains Mono, serta 7-band landing + Portal Workspace
  untuk Tailwind CSS v4 + shadcn/ui + motion/react.
colors:
  dark:
    bg: "#0e0d0c"
    surface-soft: "#131210"
    surface: "#161514"
    surface-strong: "#201e1b"
    surface-dark: "#0b0a09"
    surface-dark-soft: "#12110f"
    surface-dark-elevated: "#1c1a17"
    text: "#faf9f5"
    body: "#d4d0c7"
    muted: "#a09d96"
    border: "#2e2b27"
    border-soft: "#211f1c"
    primary: "#d96a43"
    primary-hover: "#f07c56"
    primary-active: "#c25732"
    primary-disabled: "#2e2b27"
    on-primary: "#141413"
    accent: "#d96a43"
    accent-teal: "#4ade80"
    accent-amber: "#e8a55a"
    success: "#4ade80"
    emerald-glow: "#3bd882"
    success-soft: "#102819"
    warning: "#e8a55a"
    warning-soft: "#2d2414"
    error: "#e06c6c"
    error-soft: "#311b1b"
    info: "#4ade80"
  light:
    bg: "#faf9f5"
    surface-soft: "#f5f0e8"
    surface: "#efe9de"
    surface-strong: "#e8e0d2"
    surface-dark: "#0b0a09"
    surface-dark-soft: "#12110f"
    surface-dark-elevated: "#1c1a17"
    text: "#141413"
    body: "#3d3d3a"
    muted: "#5c5a54"
    border: "#e6dfd8"
    border-soft: "#ebe6df"
    primary: "#d96a43"
    primary-hover: "#f07c56"
    primary-active: "#b84a27"
    primary-disabled: "#e6dfd8"
    on-primary: "#141413"
    accent: "#b84a27"
    accent-teal: "#2d7d6e"
    accent-amber: "#8a6200"
    success: "#166534"
    emerald-glow: "#3bd882"
    success-soft: "#edf6ef"
    warning: "#8a6200"
    warning-soft: "#fdf6e7"
    error: "#b33636"
    error-soft: "#fbeeee"
    info: "#2d7d6e"
  invariant:
    on-dark: "#faf9f5"
    on-dark-soft: "#a09d96"
    dark-success: "#4ade80"
    dark-accent-teal: "#4ade80"
    qr-quiet-bg: "#ffffff"
typography:
  sans: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  display: "Newsreader, Georgia, 'Times New Roman', serif"
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
  scale:
    display-xl:
      fontFamily: "{typography.display}"
      fontSize: "64px"
      mobileFontSize: "36px"
      fontWeight: 400
      lineHeight: 1.05
      letterSpacing: "-0.025em"
    display-lg:
      fontFamily: "{typography.display}"
      fontSize: "48px"
      mobileFontSize: "32px"
      fontWeight: 400
      lineHeight: 1.1
      letterSpacing: "-0.02em"
    display-md:
      fontFamily: "{typography.display}"
      fontSize: "36px"
      mobileFontSize: "26px"
      fontWeight: 400
      lineHeight: 1.15
      letterSpacing: "-0.015em"
    display-sm:
      fontFamily: "{typography.display}"
      fontSize: "28px"
      mobileFontSize: "22px"
      fontWeight: 400
      lineHeight: 1.2
      letterSpacing: "-0.01em"
    title-lg:
      fontFamily: "{typography.sans}"
      fontSize: "22px"
      fontWeight: 500
      lineHeight: 1.3
      letterSpacing: "0em"
    title-md:
      fontFamily: "{typography.sans}"
      fontSize: "18px"
      fontWeight: 500
      lineHeight: 1.4
      letterSpacing: "0em"
    title-sm:
      fontFamily: "{typography.sans}"
      fontSize: "16px"
      fontWeight: 500
      lineHeight: 1.4
      letterSpacing: "0em"
    body-md:
      fontFamily: "{typography.sans}"
      fontSize: "16px"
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
      fontSize: "13px"
      fontWeight: 500
      lineHeight: 1.4
      letterSpacing: "0em"
    caption-uppercase:
      fontFamily: "{typography.sans}"
      fontSize: "12px"
      fontWeight: 500
      lineHeight: 1.4
      letterSpacing: "0.08em"
    code:
      fontFamily: "{typography.mono}"
      fontSize: "14px"
      fontWeight: 400
      lineHeight: 1.6
      letterSpacing: "0em"
    button:
      fontFamily: "{typography.sans}"
      fontSize: "14px"
      fontWeight: 500
      lineHeight: 1
      letterSpacing: "0em"
    nav-link:
      fontFamily: "{typography.sans}"
      fontSize: "14px"
      fontWeight: 500
      lineHeight: 1.4
      letterSpacing: "0em"
radius:
  xs: "4px"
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
  section: "96px"
motion:
  engine: "motion/react (LazyMotion + domAnimation + MotionConfig reducedMotion='user') + CSS transitions + tw-animate-css"
  tab-duration: "150ms"
  reveal-duration: "350ms"
  press-scale: "0.98"
  easing: "cubic-bezier(0.16, 1, 0.3, 1)"
components:
  public-header:
    backgroundColor: "{colors.bg} (80% Light / 75% Dark + backdrop-blur-md)"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "9999px"
    maxWidth: "1280px"
  portal-shell-sidebar:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.text}"
    borderRight: "1px solid {colors.border}"
    width: "288px"
  portal-topbar:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    borderBottom: "1px solid {colors.border}"
    height: "64px"
    width: "100%"
  portal-main-content:
    maxWidth: "1120px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 20px"
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "#ffffff"
  button-primary-disabled:
    backgroundColor: "{colors.primary-disabled}"
    textColor: "{colors.muted}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 20px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 20px"
  button-destructive:
    backgroundColor: "{colors.error}"
    textColor: "#ffffff (Light) / #141413 (Dark)"
    rounded: "{radius.md}"
    minHeight: "44px"
    padding: "10px 20px"
  hero-band:
    paddingY: "{spacing.section}"
    maxWidth: "1200px"
  feature-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    border: "1px solid {colors.border}"
    rounded: "{radius.lg}"
    padding: "{spacing.xl}"
  code-window-card:
    backgroundColor: "{colors.surface-dark}"
    innerSurface: "{colors.surface-dark-soft}"
    textColor: "{colors.invariant.on-dark}"
    border: "1px solid {colors.border}"
    rounded: "{radius.lg}"
    padding: "{spacing.lg}"
  callout-card-coral:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{radius.lg}"
    padding: "{spacing.xxl}"
  dropzone-surface:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.text}"
    border: "1.5px dashed {colors.primary}"
    rounded: "{radius.lg}"
    padding: "32px 24px"
  proof-inspector-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.invariant.on-dark}"
    innerCodeSurface: "{colors.surface-dark-soft}"
    border: "1px solid {colors.border}"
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
    textColor: "{colors.invariant.on-dark-soft}"
    padding: "48px 24px"
---

# DESIGN.md

> Kebutuhan fungsional, aturan bisnis, dan state status sertifikat didefinisikan di [PRD.md](./PRD.md). Struktur teknis, batas modul, dan stack frontend didefinisikan di [ARCHITECTURE.md](./ARCHITECTURE.md). Dokumen ini hanya mengatur bahasa visual, token UI, motion language, aksesibilitas, dan komponen antarmuka.

## 1. Visual Theme & Atmosphere

**Mode Desain Utama:** **Cryptographic Dark Mode + Editorial Workbench** (*Web3 High-Trust Landing + Zero-Upload Verification Utility*).

CertiProof memadukan kedalaman estetika Web3 kriptografis dengan keterbacaan editorial berstandar WCAG 2.2 AA:
- **Default Deep Cryptographic Dark (`#0e0d0c`) & Toggle Warm Cream Light (`#faf9f5`):** Aplikasi dibuka pada **Dark Mode** (`#0e0d0c` / `#161514` / `#0b0a09`) dan menyediakan **ThemeToggle** di navbar mengambang maupun topbar portal untuk beralih secara instan (tanpa transisi warna perantara yang merusak kontras) ke **Warm Cream Light** (`#faf9f5` / `#f5f0e8` / `#efe9de`). Preferensi tema disimpan lokal di browser (`localStorage`).
- **Aksen Coral Bercahaya (`#d96a43` / `#f07c56`) & Emerald Status (`#4ade80` / `#166534`):** Memberi *brand voltage* pada CTA utama, garis fokus, dropzone neon coral, dan status validasi on-chain. Pada kanvas cream terang, teks aksen inline memakai `#b84a27` dan emerald memakai `#166534` agar seluruh pasangan teks lolos AA (`>= 4.5:1`).
- **Tipografi Editorial Serif + Monospace Kriptografis:** Judul utama memakai **Newsreader** skala besar (`64px` / `48px` / `36px` / `28px`, weight `400`, *negative tracking*) dipadukan **Inter** (`16px` / `14px`) untuk isi dan **JetBrains Mono** (`tabular-nums`) untuk hash `SHA-256`, nomor blok, serta kode Solidity.
- **Aset Visual 3D Terbingkai Dark-Obsidian (`web/public/images/`):** Delapan aset gambar dioptimalkan di `web/public/images/` (`certiproof-logo.png`, `hero-verification-3d.jpg`, `workbench-upload-icon.png`, `sample-certificate.jpg`, `feature-*.jpg`, `callout-banner-bg.jpg`). Gambar 3D berlatar gelap dibingkai di dalam panel `#0b0a09` / `#161514` agar menyatu rapi di Dark Mode maupun Light Mode.

## 2. Color Palette & Roles

Seluruh pasangan teks dan latar wajib memenuhi baseline **WCAG 2.2 Level AA** (`>= 4.5:1` untuk teks normal, `>= 3:1` untuk teks besar dan komponen UI aktif).

### Token Permukaan, Teks & Coral

| Peran Token | Dark Mode (Default) | Light Mode | Peran & Penjaga Kontras AA |
| :--- | :--- | :--- | :--- |
| `{colors.bg}` | `#0e0d0c` | `#faf9f5` | Kanvas halaman utama & input field |
| `{colors.surface-soft}` | `#131210` | `#f5f0e8` | Latar dropzone, sidebar portal, pita pemisah lembut |
| `{colors.surface}` | `#161514` | `#efe9de` | Kartu fitur, kartu hasil verifikasi, form penerbitan |
| `{colors.surface-strong}` | `#201e1b` | `#e8e0d2` | Tab/navigasi aktif pada permukaan dasar |
| `{colors.surface-dark}` | `#0b0a09` | `#0b0a09` | Proof Inspector kriptografis, Solidity editor, dark-frame 3D, footer |
| `{colors.surface-dark-soft}` | `#12110f` | `#12110f` | Blok hash `SHA-256` / baris status di dalam Proof Inspector & editor |
| `{colors.text}` | `#faf9f5` | `#141413` | Judul editorial, nilai sertifikat, label aktif |
| `{colors.body}` | `#d4d0c7` | `#3d3d3a` | Teks paragraf, deskripsi langkah, isi tabel |
| `{colors.muted}` | `#a09d96` | `#5c5a54` | Subjudul, metadata sekunder, caption |
| `{colors.border}` | `#2e2b27` | `#e6dfd8` | Garis batas 1px halus antar panel & baris tabel |
| `{colors.primary}` | `#d96a43` | `#d96a43` | Latar CTA primer, glow dropzone, highlight aksen |
| `{colors.primary-hover}` | `#f07c56` | `#f07c56` | State hover CTA primer |
| `{colors.on-primary}` | `#141413` | `#141413` | Teks di atas `#d96a43` / `#f07c56` agar rasio kontras tetap `> 5.3:1` AA |
| `{colors.primary-active}` | `#c25732` | `#b84a27` | State tekan CTA; teks aksen inline AA pada Light Mode (`accent`) |
| `{colors.success}` | `#4ade80` | `#166534` | Sinyal on-chain aktif & status `VALID` (`#166534` lolos `>= 5.9:1` pada Light surface) |

### Semantic Status & Domain Signals

Aturan keras: status tidak boleh dikomunikasikan melalui warna saja — setiap badge wajib menyertakan **ikon `lucide-react` + label teks literal**.

| Status / Sinyal | Ikon `lucide-react` | Dark Mode (`text` / `soft`) | Light Mode (`text` / `soft`) |
| :--- | :--- | :--- | :--- |
| **VALID** | `ShieldCheck` | `#5db872` / `#1a2b1e` | `#2f7a44` / `#edf6ef` |
| **REVOKED / Error** | `ShieldAlert` / `XCircle` | `#e06c6c` / `#311b1b` | `#b33636` / `#fbeeee` |
| **EXPIRED / Warning** | `ClockAlert` | `#e8a55a` / `#2d2414` | `#8a6200` / `#fdf6e7` |
| **NOT_FOUND / Neutral** | `FileQuestion` | `#a09d96` / `#252320` | `#5c5a54` / `#efe9de` |
| **Info / Crypto Signal** (`info`) | `Info` / `Shield` | `#5db8a6` *(alias `accent-teal`)* | `#2d7d6e` *(alias `accent-teal`)* |

## 3. Typography Rules

Seluruh font dibundel lokal melalui `@fontsource/newsreader`, `@fontsource/inter`, dan `@fontsource/jetbrains-mono` (tanpa request font eksternal):

- **Display Serif (`{typography.display}`):** `Newsreader` (hanya weight `400` dan `500`, **jangan pernah `700`**) dengan *negative letter-spacing* wajib pada seluruh judul display:
  - `display-xl`: `64px` (mobile `36px`), line-height `1.05`, tracking `-0.025em` — Hero headline utama.
  - `display-lg`: `48px` (mobile `32px`), line-height `1.1`, tracking `-0.02em` — Judul section band (`#workbench`, fitur, arsitektur).
  - `display-md`: `36px` (mobile `26px`), line-height `1.15`, tracking `-0.015em` — Judul kartu hasil sertifikat & sub-band.
  - `display-sm`: `28px` (mobile `22px`), line-height `1.2`, tracking `-0.01em` — Headline callout coral & nama panel utama.
- **UI & Body Sans (`{typography.sans}`):** `Inter` (`16px` `body-md` untuk narasi editorial, `14px` `body-sm` untuk tabel & footer, `500` untuk label/nav/tombol).
- **Cryptographic Monospace (`{typography.mono}`):** `JetBrains Mono` dengan `font-variant-numeric: tabular-nums` wajib untuk `bytes32` hash `SHA-256`, alamat wallet (`0x...`), `certificateId`, `blockNumber`, dan `txHash`.

## 4. Component Stylings

Seluruh komponen dibangun di atas primitif **`shadcn/ui` (`new-york`, unified `radix-ui`, `web/components.json` + `web/src/lib/utils.ts`) + Tailwind CSS v4**.

### Dual-Shell Navigation Chrome

1. **Public Editorial Shell (`/`, `/verify`):**
   - Floating Translucent Pill Navbar (`max-w-7xl`, `mt-4`, `rounded-full`, `backdrop-blur-md`):
     - Kiri: `BrandMark` (logo emblem `certiproof-logo.png` + wordmark `Newsreader`).
     - Tengah (`>= 768px` / `md:flex`): 4 tautan jangkar ringan `Verifikasi` (`#workbench`), `Cara Kerja` (`#cara-kerja`), `Arsitektur` (`#arsitektur`), `Keamanan` (`#keamanan`), serta mobile `Sheet` drawer pada `< md`.
     - Kanan: **Network Pill** (read-only dari `PublicGateway`, `xl:inline-flex` di navbar + fallback badge di Hero), **ThemeToggle** (`44×44px`), dan CTA **Buka Portal Issuer** (`/issuer`). **Dilarang** menampilkan tombol *Connect Wallet* maupun tautan *Super Admin* di header atau footer halaman publik.
2. **Portal Workspace Shell (`/issuer`, `/admin`):**
   - Full-width app shell dengan topbar sticky `64px` (`100%` lebar) berisi `BrandMark` sejajar sidebar, **Network Pill**, **Role Badge** (`Belum Terhubung` / `Tidak Terdaftar` / `Authorized Issuer` / `Calon Owner` / `Owner` / `Owner · Authorized Issuer`), **ThemeToggle**, dan **Wallet Pill** EIP-6963; area kerja `<main>` terpusat `max-w-[1120px]`.
   - **Visibilitas Sidebar & Menu Berbasis Role & Jaringan Valid:**
     - *Belum terhubung*, *salah jaringan*, atau *wallet tidak terdaftar*: **Sidebar kiri (`288px`) dan drawer seluler disembunyikan total**; dashboard diblokir oleh `WalletGuard` dan topbar hanya menampilkan identitas jaringan, badge status (`Belum Terhubung` / `Tidak Terdaftar`), serta aksi koneksi / pindah jaringan.
     - *Authorized Issuer valid* (`isIssuer` di jaringan target): hanya menampilkan grup **Portal Issuer** (`Terbitkan Sertifikat`, `Riwayat Saya`); grup **Super Admin** tidak ditampilkan.
     - *Calon Owner valid* (`isPendingOwner && !isOwner` di jaringan target): hanya menampilkan grup **Super Admin** dengan satu opsi **Terima Ownership** (`/admin?tab=ownership`); tab/menu `Kelola Issuer`, `Audit Semua Sertifikat`, serta `Riwayat Upgrade Kontrak UUPS` disembunyikan total.
     - *Owner aktif valid* (`isOwner` di jaringan target): menampilkan grup **Super Admin** penuh (`Kelola Issuer`, `Transfer Ownership`, `Audit Semua Sertifikat`), dan grup **Portal Issuer** hanya jika juga terdaftar `isIssuer`.
     - Di desktop (`>= 1024px`), tab switcher duplikat di `<main>` disembunyikan (`lg:hidden`) karena navigasi ditangani sidebar.

### Wireframe Halaman Publik (`/`, `/verify`)

```text
+---------------------------------------------------------------------------------------------------+
|  (*) CertiProof     Verifikasi · Cara Kerja · Arsitektur · Keamanan   [Net] [Theme] [Portal ->]   |
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|  1. HERO 6/6 CRYPTOGRAPHIC (max-w-1200px, py-12/20)                                               |
|  [6 cols: Badge + Newsreader 64px + Live On-Chain Stats Pill + CTA]  [6 cols: 3D Floating Card]   |
|                                                                                                   |
+---------------------------------------------------------------------------------------------------+
|  2. BAND WORKBENCH (#workbench, max-w-1200px)                                                     |
|  [Tabs: File Sertifikat (PDF, PNG, JPG) | Certificate ID & Scan QR]                               |
|  [Dropzone Neon Coral + Sample Certificate Preview & Simulasi Demo Fallback terlabel]             |
|  --> Saat hasil tersedia: 12-col Grid (7 cols CertificateResultCard | 5 cols ProofInspector Dark)  |
+---------------------------------------------------------------------------------------------------+
|  3. BAND 3-UP FEATURE CARDS (#cara-kerja, 3D dark-framed cards, gap-6)                            |
|  [1. 100% Hash Lokal di Browser]  [2. Registry Imutabel UUPS Proxy]  [3. QR Instan & Explorer]    |
+---------------------------------------------------------------------------------------------------+
|  4. BAND SMART CONTRACT SHOWCASE (#arsitektur, surface-dark, Header atas + 5/7 aligned grid)     |
|  [Header: Alur Verifikasi Kriptografis]                                                          |
|  [Kiri 5-col: Alur 4-Tahap garis coral + box akhir emerald] [Kanan 7-col: Solidity Editor + Copy]  |
+---------------------------------------------------------------------------------------------------+
|  5. BAND CALLOUT BANNER (callout-banner-bg.jpg + coral-to-dark scrim)                             |
|  [Headline "Ingin Menerbitkan Sertifikat Digital?" + Frosted Glass Button "Buka Portal Issuer ->"]|
+---------------------------------------------------------------------------------------------------+
|  6. WEB3 FOOTER (#keamanan, #0b0a09 + Badges Solidity/Ethereum/SHA-256 + Disclaimer Blockchain)   |
+---------------------------------------------------------------------------------------------------+
```

### Komponen Inti & Aturan Motion Language

- **Motion Engine (`motion/react` `LazyMotion` + CSS + `tw-animate-css`):**
  - Gunakan `LazyMotion` (`domAnimation`) + `MotionConfig reducedMotion="user"` di `__root.tsx` agar bundle motion ringan dan patuh `prefers-reduced-motion`.
  - Konten *above-the-fold* (Hero) dan blok terungkap (`RevealSection`) menjaga `opacity: 1` tanpa `opacity: 0` awal yang menghambat LCP atau memicu rasio kontras semu saat audit.
  - Gunakan **satu** animasi masuk tunggal (`animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ease-out`) pada hasil verifikasi dan panel tab; hindari `transition-colors` pada pembungkus latar saat toggle tema (pakai `ThemeToggle` synchronous transition-lock di `applyThemeMode` agar tema berpindah tanpa frame abu-abu perantara).
  - **Tactile Feedback:** Tombol memakai `active:scale-[0.98] transition-all duration-150`; area `FileDropzone` interaktif penuh dengan ikon `workbench-upload-icon.png`, border dashed neon coral, progress bar hashing lokal, dan kartu uji sertifikat sampel (`sample-certificate.jpg`) dengan penanda eksplisit `[Simulasi Demo]` bila data on-chain belum tersedia.
  - **Loading Stabil (`CLS = 0`):** Gunakan `Skeleton` proporsional saat `rpc-loading` atau `tx-confirming`.
  - **Reduced Motion Global:** Hormati `@media (prefers-reduced-motion: reduce)` dengan mematikan durasi animasi/transisi dekoratif secara global sambil menjaga indikator status & `aria-busy` tetap jelas.
- **Cryptographic Proof Inspector & QR Code:**
  - `ProofInspector` selalu berada di permukaan gelap (`#141311` / `#181715`) dengan blok kode `#1b1a17` / `#1f1e1b`, tombol `Salin Hash`, tautan Block Explorer, dan lookup TX on-demand `Cari Bukti TX (getLogs)`.
  - `QrCodeViewer` **wajib** merender SVG di atas latar putih murni `#ffffff` (`bg-[#ffffff]`) dengan *quiet zone* minimal `16px` (`p-4`) baik pada **Dark Mode** maupun **Light Mode** agar kamera ponsel tetap memindai andal.

### Kontrak 4+ State UI

Setiap alur asinkron wajib menampilkan 4 state eksplisit:
1. **Initial / Empty:** Dropzone siap pakai penuh klik atau contoh input Certificate ID (`1` / `#1`).
2. **Loading (`hashing-local` vs `rpc-loading` vs `tx-confirming`):** Pesan fase spesifik + `Skeleton` stabil + tombol `aria-busy="true"` terkunci.
3. **Error / Rejected / Wrong Network:** `ErrorBanner` dengan penyebab spesifik + tombol `Coba Lagi` / `Pindah Jaringan` tanpa menghapus input user.
4. **Success:** Status lengkap (`VALID` / `REVOKED` / `EXPIRED` / `NOT_FOUND`) + `ProofInspector` gelap.

## 5. Layout Principles

- **Skala Lebar Kontainer:** Area publik `max-w-[1200px]` terpusat; Portal Workspace memakai app-shell penuh (sidebar `288px` menempel kiri + konten `<main>` terpusat `max-w-[1120px]`).
- **Ritme Vertikal Editorial:** Jarak antar band publik `py-16 lg:py-24` (`64px–96px`), memberi napas seimbang ala Claude Editorial. Jarak internal di dalam workbench & form portal tetap terstruktur `24px–32px`.
- **Tanpa Kotak Berlapis (*No Nested Card-in-Card*):** Hindari menaruh kartu berborder di dalam kartu berborder lain dengan warna bolak-balik. Pisahkan sub-bagian memakai garis tipis `border-border/70` atau variasi transparansi (`bg-surface/50` vs `bg-surface-soft`).
- **Deep-Link QR (`?id=`) & Scroll Stability:** Saat halaman dimuat awal dengan query `?id=`, sistem otomatis memilih tab `Certificate ID & Scan QR` dan menggulir halus ke `#workbench` sekali saja. Seluruh perubahan URL search saat pindah tab/submit/reset (`navigate({ search, replace: true, resetScroll: false })`) wajib mempertahankan posisi scroll pengguna agar tidak melompat kembali ke Hero.

## 6. Depth & Elevation

Mengikuti prinsip **Color-Block First, Layered Transparency, Shadow Minimal**:
- **Level 0 (Kanvas):** `{colors.bg}` (`#0e0d0c` Dark / `#faf9f5` Light), tanpa bayangan.
- **Level 1 (Permukaan Interaktif):** `{colors.surface-soft}` / `bg-surface/60` + `1px solid border-border` (hover menuju `border-primary/50` & `bg-surface/90`).
- **Level 2 (Kartu Fitur & Showcase):** `{colors.surface}` atau `{colors.surface-dark}` dengan kontras blok warna bersih.
- **Level 3 (Modal / Sheet):** Dialog konfirmasi destruktif & mobile drawer dengan `border-border` dan bayangan halus `0 12px 32px rgba(0, 0, 0, 0.28)`.

## 7. Do's and Don'ts

### Do
- Buka aplikasi pada Deep Cryptographic Dark (`#0e0d0c`) sebagai default dengan `ThemeToggle` mudah dijangkau ke Warm Cream (`#faf9f5`).
- Gunakan `#d96a43` / `#f07c56` dengan teks `#141413` pada tombol coral primer agar tetap lolos WCAG 2.2 AA di kedua tema.
- Pastikan seluruh area `FileDropzone` interaktif (klik, seret, keyboard native) tanpa membungkusnya di dalam dua kotak berborder bertumpuk.
- Jaga quiet zone QR `#ffffff` (`p-4`) di Dark maupun Light mode.

### Don't (Negative Constraints)
- **Jangan** menampilkan tombol atau modal *Connect Wallet* di halaman verifikasi publik (`/`, `/verify`).
- **Jangan** membuat *nested box-in-box* atau menumpuk banner berborder tebal sebelah kiri (`border-l-4` di atas `rounded-lg`) maupun kotak alert berwarna bertumpuk di dalam kartu hasil — pisahkan catatan ruang lingkup memakai strip garis tipis (`border-y`) dan gunakan border `1px` seragam dengan badge ikon rapi untuk panel status `REVOKED`/`EXPIRED`/`Error`.
- **Jangan** menumpuk animasi `grid-rows-[0fr->1fr]` dengan keyframe di dalam `overflow-hidden`.
- **Jangan** menebalkan `Newsreader` hingga `font-weight: 700`.
- **Jangan** memakai warna `#d96a43` atau `#4ade80` sebagai teks kecil di kanvas cream terang (`#faf9f5`) tanpa penggelapan AA ke `#b84a27` (coral teks) dan `#166534` (emerald teks).
- **Jangan** menyamakan tampilan hasil `ID/QR` dengan `File` tanpa keterangan pembeda semantik.
- **Jangan** menampilkan data simulasi sampel (`sample-certificate.jpg`) atau mock blockchain sebagai transaksi on-chain produksi.

## 8. Responsive Behavior & Breakpoints

| Breakpoint | Rentang Lebar | Adaptasi Tata Letak |
| :--- | :--- | :--- |
| **Mobile** | `< 768px` | Header ringkas adaptif (sembunyikan anchor link tengah, tampilkan `BrandMark` + `ThemeToggle` + CTA/Sheet; portal header `flex-wrap` + tombol putus wallet ikon `< sm` & `TabsList` `overflow-x-auto` agar bebas overflow); Hero `6/6` bertumpuk 1 kolom (`36px` display); hasil verifikasi + `ProofInspector` bertumpuk; tombol aksi lebar `100%`; minimal sentuh `44 × 44px`. |
| **Tablet** | `768px – 1023px` | Hero & Workbench 1–2 kolom adaptif; 3-up feature cards menjadi 2 kolom; sidebar portal via `Sheet` drawer. |
| **Desktop** | `1024px – 1439px` | Hero `6/6`, Workbench `1200px`, hasil `7/5` lega, 3-up feature cards `3` kolom, sidebar portal tetap `288px` menempel kiri + tab duplikat tersembunyi (`lg:hidden`). |
| **Wide** | `>= 1440px` | Publik tetap terkunci `1200px`; Portal mempertahankan sidebar kiri `288px` dan konten `<main>` terpusat `1120px` tanpa mengambang di tengah. |

## 9. Agent Prompt Guide

Saat mengimplementasikan atau mengulas UI CertiProof:
1. **Patuhi Batas Spesifikasi:** Aturan bisnis ada di [PRD.md](./PRD.md), arsitektur/port di [ARCHITECTURE.md](./ARCHITECTURE.md), token/visual/motion di dokumen ini.
2. **Mapping ke Tailwind v4 (`web/src/styles.css`):** Petakan `:root` (Light) dan `.dark` (Default Dark) ke `@theme inline` sehingga seluruh komponen (`PublicShell`, `PortalShell`, `VerificationWorkbench`, `ui/*`) memakai token semantik tanpa *hardcode* hex acak (kecuali quiet zone QR `#ffffff`).
3. **Verifikasi Wajib:** Uji rute (`/`, `/verify`, `/issuer`, `/admin`) pada **Dark Mode** & **Light Mode**, lebar `375px` / `768px` / `1280px`, navigasi keyboard penuh, `prefers-reduced-motion`, 4 state UI, dan 4 status sertifikat.
