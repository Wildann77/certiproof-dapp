# TASK.md

> Anchored to [PRD.md](./PRD.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [DESIGN.md](./DESIGN.md) | [AGENTS.md](./AGENTS.md)
> Workflow: Complete 1 task -> run verification -> mark `[x]` -> proceed.
> Strategi Verifikasi: **Strict Gate per Task + Full Gate di Akhir Fase**, dengan **Selective TDD (Test-First)** pada modul berisiko tinggi (aturan Smart Contract/UUPS, Document Hasher, dan Gateway pure logic).

## Phase 1: Setup & Environment
> Ref: [ARCHITECTURE.md](./ARCHITECTURE.md#1-solution-strategy--locked-tech-stack), [ARCHITECTURE.md](./ARCHITECTURE.md#3-building-block-view--repository-codemap), [ARCHITECTURE.md](./ARCHITECTURE.md#6-deployment-view--environment-policy), [ARCHITECTURE.md](./ARCHITECTURE.md#7-crosscutting-concepts)

- [x] T001 Inisialisasi workspace Foundry & konfigurasi OpenZeppelin Upgradeable di `contracts/foundry.toml` — Verify: `cd contracts && forge build && forge fmt --check`
  - Scope: Scaffold `contracts/` (`--empty`, root `.git` + `.gitmodules`), pasang `forge-std` (`v1.17.0`), `openzeppelin-contracts-upgradeable` (`v5.7.0`) & `openzeppelin-foundry-upgrades` (`v0.4.4`), serta aktifkan `solc = "0.8.28"`, `evm_version = "cancun"`, `optimizer = true` (`200`), `ffi`, `ast`, `build_info`, `extra_output = ["storageLayout"]`, dan `remappings` di `contracts/foundry.toml`.
- [x] T002 [P] Inisialisasi workspace web Bun + TanStack Start SPA + Vite 8 + Tailwind v4 + shadcn/ui di `web/package.json`, `web/vite.config.ts`, `web/tsconfig.json`, `web/components.json` — Verify: `bun install --cwd web && cd web && bunx tsc --noEmit && bun run build`
  - Scope: Pasang dependensi terkunci (`@tanstack/react-start`, Vite 8 port `5173`, React 19, TypeScript `^7.0.2`, Tailwind v4, `shadcn/ui` `new-york` + unified `radix-ui`, `@fontsource/{inter,newsreader,jetbrains-mono}`, Viem/Wagmi v2, TanStack Query, `qrcode.react`, `lucide-react`), siapkan `web/src/lib/utils.ts` dan stub minimal SPA shell (`router.tsx`, `routes/__root.tsx`, `routes/index.tsx`, `styles.css`), serta atur urutan plugin Vite (`tanstackStart` SPA → `viteReact` → `tailwindcss`) dan `rolldownOptions` chunking.
- [x] T003 [P] Konfigurasi environment template, kontrak tipe env, linter, formatter, boundary check & test runner di `.env.example`, `.gitignore`, `web/src/vite-env.d.ts`, `web/biome.json`, `web/vitest.config.ts`, `web/playwright.config.ts` — Verify: `cd web && bunx biome check . && bunx tsc --noEmit`
  - Scope: Tetapkan placeholder variabel `VITE_*` & deployment tanpa rahasia, deklarasi `ImportMetaEnv`, aturan lint/format Biome termasuk larangan impor `ARCHITECTURE.md §4`, serta harness Vitest + Playwright (mengarah ke Vite port `5173`).
- [x] T004 Phase 1 Gate: Verifikasi awal toolchain kontrak & web — Verify: `cd contracts && forge build && forge fmt --check && cd ../web && bun run build && bunx tsc --noEmit && bunx biome check .`
  - Scope: Pastikan kedua workspace (`contracts/` dan `web/`) terkompilasi bersih tanpa warning konfigurasi sebelum masuk tahap implementasi inti.

## Phase 2: Smart Contract UUPS Core & Tests *(Blocking Prerequisite, Selective TDD)*
> Ref: [PRD.md](./PRD.md#implementation-decisions), [PRD.md](./PRD.md#testing-decisions), [PRD.md](./PRD.md#logic-aplikasi), [ARCHITECTURE.md](./ARCHITECTURE.md#5-runtime-view-core-data-flows--state-ownership)
> Gate: Seluruh task dan verifikasi Phase 2 wajib lulus hijau sebelum memulai User Story Phase 3+.

- [x] T005 Definisikan interface ABI publik, struct, enum status, custom errors & events di `contracts/src/interfaces/ICertificateRegistry.sol` — Verify: `cd contracts && forge build && forge fmt --check`
  - Scope: Kunci kontrak antarmuka `ICertificateRegistry` (administrasi peran, ownership 2-tahap, siklus hidup sertifikat, event terindeks, dan batas input) sebagai *single source of truth* ABI.
- [x] T006 **[TDD — Test First]** Tulis suite pengujian unit, fuzz & invariant untuk aturan inti V1 di `contracts/test/CertificateRegistry.t.sol` — Verify: `cd contracts && forge test --match-path test/CertificateRegistry.t.sol` *(ekspektasi: gagal merah sebelum implementasi T007)*
  - Scope: Tulis test perilaku eksternal untuk kontrol akses (`Owner` vs `Issuer`), 2-step ownership, validasi input & batas byte, anti-duplikasi hash, state machine (`NOT_FOUND` → `REVOKED` → `EXPIRED` → `VALID`), pencabutan, audit events, Init Lock, dan fuzzing dasar.
- [x] T007 Implementasi Smart Contract UUPS V1 di `contracts/src/CertificateRegistry.sol` — Verify: `cd contracts && forge test --ffi --match-path test/CertificateRegistry.t.sol && forge fmt --check`
  - Scope: Implementasikan kontrak V1 (Initializable, Ownable2StepUpgradeable, UUPSUpgradeable via `CertificateRegistryBase`) hingga seluruh test T006 lulus hijau.
  - [x] Kunci constructor dengan `_disableInitializers()`, terapkan `initialize(initialOwner)` dan `_authorizeUpgrade` (`onlyOwner`).
  - [x] Implementasikan `grantIssuer`, `revokeIssuer`, `isIssuer`, `issueCertificate`, `revokeCertificate`, `verifyByHash`, dan `verifyById` sesuai `PRD.md#logic-aplikasi`.
- [x] T008 Buat skrip deployment UUPS Proxy & dry-run lokal di `contracts/script/Deploy.s.sol` — Verify: `cd contracts && forge script script/Deploy.s.sol --ffi`
  - Scope: Deploy `ERC1967Proxy` + V1 + inisialisasi atomik via `Upgrades.deployUUPSProxy`, lalu cetak alamat Proxy & nomor blok deployment untuk konfigurasi web.
- [x] T009 **[TDD — Test First]** Tulis suite pengujian upgrade UUPS V1 → V2 & kompatibilitas storage layout di `contracts/test/CertificateRegistryUpgrade.t.sol` — Verify: `cd contracts && forge test --ffi --match-path test/CertificateRegistryUpgrade.t.sol` *(ekspektasi: gagal merah sebelum implementasi T010)*
  - Scope: Tulis test otorisasi upgrade (non-owner & Issuer gagal, hanya `Owner` berhasil), preservasi state sertifikat/`certificateId`/status Issuer, dan validasi storage layout `Upgrades.validateUpgrade`.
- [x] T010 Implementasi kandidat V2 & skrip upgrade UUPS di `contracts/src/CertificateRegistryV2.sol`, `contracts/src/abstract/CertificateRegistryBase.sol`, `contracts/script/Upgrade.s.sol` — Verify: `cd contracts && forge test --ffi --match-path test/CertificateRegistryUpgrade.t.sol && forge fmt --check`
  - Scope: Ekstrak logika & storage ERC-7201 bersama ke `CertificateRegistryBase.sol` (DRY), tambahkan `@custom:oz-upgrades-from CertificateRegistry` + `version()` pada V2 (pertahankan `@custom:storage-location erc7201:certiproof.storage.CertificateRegistry`) dan skrip `Upgrades.upgradeProxy` hingga seluruh test T009 lulus hijau.
- [x] T011 Phase 2 Gate: Verifikasi penuh Smart Contract & keamanan statis — Verify: `cd contracts && forge test --ffi && forge fmt --check` *(opsional: `slither .`)*
  - Scope: Pastikan seluruh unit, fuzz, invariant, dan UUPS upgrade test hijau serta bebas pelanggaran format/keamanan dasar.

## Phase 3: ABI Sync & Client Core — Hasher & Gateway *(Selective TDD)*
> Ref: [PRD.md](./PRD.md#implementation-decisions), [PRD.md](./PRD.md#testing-decisions), [ARCHITECTURE.md](./ARCHITECTURE.md#4-module-boundaries--dependency-invariants), [ARCHITECTURE.md](./ARCHITECTURE.md#5-runtime-view-core-data-flows--state-ownership)

- [x] T012 Bangun pipeline sinkronisasi ABI otomatis dari artefak Foundry di `web/scripts/sync-abi.ts`, `web/src/lib/gateway/abi/` — Verify: `bun run --cwd web sync:abi && cd web && bunx tsc --noEmit`
  - Scope: Baca `contracts/out/CertificateRegistry.sol/CertificateRegistry.json` dan hasilkan modul konstanta TypeScript `as const` otomatis (tanpa edit manual).
- [x] T013 [P] **[TDD — Test First]** Tulis unit test untuk Client-Side Document Hasher di `web/tests/unit/hasher.test.ts` — Verify: `cd web && bunx vitest run tests/unit/hasher.test.ts` *(ekspektasi: gagal merah sebelum implementasi T014)*
  - Scope: Uji determinisme SHA-256 (`bytes32`), sensitivitas perubahan 1 byte, validasi tipe PDF/PNG/JPG, penolakan file `> 10 MB`/format ilegal, dan penanganan error pembacaan/Web Crypto.
- [x] T014 Implementasi modul murni Client-Side Document Hasher di `web/src/lib/hasher/index.ts` — Verify: `cd web && bunx vitest run tests/unit/hasher.test.ts && bunx biome check src/lib/hasher`
  - Scope: Implementasikan validasi file dan komputasi `crypto.subtle.digest('SHA-256', ...)` berbasis Browser API murni tanpa impor `react`/`wagmi`/`viem` hingga T013 hijau.
- [x] T015 [P] **[TDD — Test First]** Tulis unit test untuk Query Keys, Error Mapper & Chunked Log Range di `web/tests/unit/gateway.test.ts` — Verify: `cd web && bunx vitest run tests/unit/gateway.test.ts` *(ekspektasi: gagal merah sebelum implementasi T016–T017)*
  - Scope: Uji serialisasi `BigInt` & isolasi cache pada `queryKeys.ts`, pemetaan error RPC/wallet/revert (`4001`, wrong chain, insufficient funds) di `errors.ts`, dan pemecahan rentang blok `getLogs` (`5.000–10.000` blok).
- [x] T016 Implementasi Domain Ports, Query Key Factory & Typed Error Mapper di `web/src/lib/gateway/ports.ts`, `web/src/lib/gateway/queryKeys.ts`, `web/src/lib/gateway/errors.ts` — Verify: `cd web && bunx vitest run tests/unit/gateway.test.ts && bunx tsc --noEmit`
  - Scope: Definisikan kontrak DTO domain, hierarki key `['certiproof', chainId, proxyAddress, ...]`, dan normalisasi seluruh error transport/revert ke typed domain errors.
- [x] T017 Implementasi Wagmi/Viem Public Read Client, Wallet Write Client & Chunked Event Reader di `web/src/lib/gateway/config.ts`, `web/src/lib/gateway/client.ts`, `web/src/lib/gateway/logs.ts`, `web/src/lib/gateway/index.ts` — Verify: `cd web && bunx vitest run tests/unit/gateway.test.ts && bunx tsc --noEmit`
  - Scope: Isolasi Public Read Client (zero-wallet) vs Wallet Write Client (EIP-6963, validasi `chainId` `31337`/`11155111`), chunked `getLogs` dari `VITE_DEPLOY_BLOCK`, batching status (`Multicall3` Sepolia + fallback Anvil), dukungan `AbortSignal`, dan barrel `index.ts` tanpa ekspos ABI mentah.
- [x] T018 Phase 3 Gate: Verifikasi penuh modul inti klien & batas dependensi — Verify: `cd web && bunx vitest run && bunx tsc --noEmit && bunx biome check .`
  - Scope: Pastikan seluruh unit test `hasher/` & `gateway/` hijau serta tidak ada pelanggaran batas impor `ARCHITECTURE.md §4`.

## Phase 4: Design System & Dual-Shell UI Foundation
> Ref: [DESIGN.md](./DESIGN.md#1-visual-theme--atmosphere), [DESIGN.md](./DESIGN.md#2-color-palette--roles), [DESIGN.md](./DESIGN.md#3-typography-rules), [DESIGN.md](./DESIGN.md#4-component-stylings)

- [x] T019 Petakan token YAML `DESIGN.md` ke Tailwind CSS v4, muat bundel `@fontsource` & pasang primitif shadcn/ui (`radix-ui`) di `web/src/styles.css`, `web/src/components/ui/` — Verify: `bun run --cwd web build && cd web && bunx biome check src/styles.css src/components/ui`
  - Scope: Perluas stub `web/src/styles.css` dengan pemetaan token warna, tipografi (`tabular-nums`), dan radius dari YAML `DESIGN.md` ke `@theme` CSS, muat bundel font `@fontsource/{inter,newsreader,jetbrains-mono}`, dan pasang primitif `shadcn/ui` (Button, Card, Tabs, Dialog, Input, Checkbox, Badge, Sheet, Label).
- [x] T020 [P] Bangun komponen inti domain reusable di `web/src/components/` — Verify: `cd web && bunx vitest run tests/unit/components.test.tsx && bunx tsc --noEmit`
  - Scope: Buat komponen bersama berikut sesuai unit test 4-state UI dan standar target sentuh `DESIGN.md §8`:
  - [x] `StatusBadge.tsx` (ikon `lucide-react` + label literal untuk `VALID`, `REVOKED`, `EXPIRED`, `NOT_FOUND`).
  - [x] `FileDropzone.tsx` (drag-and-drop + keyboard native, badge jaminan proses lokal sesuai `DESIGN.md §4`).
  - [x] `ProofInspector.tsx` (surface gelap Proof Inspector `DESIGN.md §4`, hash `SHA-256`, tombol salin, tautan Block Explorer).
  - [x] `QrCodeViewer.tsx` (`React.lazy` `qrcode.react`, quiet zone sesuai `DESIGN.md §4`, unduh SVG/PNG & salin tautan).
  - [x] `TxStepper.tsx` & `ErrorBanner.tsx` (4 fase transaksi & aksi pemulihan non-destruktif).
- [x] T021 Bangun Dual-Shell layout, TanStack Router root & provider boundary di `web/src/router.tsx`, `web/src/routes/__root.tsx`, `web/src/lib/gateway/provider.tsx`, `web/src/components/layout/PublicShell.tsx`, `web/src/components/layout/PortalShell.tsx` — Verify: `bun run --cwd web build && cd web && bunx tsc --noEmit`
  - Scope: Kembangkan stub T002 (`router.tsx`, `routes/__root.tsx`) dengan `QueryClientProvider` (tiered defaults, `refetchOnWindowFocus: false`) dan `useQueryErrorResetBoundary`, isolasi `WagmiProvider` dalam `GatewayWalletProvider` (`lib/gateway/provider.tsx`) dengan konfigurasi env lazy agar rute publik tetap zero-wallet, Public Header/Footer tanpa tombol Connect Wallet, serta Portal Sidebar/Topbar prop-driven (Network Pill, Role Badge, Wallet Pill EIP-6963, Mobile Sheet).
- [x] T022 Phase 4 Gate: Verifikasi fondasi UI, routing & boundary check — Verify: `cd web && bunx vitest run && bunx tsc --noEmit && bunx biome check . && bun run build`
  - Scope: Pastikan kompilasi `routeTree.gen.ts`, komponen bersama, dan Dual-Shell bersih tanpa impor terlarang.

## Phase 5: Public Verification Portal (`/`, `/verify`)
> Ref: [PRD.md](./PRD.md#user-stories) (US 21–31), [PRD.md](./PRD.md#logic-aplikasi), [ARCHITECTURE.md](./ARCHITECTURE.md#5-runtime-view-core-data-flows--state-ownership), [DESIGN.md](./DESIGN.md#4-component-stylings)

- [x] T023 Implementasi domain hooks & query options verifikasi publik di `web/src/features/verify/useVerifyCertificate.ts` — Verify: `cd web && bunx vitest run tests/unit/verify.test.tsx && bunx tsc --noEmit`
  - Scope: Hubungkan `hasher/` + Gateway Public Read Client (`verifyByHash`, `verifyById`) via `queryOptions` (`staleTime` ~30 detik) tanpa dependensi Wallet serta pemisahan state `hashing-local` vs `rpc-loading`.
- [x] T024 Bangun Verification Workbench & Certificate Result Card di `web/src/features/verify/VerificationWorkbench.tsx`, `web/src/features/verify/CertificateResultCard.tsx` — Verify: `cd web && bunx vitest run tests/unit/verify.test.tsx && bunx biome check src/features/verify`
  - Scope: Sediakan tab `File Sertifikat` vs `Certificate ID / QR`, penjelas semantik pembeda integritas file vs catatan ID, kartu hasil `VALID`/`REVOKED` (alasan + waktu)/`EXPIRED`/`NOT_FOUND`, dan integrasi `ProofInspector` (termasuk prop opsional lookup TX on-demand).
- [x] T025 Hubungkan rute publik `/` & `/verify` dengan `validateSearch` URL state di `web/src/routes/index.tsx`, `web/src/routes/verify.tsx`, `web/src/features/verify/PublicVerifyPage.tsx` — Verify: `bun run --cwd web build && cd web && bunx vitest run tests/unit/verify.test.tsx`
  - Scope: Parsing & validasi runtime query `?id=<certificateId>` untuk pemindaian QR langsung, jaga rute publik tetap ringan (zero Wallet/Admin chunk via `lib/gateway/public.ts` & `wallet.ts` split), dan lengkapi tes integrasi 4 state & 4 status.
- [x] T026 Phase 5 Gate: Verifikasi fitur verifikasi publik — Verify: `cd web && bunx vitest run && bunx tsc --noEmit && bunx biome check .`
  - Scope: Pastikan seluruh alur verifikasi tanpa Wallet (file, ID, QR, error jaringan) lulus tes dan tidak mengimpor modul portal.

## Phase 5.5: Claude Editorial UI, Dark/Light Theme & Context Alignment
> Ref: [DESIGN.md](./DESIGN.md#1-visual-theme--atmosphere), [DESIGN.md](./DESIGN.md#4-component-stylings), [DESIGN.md](./DESIGN.md#5-layout-principles), [ARCHITECTURE.md](./ARCHITECTURE.md#5-runtime-view-core-data-flows--state-ownership)

- [x] T026a Sinkronisasi dokumen konteks (`DESIGN.md`, `ARCHITECTURE.md`, `AGENTS.md`, `PROMPT.md`, `TASK.md`) tanpa overlap — Verify: cek validitas tautan markdown dan batas tanggung jawab dokumen
  - Scope: Perbarui `DESIGN.md` (Claude Editorial `1200px`, Dark default `#181715` + toggle Light `#faf9f5`, Newsreader `64/48/36/28px`, Motion Language CSS + `tw-animate-css`), catat preferensi tema di `ARCHITECTURE.md §5`, dan daftarkan `shadcn-ui` di `AGENTS.md` + `PROMPT.md`.
- [x] T026b Upgrade fondasi theme Dark/Light, motion CSS & komponen bersama di `web/src/styles.css`, `web/src/routes/__root.tsx`, `web/src/components/` — Verify: `cd web && bunx vitest run tests/unit/components.test.tsx && bunx tsc --noEmit && bunx biome check .`
  - Scope: Petakan variabel `:root`/`.dark` + `@theme inline` + global `prefers-reduced-motion` di `styles.css`, tambah anti-FOUC bootstrap di `__root.tsx`, tambah `ThemeToggle` + `Skeleton`, rapikan `ui/{button,tabs,card}`, `FileDropzone` (full-area clickable + hover/drag halus), `ProofInspector`, `QrCodeViewer` (invariant `#ffffff`), `PublicShell` (`1200px`), dan `PortalShell` (`1280px` + `ThemeToggle`).
- [x] T026c Redesign halaman verifikasi publik (`/`, `/verify`) & perbarui unit tests di `web/src/features/verify/`, `web/tests/unit/` — Verify: `cd web && bunx vitest run && bunx tsc --noEmit && bunx biome check . && bun run build`
  - Scope: Terapkan alur 6-band Claude Editorial (`Hero 6/6` → `#workbench` bersih tanpa kotak bertumpuk → `3-up Feature Cards` → `Dark Showcase` → `Coral Callout` → `Dark Footer`), kunci `resetScroll: false` pada navigasi search `/` & `/verify`, hapus banner `border-l-4` bertumpuk di `CertificateResultCard`/`ErrorBanner`, hapus `ResultPanelSlot` double-animation, sinkronkan panel tab + skeleton loading (`CLS = 0`), dan tambah tes `ThemeToggle` + layout baru.

## Phase 6: Issuer & Super Admin Portals (`/issuer`, `/admin`)
> Ref: [PRD.md](./PRD.md#user-stories) (US 1–20, 30), [PRD.md](./PRD.md#logic-aplikasi), [ARCHITECTURE.md](./ARCHITECTURE.md#5-runtime-view-core-data-flows--state-ownership), [DESIGN.md](./DESIGN.md#4-component-stylings)

- [x] T027 [US7-9,30] Implementasi hooks otorisasi peran, koneksi Wallet & network guard di `web/src/components/wallet/WalletGuard.tsx`, `web/src/lib/gateway/useRoleStatus.ts` — Verify: `cd web && bunx vitest run tests/unit/portal-guards.test.tsx && bunx tsc --noEmit`
  - Scope: Deteksi `chainId` (`31337`/`11155111`) + tombol `Pindah Jaringan`, baca status `owner` & `isIssuer` (`staleTime` ~60 detik, terikat `connectedAddress`), dan tampilkan status peran akurat (`Owner`, `Authorized Issuer`, `Tidak Terotorisasi`).
- [x] T028 [US10-16] Implementasi logic & UI penerbitan sertifikat di `web/src/features/issuer/useIssueCertificate.ts`, `web/src/features/issuer/IssueCertificateForm.tsx` — Verify: `cd web && bunx vitest run tests/unit/issuer.test.tsx && bunx tsc --noEmit`
  - Scope: Alur pilih file → pratinjau SHA-256 → form metadata (`recipientName`, `courseTitle`, `issuerName`, `expiresAt` opsional) → Privacy Notice + checkbox wajib → pra-cek `verifyByHash` → TX `issueCertificate` + `TxStepper` → output ID, QR Code, tautan verifikasi & Explorer + invalidasi cache.
- [x] T029 [P] [US17-19] Implementasi riwayat & pencabutan sertifikat Issuer di `web/src/features/issuer/useIssuerHistory.ts`, `web/src/features/issuer/IssuerHistoryTable.tsx`, `web/src/features/issuer/RevokeCertificateDialog.tsx` — Verify: `cd web && bunx vitest run tests/unit/issuer.test.tsx && bunx biome check src/features/issuer`
  - Scope: Baca riwayat `CertificateIssued`/`CertificateRevoked` via chunked `getLogs` (`staleTime` ~2 menit) + batch status terkini, tampilan tabel desktop / stacked cards mobile, dan dialog konfirmasi destruktif `revokeCertificate` (alasan wajib + invalidasi cache).
- [x] T030 [P] [US1-6,20] Implementasi logic & UI Super Admin (Kelola Issuer, Transfer Ownership 2-Tahap & Audit Semua Sertifikat) di `web/src/features/admin/` — Verify: `cd web && bunx vitest run tests/unit/admin.test.tsx && bunx biome check src/features/admin`
  - Scope: Bangun modul terisolasi (tanpa impor silang ke `features/issuer`) untuk `grantIssuer`/`revokeIssuer` + daftar & riwayat log Issuer, `transferOwnership`/`acceptOwnership` dua tahap, serta tabel audit semua sertifikat dengan hak cabut lintas Issuer.
- [x] T031 [US1-20] Hubungkan lazy routes portal `/issuer` & `/admin` di `web/src/routes/{issuer,admin}.tsx`, `web/src/routes/{issuer,admin}.lazy.tsx` — Verify: `bun run --cwd web build && cd web && bunx tsc --noEmit`
  - Scope: Pasangkan `createFileRoute` (`validateSearch` via `portalSearch.ts` + `PortalRoutePending`) dengan `createLazyFileRoute` agar bundle Wallet/Admin terpisah dari rute publik, bungkus dengan `GatewayWalletProvider` + `PortalWorkspaceFrame` (`PortalShell` + `WalletGuardView`), tambah `IssuerWorkspace`, dan uji lewat `web/tests/unit/portal-routes.test.tsx`.
- [x] T032 Phase 6 Gate: Verifikasi penuh portal Issuer & Admin serta isolasi antar-fitur — Verify: `cd web && bunx vitest run && bunx tsc --noEmit && bunx biome check .`
  - Scope: Pastikan seluruh tes unit/integrasi portal lulus dan tidak ada impor silang antar `features/{verify,issuer,admin}` atau penggunaan `createServerFn`.
- Checkpoint: Issuer dan Super Admin dapat mengelola peran, menerbitkan/mencabut sertifikat, dan memantau riwayat secara independen melalui `/issuer` & `/admin` tanpa membebani bundle rute publik.

## Phase 7: E2E Verification, Responsive/A11y Polish & Sepolia Staging
> Ref: [PRD.md](./PRD.md#testing-decisions), [ARCHITECTURE.md](./ARCHITECTURE.md#6-deployment-view--environment-policy), [ARCHITECTURE.md](./ARCHITECTURE.md#7-crosscutting-concepts), [DESIGN.md](./DESIGN.md#8-responsive-behavior--breakpoints), [DESIGN.md](./DESIGN.md#9-agent-prompt-guide)

- [x] T033 Jalankan full static quality gate, boundary audit & produksi bundle check di `web/` dan `contracts/` — Verify: `cd contracts && forge test --ffi && forge fmt --check && cd ../web && bun run sync:abi && bun run build && bunx tsc --noEmit && bunx biome check .`
  - Scope: Verifikasi tidak ada impor terlarang (`grep -rnE "createServerFn|from ['\"](viem|wagmi)|lib/gateway/abi" web/src/routes web/src/features web/src/components`, sesuai `ARCHITECTURE.md §4`), pastikan vendor chunks (`react-vendor`, `web3-vendor`) terpisah dan ukuran chunk `<= 500 kB`.
- [x] T034 Bangun & jalankan full E2E Playwright suite terhadap Anvil lokal (`31337`) di `web/tests/e2e/certiproof.spec.ts` — Verify: `cd web && bunx playwright test`
  - Scope: Uji alur end-to-end penuh: akses publik tanpa Wallet, otorisasi Issuer, penerbitan sertifikat, verifikasi via ID/QR & file asli (`VALID`), file dimodifikasi (`NOT_FOUND`), skenario `EXPIRED`, pencabutan (`REVOKED` + alasan), pencabutan Issuer (sertifikat lama tetap valid), Wallet tidak terotorisasi, salah jaringan, penolakan TX, dan error RPC.
- [x] T035 Audit responsivitas, aksesibilitas (WCAG 2.2 AA) & performa SPA di `web/tests/e2e/a11y-responsive.spec.ts` — Verify: `cd web && bunx playwright test tests/e2e/a11y-responsive.spec.ts`
  - Scope: Validasi rute `/verify`, `/issuer`, `/admin` pada seluruh breakpoint & aturan aksesibilitas [DESIGN.md](./DESIGN.md#8-responsive-behavior--breakpoints)–[§9](./DESIGN.md#9-agent-prompt-guide) (zoom, navigasi keyboard penuh, `prefers-reduced-motion`, quiet zone QR) serta target CWV pada [ARCHITECTURE.md](./ARCHITECTURE.md#5-runtime-view-core-data-flows--state-ownership).
- [x] T036 Deploy staging Ethereum Sepolia (`11155111`) & post-deploy smoke test *(Ask First sebelum `--broadcast`)* — Verify: `cd contracts && forge clean && forge script script/Deploy.s.sol --rpc-url $RPC_URL --account $KEYSTORE_NAME --ffi` *(dry-run terlebih dahulu, lalu `--broadcast` setelah konfirmasi)*
  - Scope: Jalankan 6-lapis preflight `solidity-checklist`, deploy `ERC1967Proxy` + V1 (`0x06c73c5BFD7CA5E68cF9650E008f80FBf46abb36`, block `12317374` — selesai), catat `VITE_CONTRACT_ADDRESS` & `VITE_DEPLOY_BLOCK`, lalu verifikasi smoke test read/write + chunked `getLogs` pada `VITE_RPC_URL` non-pruned & tautan Block Explorer Sepolia *(tersisa: ganti `VITE_RPC_URL` dari node pruned `publicnode` ke RPC non-pruned seperti `sepolia.gateway.tenderly.co` & konfirmasi smoke test log/explorer)*.

## Phase 8: Role-Gated Navbar & Pending Owner UI Alignment
> Ref: [DESIGN.md](./DESIGN.md#4-component-stylings), [ARCHITECTURE.md](./ARCHITECTURE.md#4-module-boundaries--dependency-invariants)

- [x] T037 Perketat visibilitas navigasi portal berbasis role/jaringan & isolasi tampilan Calon Owner di `web/src/components/layout/{PublicShell,PortalShell}.tsx`, `web/src/components/wallet/WalletGuard.tsx`, `web/src/lib/gateway/useRoleStatus.ts`, `web/src/routes/admin.lazy.tsx`, `web/src/features/admin/{AdminWorkspace,OwnershipTransferPanel,useAdminOwnership}.tsx|ts`, serta sinkronkan unit tests & `DESIGN.md` — Verify: `cd web && bunx vitest run && bunx biome check . && bunx tsc --noEmit && bun run build`
  - Scope: Sembunyikan label/tautan `Super Admin` dari `PublicShell` & `PublicVerifyPage`; sembunyikan sidebar kiri (`Portal Issuer` & `Super Admin`) saat wallet belum terhubung, salah jaringan, atau `Tidak Terdaftar`; sembunyikan bagian `Super Admin` bagi Issuer murni; batasi `/admin` bagi `Calon Owner` (`isPendingOwner && !isOwner`) hanya ke opsi/panel `Terima Ownership` (tanpa tab `Kelola Issuer`, `Audit Semua Sertifikat`, dan `uups-upgrade-history`).

## Phase 9: Cryptographic Dark/Light UI Overhaul, 3D Visual Assets & Motion Integration
> Ref: [DESIGN.md](./DESIGN.md#1-visual-theme--atmosphere), [DESIGN.md](./DESIGN.md#4-component-stylings), [ARCHITECTURE.md](./ARCHITECTURE.md#1-solution-strategy--locked-tech-stack)

- [x] T038 Optimasi & relokasi 8 aset gambar aktif ke `web/public/images/` serta pasang `motion` (`LazyMotion` + `MotionConfig`) di `web/package.json`, `web/vite.config.ts`, `web/src/routes/__root.tsx` — Verify: `bun run --cwd web build && cd web && bunx tsc --noEmit`
  - Scope: Optimasi ukuran 8 aset visual aktif (`certiproof-logo.png`, `hero-verification-3d.jpg`, `workbench-upload-icon.png`, `sample-certificate.jpg`, `feature-*.jpg`, `callout-banner-bg.jpg`), pasang favicon, tambahkan chunk `motion-vendor` pada Vite 8 Rolldown, dan bungkus root dengan `LazyMotion` + `MotionConfig reducedMotion="user"`.
- [x] T039 Upgrade sistem token Deep Cryptographic Dark (`#0e0d0c`) + Warm Cream Light (`#faf9f5`), floating navbar, komponen bersama & 7-band landing + sample demo workbench di `web/src/styles.css`, `web/src/components/`, `web/src/lib/gateway/`, `web/src/features/verify/` — Verify: `cd web && bunx vitest run && bunx biome check . && bunx tsc --noEmit && bun run build`
  - Scope: Terapkan palet `#0e0d0c`/`#d96a43`/`#4ade80` dengan adaptasi kontras AA Light Mode (`#b84a27`/`#166534`) dan guard anti-interpolasi tema di `ThemeToggle`; tampilkan statistik real-time on-chain (`getTotalCertificates`, `getBlockNumber`) via `usePublicRegistryStats`; tambahkan floating pill navbar, `FileDropzone` neon coral + sampel uji coba `[Simulasi Demo]` terlabel, 3-up feature cards berbingkai dark-obsidian, `#arsitektur` alur 4-tahap terhubung garis coral/emerald (tanpa gambar) sejajar tinggi penuh `5/7` dengan Solidity code editor, callout banner, dan footer Web3 dengan badge `Solidity`/`Ethereum`/`SHA-256`.
- [x] T040 Sinkronkan unit & E2E Playwright WCAG 2.2 AA suite serta perbarui dokumen (`DESIGN.md`, `ARCHITECTURE.md`, `TASK.md`, `AGENTS.md`) — Verify: `cd web && bunx vitest run && bunx biome check . && bunx tsc --noEmit && bun run build && CI=1 bunx playwright test --reporter=list`
  - Scope: Perbarui tes unit/E2E (`layout.test.tsx`, `verify.test.tsx`, `anvil-setup.ts --bypass-lock`, `a11y-responsive.spec.ts`, `certiproof.spec.ts`) dan selaraskan dokumentasi proyek.

## Phase 10: Vercel Static SPA Deployment (Free / Hobby)
> Ref: [ARCHITECTURE.md](./ARCHITECTURE.md#6-deployment-view--environment-policy), [AGENTS.md](./AGENTS.md#1-project-context--commands)

- [x] T041 Konfigurasi static SPA & fallback rewrite Vercel di `web/vercel.json` — Verify: `cd web && bunx biome check vercel.json && bun run build && test -f dist/client/_shell.html`
  - Scope: Buat `web/vercel.json` (`"framework": null`, `"installCommand": "bun install"`, `"buildCommand": "bun run build"`, `"outputDirectory": "dist/client"`, rewrite `/(.*)` → `/_shell.html`, serta `Cache-Control` `immutable` untuk `/assets/(.*)` dan `no-cache` untuk `/_shell.html`), pastikan `web/src/lib/gateway/abi/` mutakhir via `sync:abi`, dan commit seluruh perubahan kerja sebelum deploy.
- [x] T042 Setup project Vercel Hobby (Root Directory `web`), Environment Variables Sepolia & post-deploy smoke test — Verify: `curl -sI https://<domain>.vercel.app/verify && curl -sI https://<domain>.vercel.app/issuer` *(HTTP `200`, bukan `404`)* + verifikasi UI browser
  - Scope: Hubungkan repo Git ke Vercel Hobby (gratis, non-komersial), set **Root Directory** = `web`, pasang env `VITE_CHAIN_ID=11155111`, `VITE_RPC_URL` (HTTPS Sepolia non-pruned + CORS + proteksi Referrer bila memakai key), `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK`, `VITE_EXPLORER_URL`, `VITE_LOG_CHUNK_SIZE=5000` (tanpa env Foundry/rahasia), lalu uji refresh deep-link (`/`, `/verify?id=1`, `/issuer`, `/admin`), verifikasi publik tanpa Wallet, `Cari Bukti TX`, dan koneksi Wallet EIP-6963 Sepolia.
