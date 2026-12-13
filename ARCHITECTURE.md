# ARCHITECTURE.md

> Kebutuhan fungsional, user stories, aturan bisnis, dan raw NFR didefinisikan di
> [PRD.md](./PRD.md). Perintah CLI eksekusi dan guardrails agen didefinisikan di
> [AGENTS.md](./AGENTS.md).

## 1. Solution Strategy & Locked Tech Stack
*(arc42 §2, §4)*

- **Architectural Style:** Component-Based Architecture (React 19 Feature-Sliced SPA + Ports & Adapters Gateway + On-Chain UUPS Proxy Smart Contract).
- **Technical Constraints:** Nol backend server, nol database off-chain, dan nol unggah file dokumen ke server eksternal; seluruh hashing dilakukan lokal di browser (`Web Crypto SHA-256`) dan seluruh mutasi tulis wajib ditandatangani Wallet/Keystore.
- **NFR Tactics Map:**
  - *Zero File Upload / Data Privacy* → Komputasi `crypto.subtle.digest('SHA-256', ...)` lokal di `web/src/lib/hasher/` + validasi ukuran `<= 10 MB` sebelum baca penuh.
  - *Zero-Wallet Public Verify* → Pemisahan `web/src/lib/gateway/public.ts` dari `wallet.ts` + lazy route splitting `/issuer` & `/admin`.
  - *RPC Quota & Latency Efficiency* → Verifikasi awal 1-RPC (`verifyByHash`/`verifyById`), chunked `getLogs` (5.000–10.000 blok + *adaptive half-split*), `Multicall3` (Sepolia) / `Promise.all` (Anvil), `AbortSignal`, dan tiered `staleTime` tanpa polling otomatis.
  - *Contract Upgradeability & Security* → Proxy dua lapis `ERC1967Proxy` + `UUPSUpgradeable` + `Ownable2StepUpgradeable` + ERC-7201 namespaced storage + `_disableInitializers()`.
  - *SPA Core Web Vitals* → Vite 8 Rolldown chunk grouping (`react-vendor`, `motion-vendor`, `web3-vendor`), `React.lazy()` untuk komponen berat, target `LCP <= 2.5s`, `INP <= 100ms`, `CLS <= 0.1`.

| Layer | Technology & Locked Version | Role / Rationale |
| :--- | :--- | :--- |
| **Package Manager & Web Runtime** | Bun (`bun install`, `bun run`, `bunx`) | Package manager cepat dan script runner lokal (`sync:abi`, dev, test). |
| **Frontend Framework & Router** | `@tanstack/react-start` `^1.170.1`, `@tanstack/react-router` `^1.171.0`, React `^19.3.1`, TypeScript `^7.0.2` (`strict`) | SPA mode (`spa: { enabled: true }`) dengan file-based routing, `validateSearch`, dan `.lazy.tsx` code-splitting. |
| **Bundler & Build Toolchain** | Vite `^8.0.0` (Rolldown + Oxc), `@vitejs/plugin-react` `^6.3.1` | Bundling SPA cepat tanpa Babel/React Compiler, chunk isolation, dev server port `5173`. |
| **UI Styling & Primitives** | Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `tw-animate-css` `^1.4.0`, `motion` `^15.0.2` (`LazyMotion` + `MotionConfig`), `shadcn/ui` (`new-york`, unified `radix-ui` `^1.8.4`), `lucide-react` `^1.89.0`, `@fontsource/{inter,newsreader,jetbrains-mono}` `^5.3.1` | Token desain Deep Cryptographic Dark + Light terisolasi lokal (tanpa CDN font eksternal), animasi `reducedMotion="user"`, dan aksesibilitas WCAG 2.2 AA. |
| **Client Hashing & QR** | Web Crypto API (`crypto.subtle`), `qrcode.react` `^4.2.0` | Hashing SHA-256 deterministik di browser dan generasi QR SVG/Canvas lokal. |
| **Web3 Gateway & State** | `viem` `^2.58.10`, `wagmi` `^2.19.5` (`ssr: false`, EIP-6963), `@tanstack/react-query` `^5.108.7` | Pemisahan Public Read vs Wallet Write client, deteksi multi-wallet EIP-6963, dan cache state on-chain terstruktur. |
| **Smart Contract Toolchain** | Foundry (`forge`, `anvil`, `cast`), Solidity `^0.8.28` (`solc = "0.8.28"`, `evm_version = "cancun"`, optimizer `200`) | Kompilasi, simulasi Anvil lokal, serta unit/fuzz/invariant/upgrade testing (`--ffi`). |
| **Contract Libraries** | `openzeppelin-contracts-upgradeable` `v5.7.0`, `openzeppelin-foundry-upgrades` `v0.4.4`, `forge-std` `v1.17.0` | Standar UUPS (`Initializable`, `Ownable2StepUpgradeable`, `UUPSUpgradeable`), `ERC1967Proxy`, dan validasi storage layout. |
| **Quality & Testing** | Biome `^2.6.10`, Vitest `^5.1.2` + `@testing-library/react` `^16.3.3`, Playwright `^1.65.2` + `@axe-core/playwright` `^4.14.1`, Slither *(opsional)* | Static boundary lint, unit/component test (`jsdom`), audit WCAG 2.2 AA/CWV, dan E2E browser + Anvil. |

