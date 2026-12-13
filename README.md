# CertiProof DApp

Aplikasi verifikasi sertifikat digital terdesentralisasi berbasis EVM Testnet dengan komputasi hash **SHA-256 lokal di browser** (tanpa unggah file dan tanpa server backend) serta Smart Contract **UUPS Proxy** (`ERC1967Proxy`).

## Fitur Utama

- **Verifikasi Publik Tanpa Wallet (`/`, `/verify`):**
  - **Via File:** Validasi PDF, PNG, atau JPG (`<= 10 MB`), hitung digest `SHA-256` (`bytes32`) di browser melalui Web Crypto API (`crypto.subtle`), lalu verifikasi ke kontrak via `verifyByHash`.
  - **Via Certificate ID / QR Code:** Pemindaian QR langsung ke `/verify?id=<certificateId>` untuk membaca status on-chain via `verifyById` tanpa membutuhkan Wallet.
  - **4 Status Eksplisit:** `VALID`, `REVOKED` (beserta alasan dan waktu pencabutan), `EXPIRED`, dan `NOT_FOUND`, ditambah tautan Block Explorer serta pencarian bukti transaksi on-demand (`Cari Bukti TX`).
- **Portal Authorized Issuer (`/issuer`):**
  - Koneksi multi-wallet EIP-6963, deteksi dan pindah jaringan (`31337` Anvil / `11155111` Sepolia), serta indikator peran aktif.
  - Penerbitan sertifikat (`issueCertificate`) dengan pratinjau SHA-256, konfirmasi privasi publikasi on-chain, pra-cek duplikasi hash, `TxStepper` 4 fase, dan pembuatan QR Code lokal (`qrcode.react`).
  - Riwayat penerbitan melalui chunked `getLogs` (`5.000`–`10.000` blok + *adaptive half-split*) serta pencabutan sertifikat (`revokeCertificate`) dengan alasan wajib.
- **Portal Super Admin (`/admin`):**
  - Manajemen peran Issuer (`grantIssuer` / `revokeIssuer`), transfer kepemilikan dua tahap (`transferOwnership` / `acceptOwnership`), audit sertifikat lintas Issuer, dan dukungan upgrade logika UUPS (`CertificateRegistryV2`).

## Arsitektur & Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Smart Contract** | Foundry (`forge`, `anvil`, `cast`), Solidity `^0.8.28` (`cancun`, optimizer `200`), OpenZeppelin Upgradeable `v5.7.0` (`ERC1967Proxy`, `UUPSUpgradeable`, `Ownable2StepUpgradeable`, ERC-7201 storage) |
| **Web Frontend** | Bun, TanStack Start (`spa: { enabled: true }`), TanStack Router, TanStack Query, React 19, TypeScript (`strict`), Vite 8 (Rolldown + Oxc) |
| **UI & Styling** | Tailwind CSS v4, `shadcn/ui` (`new-york`, `radix-ui`), `motion` (`LazyMotion` + `MotionConfig`), `lucide-react`, `@fontsource/{inter,newsreader,jetbrains-mono}` |
| **Web3 & Hashing** | `viem` v2, `wagmi` v2 (pemisahan Public Read vs Wallet Write client), Web Crypto API (`SHA-256`), `qrcode.react` |
| **Quality & Testing** | Biome, Vitest + React Testing Library, Playwright + `@axe-core/playwright` |

## Struktur Direktori

```text
certiproof-dapp/
├── contracts/   # Workspace Foundry: kontrak UUPS V1/V2, script Deploy/Upgrade, dan test suite
├── web/         # Workspace TanStack Start SPA, client hasher, gateway adapter, UI, dan unit/E2E tests
├── .env.example # Template variabel lingkungan tanpa rahasia
├── README.md    # Dokumentasi proyek, setup lokal Anvil, testing, dan panduan deploy Vercel
├── PRD.md       # Spesifikasi produk, user stories, aturan bisnis, dan state machine
├── ARCHITECTURE.md # Blueprint arsitektur teknis (§1–§7)
├── DESIGN.md    # Sistem desain, token tema Dark/Light, komponen, dan responsivitas
├── TASK.md      # Roadmap fase dan checklist verifikasi
└── AGENTS.md    # Panduan toolchain, guardrails, skills, dan navigasi dokumen
```

## Kontrak Ter-deploy (Ethereum Sepolia `11155111`)

- **`ERC1967Proxy`:** `0x06c73c5BFD7CA5E68cF9650E008f80FBf46abb36`
- **Implementation V1:** `0x01Fd6849d24EC326Bb34bEa8001A5EB40887b0B4`
- **Deploy Block:** `12317374`
- **Receipt:** `contracts/broadcast/Deploy.s.sol/11155111/run-latest.json`

