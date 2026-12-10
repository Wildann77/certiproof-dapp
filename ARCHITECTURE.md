# ARCHITECTURE.md

> Kebutuhan fungsional, user stories, aturan bisnis, dan logika domain didefinisikan di
> [PRD.md](./PRD.md). Dokumen ini hanya mendefinisikan struktur teknis makro, batas modul, alur data, dan invariants sistem.

## 1. Locked Tech Stack

- **Package Manager & Runtime (Web):** Bun (`bun install`, `bun run`, `bunx`)
- **Frontend Framework & Bundler:** TanStack Start (`@tanstack/react-start` v1.169+, `@tanstack/react-router`) dalam SPA Mode (`spa: { enabled: true }`) + Vite `^8.0.0` (Rolldown bundler + Oxc compiler, pure Oxc tanpa Babel/React Compiler, dev port `5173`) + `@vitejs/plugin-react` `6.x` + React 19 + TypeScript `^7.0.2` (`strict`, `verbatimModuleSyntax: false`)
- **UI Styling & Komponen:** Tailwind CSS `>= v4.2.2` (`tailwindcss` + `@tailwindcss/vite`), `shadcn/ui` (`new-york`, unified `radix-ui`), `lucide-react`, `@fontsource/{inter,newsreader,jetbrains-mono}`
- **Client Hashing & QR Generation:** Web Crypto API native (`crypto.subtle.digest('SHA-256', ...)`), `qrcode.react` (SVG/Canvas QR lokal)
- **Web3 Gateway & State:** `viem` v2, `wagmi` v2 (`ssr: false`, EIP-6963 `multiInjectedProviderDiscovery: true`), `@tanstack/react-query`
- **Smart Contract Toolchain:** Foundry (`forge`, `anvil`, `cast`), Solidity `^0.8.28` (pinned `solc = "0.8.28"`, `evm_version = "cancun"`), optimizer enabled (`200` runs)
- **Smart Contract Libraries & Upgradeability:** OpenZeppelin Contracts Upgradeable `5.x` (`v5.7.0`: `Initializable`, `Ownable2StepUpgradeable`, `UUPSUpgradeable`, `ERC1967Proxy`), OpenZeppelin Foundry Upgrades (`openzeppelin-foundry-upgrades` `v0.4.4`), `forge-std` (`v1.17.0`)
- **Target Jaringan EVM:** Local Anvil (`chainId: 31337`) & Staging Ethereum Sepolia (`chainId: 11155111`)
- **Testing & Quality Gate:** Foundry (`forge test --ffi`, `forge fmt --check`), Slither (opsional), Vitest (`vitest` + `@testing-library/react`), Playwright (`@playwright/test`), Biome (`@biomejs/biome`), TypeScript (`tsc --noEmit`)

## 2. Repository Map (Bird's-Eye View)