## 2. System Context & External Boundaries
*(arc42 §3 / C4 Level 1)*

Seluruh aktor berinteraksi langsung dengan SPA di browser pengguna. Verifikator publik tidak memerlukan Wallet, sedangkan Issuer/Admin menandatangani transaksi via Wallet EIP-6963 menuju jaringan EVM (Anvil lokal `31337` atau Ethereum Sepolia `11155111`) tanpa server perantara.

```mermaid
C4Context
    title System Context - CertiProof DApp
    Person(verifier, "Verifikator Publik", "Memeriksa keabsahan sertifikat via file/ID/QR tanpa Wallet")
    Person(issuer, "Authorized Issuer", "Menerbitkan dan mencabut sertifikat miliknya")
    Person(admin, "Super Admin (Owner)", "Mengelola Issuer, transfer ownership 2-tahap, upgrade UUPS")
    System(certiproof, "CertiProof DApp", "SPA client-side hashing + Gateway + UUPS Registry")
    System_Ext(wallet, "Browser Wallet (EIP-6963)", "Menandatangani transaksi tulis on-chain")
    System_Ext(rpc, "EVM JSON-RPC Node", "Anvil (31337) / Ethereum Sepolia (11155111)")
    System_Ext(explorer, "Block Explorer", "Verifikasi independen transaksi on-chain")

    Rel(verifier, certiproof, "Unggah file / scan QR", "HTTPS / Local Browser")
    Rel(issuer, certiproof, "Kelola sertifikat", "HTTPS")
    Rel(admin, certiproof, "Kelola peran & audit", "HTTPS")
    Rel(certiproof, wallet, "Minta tanda tangan TX", "EIP-6963 / EIP-1193")
    Rel(certiproof, rpc, "Baca state/logs & kirim TX", "JSON-RPC / HTTPS")
    Rel(verifier, explorer, "Inspeksi bukti TX", "HTTPS")
```

## 3. Building Block View & Repository Codemap
*(arc42 §5 / C4 Level 2 + @matklad)*

### 3.1 Runtime Containers
```mermaid
C4Container
    title Container Diagram - CertiProof DApp
    Person(user, "Pengguna / Verifikator / Issuer", "Akses via browser")
    Container(spa, "CertiProof Web SPA", "TanStack Start + React 19 + Vite 8", "UI Dual-Shell, validasi search, QR lokal, state query")
    Container(hasher, "Document Hasher Module", "Web Crypto API", "Validasi PDF/PNG/JPG <= 10 MB & digest SHA-256 lokal")
    Container(gateway, "Blockchain Gateway Adapter", "Viem v2 + Wagmi v2", "Public Read Client, Wallet Write Client, chunked getLogs, error mapper")
    Container(proxy, "ERC1967Proxy", "Solidity / OpenZeppelin 5.7", "Alamat permanen & storage ERC-7201")
    Container(impl, "CertificateRegistry V1/V2", "Solidity 0.8.28 UUPS", "Logika bisnis, RBAC Owner/Issuer, status state machine")

    Rel(user, spa, "Interaksi UI", "Browser DOM")
    Rel(spa, hasher, "Hitung hash file", "In-memory File API")
    Rel(spa, gateway, "Panggil port & queryOptions", "TypeScript API")
    Rel(gateway, proxy, "Call / Send TX (ABI ICertificateRegistry)", "JSON-RPC")
    Rel(proxy, impl, "Mendelegasikan eksekusi", "delegatecall")
```

