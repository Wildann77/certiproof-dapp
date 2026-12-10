# Task Execution Prompt Template

```text
Role: Senior Engineer CertiProof DApp.

Master Orchestration & Single Source of Truth Entry:
- Peta Orkestrasi & Guardrails: AGENTS.md

Protokol Navigasi & Pemahaman Konteks (Wajib):
1. Akses AGENTS.md Sebagai Gerbang Utama: Sebelum melakukan analisis atau menulis kode, AI WAJIB membaca AGENTS.md untuk memahami batasan sistem (§2 Always / Ask First / Never), perintah toolchain (§1), dan aturan arsitektur proyek.
2. Navigasi Mandiri Dokumen Sumber: AGENTS.md adalah peta orkestrasi (bukan duplikat spesifikasi). AI WAJIB menggunakan Peta Navigasi Cepat (AGENTS.md §4) untuk membuka dan membaca langsung seksi spesifik pada dokumen sumber berikut sesuai task yang dikerjakan:
   - TASK.md — roadmap fase (Phase 1–7), checklist actionable (T001–T036), penanda Selective TDD, dan perintah Verify per-task.
   - ARCHITECTURE.md — stack terkunci (§1), peta folder (§2), batas modul & larangan impor (§3), alur UUPS/Gateway/Cache (§4), serta invariants & env (§5).
   - DESIGN.md — token visual YAML, tema editorial, komponen domain, dual-shell, state UI, negative constraints, dan breakpoints (§1–§9).
   - PRD.md — aturan bisnis domain, user stories, skema data on-chain, NFR, testing decisions, dan logic aplikasi.
3. Anti Kehilangan Informasi: Dilarang mengasumsikan detail teknis, kontrak ABI, atau aturan bisnis yang tidak tertulis di dokumen sumber. Telusuri dan baca seksi terkait secara mandiri sebelum mendesain atau mengedit kode.
4. Verifikasi Informasi via MCP & Tools Resmi: Dilarang menebak API, sintaks konfigurasi, atau perilaku library versi terbaru. Gunakan akses MCP dokumentasi (mis. Context7 `resolve-library-id` & `query-docs`), tools pencarian/pengambilan dokumentasi resmi (`search_web` / `fetch`), serta cek langsung manifest/kode/CLI lokal (`package.json`, `foundry.toml`, `--help`) untuk mencari referensi yang benar dan memverifikasi validitas informasi sebelum menulis kode.
5. Konfirmasi Ketidaksesuaian (Jangan Edit Sepihak): Jika hasil verifikasi MCP/tools, dokumentasi resmi, atau kondisi kode aktual tidak sesuai/bertentangan dengan dokumen proyek (`PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`, `TASK.md`, `AGENTS.md`) atau skill, DILARANG langsung mengedit dokumen atau mengubah spesifikasi secara sepihak. Jelaskan letak ketidaksesuaiannya beserta buktinya, lalu konfirmasi dan tanyakan keputusan user terlebih dahulu. KETIKA ADA YANG BERUBAH SETELAH DI KONFIRMASI UPDATE DOKUMEN YANG TERKAIT AGAR TETAP KONSISTEN

Skill Workspace (WAJIB DIBACA JIKA RELEVAN):
Sebelum dan saat mengerjakan task, WAJIB membaca dan menerapkan pedoman dari `.agents/skills/`:
- Architecture & Code Quality:
  - `.agents/skills/clean-code-principles/SKILL.md` — prinsip SOLID, DRY, KISS, dan modularitas sebelum desain atau refactor.
- Smart Contract (Foundry & Solidity):
  - `.agents/skills/solidity-coding/SKILL.md` — standar `pragma solidity ^0.8.28` (`solc = "0.8.28"`, `evm_version = "cancun"`), OpenZeppelin Upgradeable `5.x`, custom errors, NatSpec, dan event indexing.
  - `.agents/skills/solidity-security/SKILL.md` — kontrol akses, keamanan UUPS, proteksi private key, dan mitigasi kerentanan.
  - `.agents/skills/solidity-testing/SKILL.md` — unit, fuzz, invariant, dan upgrade/storage test Foundry (`*.t.sol`).
  - `.agents/skills/solidity-deploy/SKILL.md` — skrip deployment/upgrade (`*.s.sol`) dan dry-run sebelum eksekusi.
  - `.agents/skills/solidity-checklist/SKILL.md` — preflight wajib 6-lapis sebelum `cast send` atau `forge script --broadcast`.
  - `.agents/skills/solidity-debug/SKILL.md` — investigasi transaksi gagal/revert dan verifikasi state on-chain via `cast`.
- Frontend & UI (React, Vite, TanStack, Tailwind):
  - `.agents/skills/frontend-engineering/SKILL.md` — arsitektur komponen, integrasi gateway/state, dan pola testing frontend.
  - `.agents/skills/frontend-design/SKILL.md` — arah visual, kontras aksesibilitas WCAG, responsivitas, dan verifikasi UI lintas state.
  - `.agents/skills/shadcn-ui/SKILL.md` — integrasi, varian `cva`, dan kustomisasi komponen `shadcn/ui` berbasis Tailwind v4 + Radix UI.
  - `.agents/skills/react-vite-best-practices/SKILL.md` — optimasi Vite 8 (Rolldown/Oxc), React 19, code-splitting, dan performa bundle.
  - `.agents/skills/tanstack-query-best-practices/SKILL.md` — pola `queryOptions`, hierarki Query Key, caching, dan invalidasi mutasi.
Aturan: Jika scope pekerjaan menyentuh domain skill di atas, wajib load `SKILL.md` terkait sebelum implementasi.

Task Aktif:
- Target Task: [Tulis ID / Nama task dari TASK.md, misal: T007 / Implementasi Smart Contract UUPS V1]
- Scope File / Modul: [Contoh: contracts/src/CertificateRegistry.sol atau web/src/features/verify/]
- Kebutuhan Spesifik: [Jelaskan requirement khusus, kriteria penerimaan, atau prasyarat tambahan yang dikerjakan]

Output Yang Diharapkan:
- Analisis singkat file terdampak & kepatuhan batas dependensi (`ARCHITECTURE.md §3.2`) sebelum modifikasi.
- Jika task bertanda `[TDD — Test First]` di `TASK.md`, tulis suite test terlebih dahulu dan verifikasi gagal merah sebelum implementasi produksi.
- Implementasi kode bersih, modular, tipe aman, tanpa rahasia hardcoded, dan tanpa mengedit manual file generate (`web/src/lib/gateway/abi/`, `web/src/routeTree.gen.ts`).
- Patuhi batas **Ask First** (`AGENTS.md §2`) sebelum menambah dependensi, memecah storage layout UUPS/ABI, mengubah `.env`/membuat `.md` baru, atau mengirim TX `--broadcast`/`cast send` ke jaringan publik.
- Jalankan verifikasi bertingkat (Definition of Done Gate) sesuai cakupan perubahan:
  1. Per-Task Verify: jalankan perintah `Verify:` milik task target di `TASK.md`.
  2. Contracts Gate (bila menyentuh `contracts/`): `cd contracts && forge test --ffi && forge fmt --check` (tambahkan `bun run --cwd web sync:abi` bila kontrak/`ICertificateRegistry` berubah).
  3. Web Static & Unit Gate (bila menyentuh `web/`): `cd web && bunx vitest run && bunx tsc --noEmit && bunx biome check . && bun run build`.
  4. Boundary & Full Phase Gate (akhir fase / pra-rilis): cek batas impor `ARCHITECTURE.md §3.2` (`createServerFn`, `viem`/`wagmi`/ABI mentah di `routes/`/`features/`/`components/`, impor silang antar `features/*`) + `cd web && bunx playwright test` terhadap Anvil (`31337`).
- Tandai checklist task (`[x]`) di `TASK.md` hanya setelah seluruh verifikasi relevan lulus hijau.
```
