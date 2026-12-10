# AGENTS.md

## §1 Project Context & Commands
**CertiProof DApp** adalah aplikasi verifikasi sertifikat digital terdesentralisasi berbasis EVM Testnet dengan hash SHA-256 lokal di browser (tanpa unggah file & tanpa backend server) serta Smart Contract UUPS Proxy. Tech stack terkunci: **Foundry + Solidity `^0.8.28` (`solc = "0.8.28"`, `evm_version = "cancun"`) + OpenZeppelin Upgradeable `5.x`** (`contracts/`) dan **Bun + TanStack Start SPA + Vite 8 + React 19 + Tailwind CSS v4 + shadcn/ui + Viem/Wagmi v2 + TanStack Query** (`web/`).

- **Install:** `cd contracts && forge install` | `bun install --cwd web`
- **Dev:** `anvil` *(terminal lokal)* | `bun run --cwd web dev`
- **Build / Typecheck:** `cd contracts && forge build` | `bun run --cwd web sync:abi && bun run --cwd web build && cd web && bunx tsc --noEmit`
- **Lint / Format:** `cd contracts && forge fmt --check` | `cd web && bunx biome check .`
- **Boundary Check:** Cek batas impor `ARCHITECTURE.md §3.2` via aturan Biome / `grep -rnE` (larangan `createServerFn`, `viem`/`wagmi`/ABI mentah di `routes/`/`features/`/`components/`, atau impor silang antar `features/*`) | `cd contracts && slither .` *(opsional)*
- **Test (Unit / Integration / E2E):** `cd contracts && forge test --ffi` | `cd web && bunx vitest run` | `cd web && bunx playwright test`

## §2 Guardrails (Always / Ask First / Never)
- **Always:**
  - Baca dokumen sumber melalui `§4` sebelum merancang atau menulis kode.
  - Jalankan `bun run --cwd web sync:abi` setiap kali kontrak atau `ICertificateRegistry` berubah.
  - Jalankan verifikasi Definition of Done (`forge test --ffi`, `forge fmt --check`, `tsc --noEmit`, `biome check .`, Vitest/Playwright sesuai cakupan perubahan) setelah edit.
- **Ask First:**
  - Menambah dependensi baru di `contracts/` atau `web/`.
  - Perubahan memecah (*breaking change*) pada storage layout UUPS atau ABI publik `ICertificateRegistry`.
  - Mengubah `.env`, atau membuat file dokumentasi `.md` baru.
  - Menjalankan transaksi tulis ke jaringan publik (`forge script --broadcast`, `cast send`).
- **Never:**
  - Menulis private key, seed phrase, atau kredensial sensitif secara hardcoded di kode atau `.env.example`.
  - Mengedit manual file ABI hasil generate (`web/src/lib/gateway/abi/`) atau `web/src/routeTree.gen.ts`.
  - Melanggar batas arsitektur `ARCHITECTURE.md §3.2` (memakai `createServerFn`/backend DB, mengimpor `viem`/`wagmi`/ABI mentah di `routes/`/`features/`/`components/`, impor silang antar `features/*`, atau mengunggah file dokumen ke server eksternal).

## §3 Workspace & Companion Skills
Baca skill terkait di `.agents/skills/` sebelum implementasi atau review:
- **Architecture & Code Quality:**
  - `clean-code-principles` — prinsip SOLID, DRY, KISS, dan struktur modular sebelum desain atau refactor.
- **Smart Contract (Foundry & Solidity):**
  - `solidity-coding` — standar `pragma solidity ^0.8.28` (`solc = "0.8.28"`, `evm_version = "cancun"`), OpenZeppelin `5.x`, custom errors, NatSpec, dan event indexing.
  - `solidity-security` — proteksi private key, kontrol akses, keamanan UUPS, dan mitigasi kerentanan.
  - `solidity-testing` — standar unit, fuzz, invariant, dan upgrade test Foundry (`*.t.sol`).
  - `solidity-deploy` — standar skrip deploy/upgrade (`*.s.sol`) dan pre-deployment dry-run.
  - `solidity-checklist` — verifikasi preflight 6-lapis wajib sebelum `cast send` atau `forge script --broadcast`.
  - `solidity-debug` — investigasi transaksi gagal/revert dan state on-chain via `cast`.
- **Frontend & UI (React, Vite, TanStack, Tailwind):**
  - `frontend-engineering` — arsitektur komponen, integrasi state/gateway, dan pola testing frontend.
  - `frontend-design` — arah visual, kontras aksesibilitas, responsivitas, dan verifikasi UI lintas state.
  - `shadcn-ui` — integrasi, varian `cva`, dan kustomisasi primitif komponen `shadcn/ui` (Tailwind v4 + Radix).
  - `react-vite-best-practices` — optimasi Vite 8 (Rolldown/Oxc), React 19, code-splitting, dan performa bundle.
  - `tanstack-query-best-practices` — pola `queryOptions`, hierarki Query Key, caching, dan invalidasi mutasi.

## §4 Peta Navigasi Cepat (Quick Navigation Map)
> Dokumen sumber dikelola terpisah. Jangan menduplikasi spesifikasi di sini — buka seksi target langsung:

| Kebutuhan Konteks | Dokumen Sumber | Seksi Spesifik |
| :--- | :--- | :--- |
| Aturan bisnis, user stories, edge cases, NFR, state machine | [PRD.md](./PRD.md) | `User Stories`, `Implementation Decisions`, `Testing Decisions`, `Logic Aplikasi` |
| Stack terkunci, peta folder, batas modul, alur UUPS/Gateway, invariants | [ARCHITECTURE.md](./ARCHITECTURE.md) | `§1`–`§5` |
| Token warna/tipografi (YAML), komponen UI, dual-shell, state visual, breakpoints | [DESIGN.md](./DESIGN.md) | `YAML Tokens` & `§1`–`§9` |
| Roadmap fase, checklist ID (`T001`–`T036`), scope file, verifikasi per-task | [TASK.md](./TASK.md) | `Phase 1`–`Phase 7` |