### 3.2 Physical Repository Map (@matklad)
```text
certiproof-dapp/
├── .agents/skills/           # Workspace AI skills (clean-code, solidity-*, frontend-*, shadcn-ui, react-vite, tanstack-query)
├── contracts/                # Workspace Foundry (foundry.toml, foundry.lock)
│   ├── src/                  # Kontrak UUPS (interfaces/, abstract/, V1 & V2)
│   ├── script/               # Skrip deployment & upgrade UUPS Proxy
│   ├── test/                 # Suite unit, fuzz, invariant & upgrade test (*.t.sol)
│   ├── lib/                  # Submodule dependensi (forge-std, OpenZeppelin Upgradeable/Upgrades)
│   ├── broadcast/            # Receipt broadcast live (11155111); 31337/dry-run/*.recovery.lock di-ignore
│   └── out/                  # Artefak kompilasi & ABI/storageLayout (generated)
├── web/                      # Workspace TanStack Start SPA (package.json, vite.config.ts, biome.json, vercel.json)
│   ├── public/images/        # 8 aset visual statis teroptimasi (logo, hero 3D, workbench, feature cards, callout)
│   ├── scripts/              # Otomasi sync-abi dari artefak Foundry ke gateway
│   ├── src/
│   │   ├── routes/           # File-based routes & split kritis/lazy (routeTree.gen.ts generated)
│   │   ├── features/         # Domain terisolasi: verify/, issuer/, admin/ (tanpa impor silang)
│   │   ├── components/       # UI primitives (ui/), dual-shell (layout/), guard (wallet/) & domain UI
│   │   └── lib/              # hasher/ (Web Crypto), gateway/ (+ abi/ generated), format, portalSearch, utils
│   ├── tests/                # unit/ (Vitest + RTL) & e2e/ (Playwright + @axe-core/playwright)
│   └── dist/                 # Bundel produksi SPA client/ & server/ (generated)
├── README.md                 # Panduan proyek, setup lokal Anvil, testing & deploy Vercel SPA
├── PRD.md                    # Single Source of Truth aturan bisnis, user stories, skema on-chain & NFR
├── ARCHITECTURE.md           # Dokumen arsitektur teknis makro ini (§1–§7)
├── DESIGN.md                 # Sistem desain YAML tokens, tema editorial, komponen & wireframe (§1–§9)
├── TASK.md                   # Checklist eksekusi bertahap (Phase 1–10, T001–T042)
├── AGENTS.md                 # Gerbang orkestrasi agen (§1–§4: toolchain, guardrails, skills, nav map)
├── PROMPT.md                 # Wrapper prompt eksekusi tugas (merujuk AGENTS.md §1–§4)
├── skills-lock.json          # Lockfile versi workspace skills
└── .env.example              # Template env tanpa rahasia (.env lokal diabaikan via .gitignore)
```

- **Anchor Symbols & Entry Points:**
  - Kontrak & ABI inti: `ICertificateRegistry`, `CertificateRegistryBase`, `CertificateRegistry`, `CertificateRegistryV2`, `contracts/foundry.toml`, `Deploy.s.sol`, `Upgrade.s.sol`
  - Web Entry & Routing: `web/vite.config.ts`, `web/src/router.tsx`, `web/src/styles.css`, `web/src/routes/{__root,index,verify,issuer,issuer.lazy,admin,admin.lazy}.tsx`
  - Domain & Boundary Core: `web/src/lib/{hasher/,format.ts,portalSearch.ts}`, `web/src/lib/gateway/{ports,queryKeys,errors,config,client,logs,public,wallet,useRoleStatus}`, `PortalRoutePending`, `PortalWorkspaceFrame`, `WalletGuard`, `CertificateHistoryView`, `RevokeCertificateDialog`
  - Domain Features: `web/src/features/verify/` (`VerificationWorkbench`), `web/src/features/issuer/` (`IssuerWorkspace`, `IssueCertificateForm`, `IssuerHistoryTable`), `web/src/features/admin/` (`AdminWorkspace`, `ManageIssuersPanel`, `OwnershipTransferPanel`, `AdminAuditTable`)

## 4. Module Boundaries & Dependency Invariants
*(@matklad)*