```text
certiproof-dapp/
├── .agents/                          # Workspace AI skills (solidity-*, frontend-*, shadcn-ui, clean-code)
├── contracts/                        # Foundry workspace untuk Smart Contract & skrip deployment
│   ├── foundry.toml                  # Konfigurasi solc = "0.8.28", evm_version = "cancun", optimizer 200, remappings, ffi/ast/build_info/storageLayout
│   ├── foundry.lock                  # Pin versi & commit submodule Foundry
│   ├── .gitignore                    # Mengabaikan out/, cache/, broadcast/ lokal Foundry
│   ├── lib/                          # Git submodules (forge-std v1.17.0, openzeppelin-contracts-upgradeable v5.7.0, openzeppelin-foundry-upgrades v0.4.4)
│   ├── src/
│   │   ├── interfaces/               # Interface ABI publik kontrak (ICertificateRegistry.sol)
│   │   ├── abstract/                 # Shared stateful base contract & ERC-7201 storage (CertificateRegistryBase.sol)
│   │   ├── CertificateRegistry.sol   # Implementasi UUPS V1 (mewarisi CertificateRegistryBase)
│   │   └── CertificateRegistryV2.sol # Kandidat upgrade UUPS V2 (@custom:oz-upgrades-from CertificateRegistry)
│   ├── script/
│   │   ├── Deploy.s.sol              # Deploy ERC1967Proxy + V1 + initialize() via Upgrades.deployUUPSProxy
│   │   └── Upgrade.s.sol             # Validasi storage layout & upgrade Proxy ke V2 via Upgrades.upgradeProxy
│   └── test/                         # Unit, fuzz, invariant, dan UUPS upgrade/storage tests (*.t.sol)
├── web/                              # TanStack Start SPA workspace (client-only, tanpa server backend)
│   ├── vite.config.ts                # Plugin tanstackStart({ spa: { enabled: true } }) -> viteReact() -> tailwindcss(), envDir '..', tsconfigPaths & rolldownOptions
│   ├── tsconfig.json                 # Konfigurasi TypeScript strict, verbatimModuleSyntax: false, path alias @/*
│   ├── components.json               # Konfigurasi shadcn/ui (style new-york, unified radix-ui, Tailwind v4)
│   ├── package.json                  # Dependensi web & skrip build/lint/test/e2e/sync:abi
│   ├── biome.json                    # Aturan lint/format Biome & boundary imports (§3.2)
│   ├── vitest.config.ts              # Konfigurasi unit/integration test Vitest (jsdom)
│   ├── playwright.config.ts          # Konfigurasi E2E Playwright (Vite port 5173)
│   ├── scripts/                      # Utilitas build lokal (sync-abi.ts dari Foundry contracts/out/)
│   ├── src/
│   │   ├── routes/                   # File-based routes TanStack Router (__root.tsx, index, verify, *.lazy.tsx)
│   │   ├── features/                 # Domain feature modules (verify/, issuer/, admin/) — hooks & logic per fitur
│   │   ├── router.tsx                # Konfigurasi TanStack Router
│   │   ├── routeTree.gen.ts          # Auto-generated route tree oleh TanStack Router
│   │   ├── vite-env.d.ts             # Kontrak tipe ImportMetaEnv untuk variabel VITE_*
│   │   ├── lib/
│   │   │   ├── utils.ts              # Helper className shadcn/ui (cn: clsx + tailwind-merge)
│   │   │   ├── hasher/               # Modul Client-Side Document Hasher (Web Crypto SHA-256 + validasi file)
│   │   │   └── gateway/              # Modul Blockchain Gateway Adapter (index.ts, public.ts, wallet.ts, ports.ts, queryKeys.ts, errors.ts, config.ts, client.ts, logs.ts, provider.tsx, abi/)
│   │   ├── components/               # Komponen UI reusable (ui/, layout/, status/dropzone/proof/QR/TX/error, wallet guard)
│   │   └── styles.css                # Entry point Tailwind CSS v4 (@theme tokens & @fontsource)
│   └── tests/                        # Unit/integration tests (Vitest) & E2E tests (Playwright + Anvil)
├── .gitmodules                       # Konfigurasi Git submodule Foundry di contracts/lib/
├── .env.example                      # Template nama environment variables (tanpa nilai rahasia)
├── .gitignore                        # Mengabaikan .env, out/, cache/, dist/, coverage/, broadcast/ sensitif
├── PRD.md                            # Single Source of Truth kebutuhan domain & aturan bisnis
└── ARCHITECTURE.md                   # Dokumen arsitektur teknis makro ini
```

**Anchor Entry Points:**
- Kontrak & ABI inti: `contracts/src/interfaces/ICertificateRegistry.sol`, `contracts/src/CertificateRegistry.sol`, `contracts/foundry.toml`
- Deployment UUPS: `contracts/script/Deploy.s.sol`, `contracts/script/Upgrade.s.sol`
- Aplikasi Web & Routing: `web/vite.config.ts`, `web/src/router.tsx`, `web/src/routes/__root.tsx`
- Fitur & Domain: `web/src/features/verify/`, `web/src/features/issuer/`, `web/src/features/admin/`
- Adapter & Hasher: `web/src/lib/gateway/ports.ts`, `web/src/lib/gateway/queryKeys.ts`, `web/src/lib/gateway/errors.ts`, `web/src/lib/hasher/`

## 3. Module Boundaries & Dependency Rules

