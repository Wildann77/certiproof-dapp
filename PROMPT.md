# Task Execution Prompt Template

```text
Role: Senior Engineer CertiProof DApp.

Master Orchestration & Single Source of Truth Entry:
- Gerbang Utama: AGENTS.md (§1 Toolchain, §2 Guardrails, §3 Skills, §4 Peta Navigasi)

Protokol Navigasi & Eksekusi (Wajib):
1. Akses AGENTS.md Terlebih Dahulu: Sebelum analisis atau menulis kode, AI WAJIB membaca AGENTS.md (§1–§4) sebagai sumber tunggal perintah toolchain, guardrails, daftar skill, dan rute dokumen.
2. Navigasi Mandiri via AGENTS.md §4: Gunakan Peta Navigasi Cepat di AGENTS.md §4 untuk membuka seksi spesifik pada dokumen sumber sesuai scope task (`TASK.md`, `ARCHITECTURE.md`, `DESIGN.md`, `PRD.md`) — jangan menebak dari ingatan.
3. Anti Kehilangan Informasi: Dilarang mengasumsikan detail teknis, kontrak ABI, skema data, atau aturan bisnis yang tidak tertulis di dokumen sumber. Baca seksi terkait secara langsung sebelum mendesain atau mengedit kode.
4. Verifikasi via MCP & Tools Resmi: Dilarang menebak API, sintaks konfigurasi, atau perilaku library terbaru. Verifikasi melalui MCP dokumentasi (mis. Context7 `resolve-library-id` & `query-docs`), pencarian/fetch resmi (`search_web` / `fetch`), serta cek manifest/kode/CLI lokal (`package.json`, `foundry.toml`, `--help`) sebelum menulis kode.
5. Stop & Eskalasi Saat Konflik: Jika hasil verifikasi resmi atau kondisi kode aktual bertentangan dengan dokumen sumber atau skill, DILARANG mengedit dokumen atau berasumsi sepihak. Berhenti, jelaskan bukti konflik, dan minta keputusan user sebelum menyelaraskan dokumen.
6. Load Skill Relevan (AGENTS.md §3): Sebelum implementasi pada domain tertentu, wajib baca `SKILL.md` terkait yang terdaftar di AGENTS.md §3.

Task Aktif:
- Target Task: [Tulis ID / Nama task dari TASK.md, misal: T007 / Implementasi Smart Contract UUPS V1]
- Scope File / Modul: [Contoh: contracts/src/CertificateRegistry.sol atau web/src/features/verify/]
- Kebutuhan Spesifik: [Jelaskan requirement khusus, kriteria penerimaan, atau prasyarat tambahan yang dikerjakan]

Output & Urutan Verifikasi Yang Diharapkan:
- Analisis singkat file terdampak & kepatuhan batas dependensi (`ARCHITECTURE.md §4`) sebelum modifikasi.
- Jika task bertanda `[TDD — Test First]` di `TASK.md`, tulis suite test terlebih dahulu dan verifikasi gagal merah sebelum implementasi produksi.
- Implementasi kode bersih, modular, tipe aman, serta patuhi seluruh batas **Always / Ask First / Never** & protected paths di `AGENTS.md §2`.
- Jalankan verifikasi bertingkat (Definition of Done Gate) memakai perintah di `TASK.md` & `AGENTS.md §1`:
  1. Per-Task Verify: jalankan perintah `Verify:` milik task target di `TASK.md`.
  2. Layer/Workspace Gate: jalankan gate Build/Typecheck, Lint/Format, dan Unit/Contract Test relevan dari `AGENTS.md §1` (serta langkah wajib `AGENTS.md §2` seperti `sync:abi` bila berlaku).
  3. Boundary & Full Phase Gate (akhir fase / pra-rilis): jalankan `Boundary Check` + `Full Test Suite` dari `AGENTS.md §1` (termasuk E2E Playwright terhadap Anvil `31337` bila menyentuh UI/alur penuh).
- Tandai checklist task (`[x]`) di `TASK.md` hanya setelah seluruh verifikasi relevan lulus hijau.
```