- **PRD-to-Module Map:** Pemetaan 4 modul utama [PRD.md](./PRD.md#arsitektur-modul-utama-deep-modules) ke modul kode:

| Modul PRD | Lokasi Paket / Direktori | Tanggung Jawab Batas |
| :--- | :--- | :--- |
| **Certificate Registry (On-Chain Core)** | `contracts/src/` | Aturan akses (`Owner`, `Authorized Issuer`), UUPS upgradeability, penyimpanan sertifikat, pencegahan duplikasi hash, evaluasi status, event audit. |
| **Client-Side Document Hasher** | `web/src/lib/hasher/` | Validasi tipe file (PDF/PNG/JPG) & ukuran (`<= 10 MB`), pembacaan biner, komputasi digest `SHA-256` (`bytes32`) di browser. |
| **Blockchain Gateway Adapter** | `web/src/lib/gateway/` | Port/DTO domain (`ports.ts`), Query Key factory (`queryKeys.ts`), isolasi Wagmi/Viem, pemisahan Public Read Client vs Wallet Write Client, deteksi/pindah chain (`31337`/`11155111`), chunked `getLogs`, ABI Proxy, pemetaan error TX/RPC. |
| **Verification & Issuer Portal UI** | `web/src/routes/`, `web/src/features/`, `web/src/components/` | Route entry & code-splitting (`routes/`), orkestrasi fitur per domain (`features/{verify,issuer,admin}/`), komponen UI reusable (`components/`), generasi QR Code lokal (`qrcode.react`). |

- **Allowed Dependency Direction:**
  `routes/` → `features/{verify,issuer,admin}/` → `components/` & `lib/{gateway,hasher,format.ts,portalSearch.ts}` *(asiklik, tanpa impor melompat atau membalik arah ke UI)*.

- **Forbidden Imports & Anti-Patterns ("Never X; Use Y"):**
  1. **UI & Features (`web/src/routes/`, `web/src/features/`, `web/src/components/`)** dilarang mengimpor `viem`/`wagmi` mentah, ABI mentah (`lib/gateway/abi/`), atau JSON-RPC langsung — gunakan port/hooks `@/lib/gateway/`.
  2. **Public Verify (`web/src/features/verify/`, `/`, `/verify`)** dilarang mengimpor `@/lib/gateway`, `@/lib/gateway/wallet`, atau `GatewayWalletProvider` — wajib memakai `@/lib/gateway/public` agar tetap *zero-wallet*.
  3. **Isolasi Antar-Fitur (`web/src/features/*`)** dilarang saling mengimpor antar folder (`verify`, `issuer`, `admin`); komponen bersama wajib ditempatkan di `web/src/components/`.
  4. **Client-Side Hasher (`web/src/lib/hasher/`)** dilarang mengimpor `react`, `wagmi`, `viem`, `@tanstack/*`, atau melakukan panggilan jaringan/upload — wajib murni Web Browser API (`File`, `ArrayBuffer`, `crypto.subtle`).
  5. **TanStack Start Server Boundary (`web/src/`)** dilarang memakai `createServerFn`, `createServerOnlyFn`, API routes, atau database server; **Kontrak (`contracts/src/`)** dilarang memakai pola proxy manual di luar OpenZeppelin Upgradeable `5.x`.

- **Mechanical Enforcement:**
  - `web/biome.json` (`linter.rules.style.noRestrictedImports` + `overrides` per `routes/**`, `components/**`, `features/verify/**`, `features/issuer/**`, `features/admin/**`, `lib/hasher/**`).
  - Gate grep statis di DoD: `grep -rnE "createServerFn|from ['\"](viem|wagmi)|lib/gateway/abi" web/src/routes web/src/features web/src/components`.

## 5. Runtime View: Core Data Flows & State Ownership
*(arc42 §6)*

- **Topologi UUPS Proxy & ABI Sync Boundary:**
```text
[Web Gateway Adapter] ──(calls ABI ICertificateRegistry)──▶ [ERC1967Proxy (Alamat Permanen & Storage)]
                                                                        │
                                                                 (delegatecall)
                                                                        ▼
                                                     [CertificateRegistry Implementation (V1 / V2)]
```
  Seluruh interaksi `web/src/lib/gateway/` menargetkan alamat `ERC1967Proxy` (`VITE_CONTRACT_ADDRESS`). Artefak kompilasi `contracts/out/CertificateRegistry.sol/CertificateRegistry.json` disinkronkan ke `web/src/lib/gateway/abi/` via `bun run --cwd web sync:abi` sebagai konstanta TypeScript `as const` (dilarang edit manual).

- **Critical Flows (Read / Write / Event / Chunking):**
  1. **Verifikasi Publik (Public Read Flow — Zero Wallet):**
     - *Live Registry Stats:* `PublicVerifyPage` membaca `getTotalCertificates()` dan `getBlockNumber()` via `PublicGatewayPort` tanpa Wallet (`retry: false`, tanpa polling).
     - *Via File:* `UI` → `Hasher` (`crypto.subtle.digest('SHA-256')` → `bytes32`) → `Gateway Public Read Client` → `verifyByHash(hash)` pada `ERC1967Proxy` → `UI` tampilkan status (`VALID | REVOKED | EXPIRED | NOT_FOUND`) + kecocokan hash. (Tombol *Uji Sampel* menghitung SHA-256 lokal atas `sample-certificate.jpg` dan memakai penanda `[Simulasi Demo]` bila catatan on-chain belum tersedia).
     - *Via ID / QR:* Scan QR → `/verify?id=<certificateId>` (divalidasi runtime `validateSearch`) → `verifyById(id)` tanpa Wallet → `UI` tegaskan verifikasi ID ≠ verifikasi integritas file biner.
     - *Efisiensi 1-RPC + TX Proof On-Demand:* Verifikasi awal hanya 1 panggilan kontrak; scan chunked `getLogs` (`CertificateIssued`/`CertificateRevoked`) hanya jalan jika user klik `Cari Bukti TX`.
  2. **Penerbitan & Pencabutan (Wallet Write Flow):**
     - `UI` koneksi EIP-6963 (`wagmi`) → `Gateway` validasi `chainId` (`31337`/`11155111`) & status peran (`isIssuer`/`owner`) → pra-cek `verifyByHash` sebelum tanda tangan penerbitan → kirim write TX (`issueCertificate`, `revokeCertificate`, `grantIssuer`, `revokeIssuer`, `transferOwnership`, `acceptOwnership`) via `Wallet Write Client` ke `ERC1967Proxy`.
  3. **Riwayat Issuer & Audit (Chunked Event Log & Batching):**
     - Tanpa indexer server dan tanpa polling berkala: `getLogs` hanya dipanggil saat halaman riwayat/audit dibuka atau refresh manual.
     - Filter alamat `ERC1967Proxy` + event terindeks dari `VITE_DEPLOY_BLOCK` hingga `latest` (`getBlockNumber({ cacheTime: 0 })`) dalam **batch 5.000–10.000 blok** dengan *adaptive half-split* fallback (`MIN_ADAPTIVE_CHUNK_SIZE = 100`) — node RPC target wajib mendukung rentang `eth_getLogs` memadai & histori non-pruned sejak `VITE_DEPLOY_BLOCK`.
     - Status terkini banyak `certificateId` di-batch via **Viem `multicall` (`Multicall3`) di Sepolia (`11155111`)** dan fallback **`useQueries` / `Promise.all` di Anvil (`31337`)**, memakai **`AbortSignal`** untuk pembatalan saat navigasi.
  4. **Route Code Splitting & Vite 8 Performance Boundary:**
     - Urutan plugin `web/vite.config.ts`: `tanstackStart({ spa: { enabled: true } })` → `viteReact()` → `tailwindcss()`, disertai `resolve: { tsconfigPaths: true }`.
     - Rute `/`, `/verify` hanya memuat `@/lib/gateway/public`; `/issuer` & `/admin` memakai pasangan kritis `createFileRoute` (`issuer.tsx`/`admin.tsx` untuk `validateSearch` + `pendingComponent: PortalRoutePending`) + `createLazyFileRoute` (`issuer.lazy.tsx`/`admin.lazy.tsx` berisi `GatewayWalletProvider`, `PortalWorkspaceFrame`, `IssuerWorkspace`/`AdminWorkspace`; `__root.tsx` tidak di-split); komponen berat (`qrcode.react`, panel wallet) dimuat via `React.lazy()` + `Suspense`.
     - `build.rolldownOptions.output.codeSplitting.groups` memisahkan chunk `react-vendor`, `motion-vendor`, & `web3-vendor` (`viem`/`wagmi`), target `baseline-widely-available`, `sourcemap: false` di prod, `chunkSizeWarningLimit: 500`.

- **State, Cache & Persistence Boundaries:**
  - **Authoritative Store & 4-Layer State Ownership:**

| Jenis State | Pemilik / Mekanisme | Ruang Lingkup |
| :--- | :--- | :--- |
| **On-Chain / Server State** | TanStack Query (`queryOptions` + `useQuery`/`useMutation`) | `verifyById`, `verifyByHash`, status peran (`owner`, `isIssuer`), riwayat chunked `getLogs` |
| **URL State** | TanStack Router (`validateSearch` + `Route.useSearch()`) | Parameter verifikasi publik (`/verify?id=...`) & filter tab |
| **Shared Connection State** | Wagmi Provider (`useAccount`, `useChainId`) | Wallet address terhubung & network aktif |
| **Local / Form UI State** | Lokal komponen (`useState`) & `localStorage` | File terpilih, progress hashing lokal, form metadata, konfirmasi privasi, preferensi tema (`dark`/`light`) |

  - **Cache / Derived State (`web/src/lib/gateway/queryKeys.ts`):**
    - Hierarki key: `['certiproof', chainId, proxyAddress, connectedAddress?, entity, ...params]` (nilai `BigInt` wajib dikonversi ke `string` agar JSON-serializable, mencegah kebocoran cache lintas akun/chain).
    - Tiered `staleTime` (`gcTime` default `5 menit`, `refetchOnWindowFocus: false`, `refetchInterval: false`): `verify` (~30 detik), `role` (~60 detik, terikat `connectedAddress`), `logs` (~2 menit).
    - Mutasi tulis sukses wajib memicu `invalidateQueries` terarah setelah receipt on-chain terkonfirmasi.
  - **Failure & Retry Boundary:**
    - Non-retry untuk penolakan tanda tangan Wallet (`4001`) atau contract revert; retry terbatas hanya untuk gangguan RPC sementara.
    - Error query di-reset melalui `useQueryErrorResetBoundary` di level boundary route.

## 6. Deployment View & Environment Policy
*(arc42 §7)*

- **Runtime Topology:** Bundel SPA statis (`web/dist/client/` dengan SPA shell `/_shell.html` dan content-hashed `assets/`) berjalan sepenuhnya di browser klien, berkomunikasi langsung via JSON-RPC ke node EVM target (`Anvil` lokal atau RPC publik Sepolia yang dibatasi domain). Hosting statis Vercel (`web/vercel.json`, Root Directory `web`) melayani `dist/client/` dengan `framework: null`, `outputDirectory: "dist/client"`, dan SPA fallback rewrite `/(.*)` → `/_shell.html`. Kontrak dideploy ke EVM sebagai `ERC1967Proxy` + kontrak implementasi.
- **Environment Parity:**

| Lingkungan | Target Chain (`chainId`) | Kontrak Target | Signing Method CLI | Konfigurasi Web (`VITE_*`) |
| :--- | :--- | :--- | :--- | :--- |
| **Local Simulation** | Anvil (`31337`) | Local `ERC1967Proxy` | Anvil local test account / Keystore | `VITE_CHAIN_ID=31337`, `VITE_RPC_URL=http://127.0.0.1:8545`, `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK` |
| **Staging / Demo** | Ethereum Sepolia (`11155111`) | Sepolia `ERC1967Proxy` (`0x06c73c5BFD7CA5E68cF9650E008f80FBf46abb36`, V1 `0x01Fd6849d24EC326Bb34bEa8001A5EB40887b0B4`, block `12317374`) | Foundry Keystore (`--account`) | `VITE_CHAIN_ID=11155111`, `VITE_RPC_URL` (public non-pruned RPC), `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK=12317374`, `VITE_EXPLORER_URL` |

- **Configuration & Secrets Policy:**
  - `web/` melakukan validasi env `VITE_*` secara *lazy fail-fast* saat akses pertama `getGatewayConfig()` / `getWagmiConfig()` (agar prerender/rute publik tanpa env wallet tetap aman), dengan tipe `ImportMetaEnv` di `web/src/vite-env.d.ts` (`VITE_CHAIN_ID`, `VITE_RPC_URL`, `VITE_CONTRACT_ADDRESS`, `VITE_DEPLOY_BLOCK`, `VITE_EXPLORER_URL`, `VITE_LOG_CHUNK_SIZE`).
  - Pisahkan `RPC_URL` (Foundry CLI) dari `VITE_RPC_URL` (terekspos di SPA klien): `VITE_RPC_URL` tidak boleh memuat API key berbayar tanpa proteksi domain dan wajib memakai endpoint Sepolia non-pruned yang mendukung `eth_getLogs` sesuai `VITE_LOG_CHUNK_SIZE`.
  - `contracts/` memakai `RPC_URL`, `PROXY_ADDRESS`, serta opsional `INITIAL_OWNER` dan `ETHERSCAN_API_KEY`, plus `--account <KEYSTORE_NAME>` untuk signing. Receipt live tercatat di `contracts/broadcast/Deploy.s.sol/11155111/run-latest.json`.
  - `.env` wajib berada di `.gitignore`; `.env.example` hanya memuat nama variabel tanpa nilai rahasia atau private key.

## 7. Crosscutting Concepts
*(arc42 §8 / @matklad)*

- **Auth & Trust Boundaries:**
  - Nol rahasia klien (tidak ada private key/seed phrase di kode maupun `VITE_*`) dan nol unggah file dokumen.
  - Kontrol akses di UI hanyalah UX guard; otorisasi sebenarnya ditegakkan on-chain (`onlyOwner`, `onlyAuthorizedIssuer`, pemisahan `Owner` vs `Issuer`, validasi penerbit asli pada pencabutan oleh Issuer).
- **Error Handling & Propagation:**
  - Seluruh error transport RPC, revert kontrak, dan penolakan Wallet dinormalisasi di `web/src/lib/gateway/errors.ts` menjadi typed domain errors sebelum mencapai `features/`.
  - Setiap alur UI memodelkan 4 state eksplisit (`loading`, `empty`, `error`, `success`) dengan pemisahan tegas antara *hashing lokal*, *RPC read*, dan *wallet TX confirmation*.
- **Observability & Logging:**
  - Jejak audit permanen bersumber dari event terindeks on-chain (`IssuerGranted`, `IssuerRevoked`, `CertificateIssued`, `CertificateRevoked`, `OwnershipTransferStarted`, `OwnershipTransferred`, `Upgraded`).
  - Log diagnostik klien/CLI dilarang keras mencatat private key, seed phrase, API key Etherscan/RPC sensitif, atau data PII di luar metadata sertifikat yang disetujui publik.
- **Validation, UUPS & Testing Invariants:**
  - **UUPS Safety:** Constructor kontrak implementasi wajib memanggil `_disableInitializers()`, `initialize(initialOwner)` memakai `initializer` atomik saat deploy Proxy, `_authorizeUpgrade` dibatasi `onlyOwner`, `renounceOwnership()` dinonaktifkan (`OwnershipRenunciationDisabled`), dan storage ERC-7201 (`erc7201:certiproof.storage.CertificateRegistry`) wajib terjaga + lolos `Upgrades.upgradeProxy` (`--ffi`).
  - **Input & Status Delegation:** Batas ukuran/format file, panjang metadata on-chain, privasi publikasi, dan prioritas status (`NOT_FOUND` / `REVOKED` / `EXPIRED` / `VALID`) mengikuti single source of truth [PRD.md](./PRD.md#skema-data-on-chain--kontrak-interaksi) & [PRD.md](./PRD.md#2-logika-state-machine--evaluasi-status-verifikasi).
  - **Testing Layer Map:**

| Layer | Toolchain | Cakupan Batas |
| :--- | :--- | :--- |
| **Smart Contract & UUPS** | Foundry (`forge test --ffi`) | Hak akses (`Owner`/`Issuer`), lifecycle sertifikat, fuzz/invariant, Init Lock (`_disableInitializers()`), Storage Layout & state preservation V1 → V2. |
| **Client Modules & UI Unit** | Vitest + `@testing-library/react` | `hasher/` (SHA-256 deterministik, validasi PDF/PNG/JPG `<= 10 MB`), `gateway/` (`queryKeys`, error mapper, mock/Anvil read/write & chunked `getLogs`), unit state komponen. |
| **End-to-End Integration** | Playwright + `@axe-core/playwright` + Anvil (`31337`) | Alur penuh tanpa Wallet (verifikasi file/ID/QR), portal Issuer/Admin (issue, revoke, role guard), error jaringan & penolakan transaksi, audit WCAG 2.2 AA, responsivitas, keyboard/zoom/reduced-motion & CWV. |