### 3.1 PRD-to-Module Map
Pemetaan 4 modul utama dari [PRD.md](./PRD.md#arsitektur-modul-utama-deep-modules) ke direktori dan batas tanggung jawab:

| Modul PRD | Lokasi Paket / Direktori | Tanggung Jawab Batas |
| :--- | :--- | :--- |
| **Certificate Registry (On-Chain Core)** | `contracts/src/` | Aturan akses (`Owner`, `Authorized Issuer`), UUPS upgradeability, penyimpanan sertifikat, pencegahan duplikasi hash, evaluasi status, event audit. |
| **Client-Side Document Hasher** | `web/src/lib/hasher/` | Validasi tipe file (PDF/PNG/JPG) & ukuran (`<= 10 MB`), pembacaan biner, komputasi digest `SHA-256` (`bytes32`) di browser. |
| **Blockchain Gateway Adapter** | `web/src/lib/gateway/` | Port/DTO domain (`ports.ts`), Query Key factory (`queryKeys.ts`), isolasi Wagmi/Viem, pemisahan Public Read Client vs Wallet Write Client, deteksi/pindah chain (`31337`/`11155111`), chunked `getLogs`, ABI Proxy, pemetaan error TX/RPC. |
| **Verification & Issuer Portal UI** | `web/src/routes/`, `web/src/features/`, `web/src/components/` | Route entry & code-splitting (`routes/`), orkestrasi fitur per domain (`features/{verify,issuer,admin}/`), komponen UI reusable (`components/`), generasi QR Code lokal (`qrcode.react`). |

### 3.2 Dependency Direction & Forbidden Imports
Arah dependensi wajib satu arah (tanpa *circular import* dan tanpa import silang antar-fitur):
`routes/` → `features/{verify,issuer,admin}/` → `components/` & `lib/{gateway,hasher}/`

1. **UI & Features (`web/src/routes/`, `web/src/features/`, `web/src/components/`)** DILARANG mengimpor `viem`/`wagmi` mentah, ABI mentah, atau memanggil JSON-RPC langsung — seluruh interaksi on-chain WAJIB melewati port/hooks `web/src/lib/gateway/` (*Dependency Inversion*). Seluruh error transport/revert/wallet (mis. user rejection `4001`, wrong chain, insufficient gas) wajib dinormalisasi di `web/src/lib/gateway/errors.ts` menjadi **typed domain error** sebelum mencapai `features/`.
2. **Isolasi Antar-Fitur (`web/src/features/*`)** DILARANG saling mengimpor langsung antar folder fitur (`verify`, `issuer`, `admin`); komponen bersama wajib ditempatkan di `web/src/components/`.
3. **Client-Side Document Hasher (`web/src/lib/hasher/`)** DILARANG mengimpor `react`, `wagmi`, `viem`, atau melakukan panggilan jaringan/upload eksternal — modul harus murni berbasis Web Browser API (`File`, `ArrayBuffer`, `crypto.subtle`).
4. **TanStack Start Server Boundary (`web/src/`)** DILARANG menggunakan `createServerFn`, `createServerOnlyFn`, API routes, atau penyimpanan database/backend terpusat — seluruh logika web berjalan di client SPA (`spa: { enabled: true }`).
5. **Kontrak (`contracts/src/`)** DILARANG memiliki dependensi off-chain atau pola konstruksi proxy manual di luar OpenZeppelin Contracts Upgradeable `5.x` (`Initializable`, `Ownable2StepUpgradeable`, `UUPSUpgradeable`).

## 4. Core Data Flow & Macro Interfaces

### 4.1 Topologi UUPS Proxy & ABI Boundary
```text
[Web Gateway Adapter] ──(calls ABI ICertificateRegistry)──▶ [ERC1967Proxy (Alamat Permanen & Storage)]
                                                                        │
                                                                 (delegatecall)
                                                                        ▼
                                                     [CertificateRegistry Implementation (V1 / V2)]
```
- Seluruh interaksi `web/src/lib/gateway/` selalu menargetkan **alamat `ERC1967Proxy`** (`VITE_CONTRACT_ADDRESS`), bukan alamat kontrak implementasi.
- **ABI Sync Pipeline (Single Source of Truth):** Kompilasi Foundry (`forge build` → `contracts/out/CertificateRegistry.sol/CertificateRegistry.json`) disinkronkan ke `web/src/lib/gateway/abi/` melalui skrip ringan `bun run sync:abi` sebagai konstanta TypeScript `as const` (dilarang menyalin atau mengedit ABI secara manual), mencakup interface administrasi (`initialize`, `grantIssuer`, `revokeIssuer`, `isIssuer`, `transferOwnership`, `acceptOwnership`, `upgradeToAndCall`) dan siklus hidup sertifikat (`issueCertificate`, `revokeCertificate`, `verifyByHash`, `verifyById`, `totalCertificates`).

### 4.2 Primary Read, Write & Event Flows
1. **Verifikasi Publik (Public Read Flow — Zero Wallet):**
   - *Via File:* `UI` → `Hasher` (validasi format/ukuran → `crypto.subtle.digest('SHA-256')` → `bytes32`) → `Gateway Public Read Client` (`viem` HTTP RPC) → `verifyByHash(hash)` pada `ERC1967Proxy` → `UI` tampilkan status (`VALID | REVOKED | EXPIRED | NOT_FOUND`) + kecocokan hash.
   - *Via ID / QR Code:* Kamera ponsel memindai QR → membuka URL `/verify?id=<certificateId>` (divalidasi runtime via `validateSearch` TanStack Router) → `Gateway Public Read Client` memanggil `verifyById(id)` → `UI` tampilkan status & metadata on-chain (menegaskan verifikasi ID ≠ verifikasi integritas file biner).
   - *Efisiensi 1-RPC + TX Proof On-Demand:* Verifikasi awal cukup 1 panggilan kontrak; pemindaian chunked `getLogs` (`CertificateIssued`/`CertificateRevoked`) hanya dijalankan jika pengguna memicu `Cari Bukti TX`.
2. **Penerbitan & Pencabutan (Wallet Write Flow):**
   - `UI` memicu koneksi Wallet EIP-6963 (`wagmi`) → `Gateway` memvalidasi `chainId` (`31337` atau `11155111`) + status peran (`isIssuer` / `owner`).
   - Sebelum menandatangani penerbitan, `Gateway` menjalankan pra-cek `verifyByHash` untuk mencegah TX duplikat, lalu mengirim write TX (`issueCertificate` / `revokeCertificate` / `grantIssuer` / `revokeIssuer` / `transferOwnership` / `acceptOwnership`) melalui `Wallet Write Client` menuju `ERC1967Proxy`.
3. **Riwayat Issuer & Sertifikat (Chunked Event Log & Batching Strategy):**
   - Tanpa server indexer dan tanpa polling berkala: `Gateway` hanya memanggil `getLogs` saat halaman riwayat/audit dibuka atau user memicu refresh.
   - Kueri `getLogs` memfilter alamat `ERC1967Proxy` + event terindeks (`IssuerGranted`, `IssuerRevoked`, `CertificateIssued`, `CertificateRevoked`, `Upgraded`) dimulai dari `VITE_DEPLOY_BLOCK` hingga `latest` dalam **batch rentang blok tetap (5.000–10.000 blok per request)** dengan *adaptive half-split* fallback jika RPC menolak lebar chunk.
   - Pembacaan status terkini untuk banyak `certificateId` hasil log di-batch untuk mencegah N+1 RPC waterfall: memakai **Viem `multicall` (`Multicall3`) pada Ethereum Sepolia (`11155111`)** dan fallback **`useQueries` / `Promise.all` pada Anvil lokal (`31337`)**, dengan **`AbortSignal` (`signal`)** untuk pembatalan query saat navigasi/refetch.
4. **Route-Based Code Splitting, Vite 8 Chunking & Performance Boundary:**
   - Plugin order `web/vite.config.ts`: `tanstackStart({ spa: { enabled: true } })` wajib didaftarkan sebelum `viteReact()` (`@vitejs/plugin-react`), disertai `tailwindcss()` dan `resolve: { tsconfigPaths: true }`.
   - Rute publik (`/`, `/verify`) hanya mengimpor `@/lib/gateway/public` (zero Wallet/`wagmi`/Admin dependencies); rute `/issuer` & `/admin` (dibungkus `GatewayWalletProvider`) dipisah lewat TanStack Router lazy routes (`createLazyFileRoute` / `.lazy.tsx`; `__root.tsx` tidak di-split), sedangkan komponen berat (`qrcode.react`, panel wallet) dimuat lewat `React.lazy()` + `Suspense` boundary.
   - Vite 8 Rolldown output grouping (`build.rolldownOptions.output.codeSplitting.groups`): isolasi vendor chunk `react-vendor` & `web3-vendor` (`viem`/`wagmi`), target `baseline-widely-available`, `sourcemap: false` di prod, `chunkSizeWarningLimit: 500`, dan content-hashed assets di atas SPA shell `/_shell.html`.
   - Target Core Web Vitals SPA: `LCP <= 2.5s`, `INP <= 100ms`, `CLS <= 0.1`.

### 4.3 State Ownership, Query Key & Cache Boundary
- **Klasifikasi Kepemilikan State (4-Layer):**

| Jenis State | Pemilik / Mekanisme | Ruang Lingkup |
| :--- | :--- | :--- |
| **On-Chain / Server State** | TanStack Query (`queryOptions` + `useQuery`/`useMutation`) | `verifyById`, `verifyByHash`, status peran (`owner`, `isIssuer`), riwayat chunked `getLogs` |
| **URL State** | TanStack Router (`validateSearch` + `Route.useSearch()`) | Parameter verifikasi publik (`/verify?id=...`) & filter tab |
| **Shared Connection State** | Wagmi Provider (`useAccount`, `useChainId`) | Wallet address terhubung & network aktif |
| **Local / Form UI State** | Lokal komponen (`useState`) & `localStorage` | File terpilih, progress hashing lokal, form metadata, konfirmasi privasi, preferensi tema (`dark`/`light`) |

- **Query Key Factory (`web/src/lib/gateway/queryKeys.ts`):**
  Seluruh key tersentralisasi dengan hierarki `['certiproof', chainId, proxyAddress, connectedAddress?, entity, ...params]`. Nilai `BigInt` (`certificateId`, `blockNumber`) WAJIB dikonversi ke `string` agar JSON-serializable, dan pergantian wallet atau chain otomatis mengisolasi cache tanpa kebocoran data lintas akun/jaringan.
- **Cache Volatility Tiers, Retry & Error Boundary Policy:**
  - *Tiered `staleTime`* (`gcTime` default `5 menit`, `refetchOnWindowFocus: false`, `refetchInterval: false`):
    - `verify` (`verifyById` / `verifyByHash`): `staleTime` ~30 detik.
    - `role` (`owner` / `isIssuer`, terikat `connectedAddress`): `staleTime` ~60 detik.
    - `logs` (riwayat `getLogs` & batch status): `staleTime` ~2 menit, diperbarui lewat `invalidateQueries` saat mutasi selesai.
  - Retry selektif: non-retry untuk penolakan tanda tangan Wallet atau contract revert; retry terbatas hanya untuk gangguan RPC sementara.
  - Mutasi tulis sukses (`issueCertificate`, `revokeCertificate`, `grantIssuer`, `revokeIssuer`, `acceptOwnership`) WAJIB memicu `invalidateQueries` terarah setelah receipt on-chain terkonfirmasi.
  - Error koneksi/query ditangani di boundary route dengan `useQueryErrorResetBoundary`.

## 5. Key Invariants & Environment Separation

### 5.1 Security, Access & Storage Invariants
- **Zero Server & Zero File Upload:** File dokumen asli tidak pernah meninggalkan browser pengguna; tidak ada server backend, database off-chain, atau layanan storage eksternal.
- **Zero Client Secrets:** Tidak ada private key, seed phrase, atau signer admin di kode sumber, repositori, atau variabel `VITE_*`. Seluruh transaksi tulis ditandatangani eksplisit oleh Wallet pengguna (web) atau Foundry Keystore `--account` (skrip CLI deployment/upgrade).
- **On-Chain Enforcement:** Penyembunyian menu UI hanyalah kenyamanan UX; seluruh kontrol akses (`onlyOwner`, `onlyAuthorizedIssuer`, pemisahan `Owner` vs `Issuer`, kepemilikan sertifikat saat pencabutan) wajib ditegakkan di Smart Contract.
- **UUPS Safety Invariants:**
  - Constructor kontrak implementasi WAJIB memanggil `_disableInitializers()`.
  - `initialize(address initialOwner)` memakai modifier `initializer` dan hanya dijalankan atomik saat deployment Proxy via `Upgrades.deployUUPSProxy(...)`.
  - `_authorizeUpgrade(address newImplementation)` wajib memakai `onlyOwner`, dan `renounceOwnership()` dinonaktifkan (`OwnershipRenunciationDisabled`).
  - State V1 memakai ERC-7201 namespaced storage (`erc7201:certiproof.storage.CertificateRegistry`); seluruh upgrade ke V2 wajib mempertahankannya dan melewati validasi storage layout (`@custom:oz-upgrades-from` + `Upgrades.upgradeProxy` dengan `--ffi`).
- **Fail-Fast & 4-State UI Contract:**
  - Validasi env `VITE_*` (lazy fail-fast saat akses pertama `getGatewayConfig()` / `getWagmiConfig()`, agar build/prerender rute publik tanpa env wallet tetap aman), kecocokan `chainId`, validasi file di `hasher/`, serta pra-cek `verifyByHash` gagal cepat di boundary awal sebelum operasi mahal atau penandatanganan TX.
  - Setiap alur data antarmuka memodelkan 4 state eksplisit (`loading`, `empty`, `error`, `success`) dengan pemisahan tegas antara proses *hashing lokal*, *RPC read*, dan *wallet TX confirmation*.
- **Boundary Input & Status Delegation:**
  - Seluruh aturan batas panjang metadata on-chain, batas tipe/ukuran file klien, privasi data publik, serta prioritas evaluasi status kontrak mengikuti satu sumber kebenaran di [PRD.md](./PRD.md#skema-data-on-chain--kontrak-interaksi) dan [PRD.md](./PRD.md#2-logika-state-machine--evaluasi-status-verifikasi).

### 5.2 Environment Separation & Config Policy

| Lingkungan | Target Chain (`chainId`) | Kontrak Target | Signing Method CLI | Konfigurasi Web (`VITE_*`) |
| :--- | :--- | :--- | :--- | :--- |
| **Local Simulation** | Anvil (`31337`) | Local `ERC1967Proxy` | Anvil local test account / Keystore | `VITE_CHAIN_ID=31337`, `VITE_RPC_URL=http://127.0.0.1:8545`, `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK` |
| **Staging / Demo** | Ethereum Sepolia (`11155111`) | Sepolia `ERC1967Proxy` | Foundry Keystore (`--account`) | `VITE_CHAIN_ID=11155111`, `VITE_RPC_URL` (domain-restricted public RPC), `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK`, `VITE_EXPLORER_URL` |

- **Environment Variable Policy:**
  - `web/` hanya membaca variabel berawalan `VITE_` (`VITE_CHAIN_ID`, `VITE_RPC_URL`, `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK`, `VITE_EXPLORER_URL`, `VITE_LOG_CHUNK_SIZE`) via `import.meta.env` dengan kontrak tipe di `web/src/vite-env.d.ts` (`ImportMetaEnv`). Variabel sensitif tanpa `VITE_` tidak boleh diakses maupun dibundel di browser.
  - `contracts/` menggunakan variabel deployment lokal (`RPC_URL`, `PROXY_ADDRESS`, serta opsional `INITIAL_OWNER` dan `ETHERSCAN_API_KEY` untuk verifikasi terpisah, plus `--account <KEYSTORE_NAME>`) yang tidak pernah dikomit ke Git.
  - `.env` wajib terdaftar di `.gitignore`; `.env.example` di root hanya memuat placeholder nama variabel tanpa nilai sensitif.

### 5.3 Testing Layer Map (Macro Boundary)

| Layer | Toolchain | Cakupan Batas |
| :--- | :--- | :--- |
| **Smart Contract & UUPS** | Foundry (`forge test --ffi`) | Hak akses (`Owner`/`Issuer`), lifecycle sertifikat, fuzz/invariant, Init Lock (`_disableInitializers()`), Storage Layout & state preservation V1 → V2. |
| **Client Modules & UI Unit** | Vitest + `@testing-library/react` | `hasher/` (SHA-256 deterministik, validasi PDF/PNG/JPG `<= 10 MB`), `gateway/` (`queryKeys`, error mapper, mock/Anvil read/write & chunked `getLogs`), unit state komponen. |
| **End-to-End Integration** | Playwright + Anvil (`31337`) | Alur penuh tanpa Wallet (verifikasi file/ID/QR), portal Issuer/Admin (issue, revoke, role guard), error jaringan & penolakan transaksi. |