## Prasyarat & Instalasi

Pastikan [Foundry](https://book.getfoundry.sh/) dan [Bun](https://bun.sh/) sudah terpasang.

```bash
# Pasang dependensi smart contract & web
cd contracts && forge install
bun install --cwd ../web

# Salin template env di root repo
cp .env.example .env
```

## Pengembangan Lokal (Anvil `31337`)

1. Jalankan node Anvil lokal di terminal pertama:
   ```bash
   anvil
   ```
2. Deploy kontrak proxy ke Anvil di terminal kedua (gunakan dry-run terlebih dahulu bila perlu, lalu `--broadcast`):
   ```bash
   cd contracts
   forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --ffi
   ```
3. Isi `.env` di root repo dengan output proxy lokal dan konfigurasi Anvil:
   ```env
   VITE_CHAIN_ID=31337
   VITE_RPC_URL=http://127.0.0.1:8545
   VITE_CONTRACT_ADDRESS=<ALAMAT_PROXY_LOKAL>
   VITE_DEPLOY_BLOCK=0
   VITE_EXPLORER_URL=
   VITE_LOG_CHUNK_SIZE=5000
   ```
4. Sinkronkan ABI dan jalankan web dev server (`http://localhost:5173`):
   ```bash
   bun run --cwd web sync:abi
   bun run --cwd web dev
   ```

## Build, Lint & Testing

```bash
# Smart contracts
cd contracts
forge build
forge test --ffi
forge fmt --check

# Web SPA (ABI sync, production build, typecheck, lint)
bun run --cwd web sync:abi
bun run --cwd web build
cd web
bunx tsc --noEmit
bunx biome check .

# Unit tests (Vitest) & E2E tests (Playwright + auto-spawn Anvil)
bunx vitest run
bunx playwright test
```

> **Catatan:** Saat berpindah antara `forge test` dan `forge script` di `contracts/`, jalankan `forge clean` terlebih dahulu agar direktori `out/build-info/` tetap tunggal untuk validasi OpenZeppelin Upgrades.

## Deploy ke Vercel (Static SPA / Hobby)

Aplikasi web ini dibuild sebagai **Pure Static SPA** (`web/dist/client/` dengan shell `/_shell.html`, tanpa SSR/Nitro). Konfigurasi routing fallback sudah disiapkan di [web/vercel.json](./web/vercel.json).

1. Import repository ke Vercel (**Hobby Plan**).
2. Pada **Project Settings → General**, atur:
   - **Root Directory:** `web`
   - **Framework Preset:** `Other` *(biarkan toggle Build/Install/Output Command default agar dikontrol oleh `web/vercel.json`)*
3. Tambahkan **Environment Variables** untuk Sepolia (`11155111`):
   - `VITE_CHAIN_ID` = `11155111`
   - `VITE_RPC_URL` = URL JSON-RPC Sepolia HTTPS **non-pruned** yang mendukung CORS browser & `eth_getLogs` (`5.000`–`10.000` blok), misalnya `https://sepolia.gateway.tenderly.co` *(batasi dengan HTTP Referrer bila memakai API key provider)*
   - `VITE_CONTRACT_ADDRESS` = `0x06c73c5BFD7CA5E68cF9650E008f80FBf46abb36`
   - `VITE_DEPLOY_BLOCK` = `12317374`
   - `VITE_EXPLORER_URL` = `https://sepolia.etherscan.io`
   - `VITE_LOG_CHUNK_SIZE` = `5000`
4. Deploy. Jangan masukkan variabel CLI Foundry (`RPC_URL`, `PROXY_ADDRESS`, `INITIAL_OWNER`, `ETHERSCAN_API_KEY`) atau private key ke Environment Variables Vercel.

## Keamanan & Privasi

- File sertifikat tidak pernah diunggah ke server eksternal; hanya nilai digest `SHA-256` (`bytes32`) dan metadata publik yang dicatat on-chain.
- Variabel `VITE_*` dibundle ke JavaScript klien dan terbaca publik di browser.
- Jangan pernah meng-commit `.env`, private key, seed phrase, atau file keystore ke Git.

## Dokumentasi Terkait

- [PRD.md](./PRD.md) — Aturan bisnis, user stories, dan state machine
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Arsitektur makro, batas modul, dan kebijakan environment
- [DESIGN.md](./DESIGN.md) — Token visual, tema Dark/Light, komponen, dan responsivitas
- [TASK.md](./TASK.md) — Checklist fase implementasi dan verifikasi
- [AGENTS.md](./AGENTS.md) — Toolchain, guardrails, dan peta navigasi agen
