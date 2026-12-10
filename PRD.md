# PRD

## Problem Statement

Pemalsuan sertifikat akademik, bootcamp, dan pelatihan dapat dilakukan dengan memodifikasi dokumen digital menggunakan editor PDF atau aplikasi pengolah gambar. Sementara itu, verifikasi manual kepada institusi penerbit membutuhkan waktu, rawan *human error*, dan bergantung pada ketersediaan layanan internal institusi.

Di sisi lain, pengembang pemula dan lembaga kecil sering mengalami keterbatasan dalam membangun sistem verifikasi dokumen yang transparan dan dapat diaudit karena kebutuhan infrastruktur server, pengelolaan basis data terpusat, serta biaya operasional transaksi pada jaringan blockchain utama.

## Solution

Membangun **Blockchain Certificate Verification DApp** pada jaringan blockchain pengujian (*Testnet*) sebagai prototipe verifikasi dokumen digital terdesentralisasi. Lembaga penerbit yang telah diotorisasi menghitung sidik jari digital (*hash* kriptografis SHA-256) dari file sertifikat langsung di browser, kemudian mencatat nilai hash beserta metadata ringkasnya ke Smart Contract.

File sertifikat asli tidak dikirim ke server eksternal dan tidak disimpan di penyimpanan eksternal. Penerima tetap menyimpan dokumen aslinya secara mandiri, sedangkan sistem menggunakan nilai hash untuk memeriksa kesamaan isi dokumen dengan catatan yang terdaftar di blockchain.

Verifikator publik dapat memeriksa sertifikat melalui dua metode, yaitu mengunggah file untuk membandingkan hash atau memasukkan Certificate ID/memindai QR Code untuk membaca status catatan sertifikat. Seluruh proses pembacaan dapat dilakukan tanpa akun, tanpa login, dan tanpa dompet digital (*Wallet*).

Metadata yang dicatat di blockchain bersifat publik dan tidak dapat dihapus melalui aplikasi. Oleh karena itu, informasi yang disimpan harus dibatasi pada data yang benar-benar diperlukan, dan identitas penerima hanya boleh dipublikasikan setelah penerima mendapatkan pemberitahuan serta memberikan persetujuan.

## User Stories

1. Sebagai Super Admin, saya ingin mendaftarkan alamat wallet lembaga sebagai Authorized Issuer, sehingga hanya pihak yang telah diotorisasi dapat menerbitkan sertifikat.
2. Sebagai Super Admin, saya ingin mencabut status Authorized Issuer dari suatu alamat wallet, sehingga lembaga yang tidak lagi bekerja sama tidak dapat menerbitkan sertifikat baru.
3. Sebagai Super Admin, saya ingin memastikan bahwa pencabutan status Issuer tidak membatalkan sertifikat sah yang diterbitkan sebelumnya, sehingga penerima sertifikat lama tidak dirugikan.
4. Sebagai Super Admin, saya ingin melihat daftar alamat wallet yang berstatus Authorized Issuer aktif beserta riwayat pemberian dan pencabutan aksesnya, sehingga kontrol akses dapat diaudit.
5. Sebagai Super Admin, saya ingin memindahkan hak kepemilikan kontrak (*transfer ownership*) melalui mekanisme dua tahap, sehingga wallet baru harus menerima kepemilikan sebelum transfer dinyatakan berhasil.
6. Sebagai Super Admin, saya ingin dapat meng-upgrade logika kontrak ke versi baru melalui UUPS Proxy tanpa mengubah alamat kontrak dan tanpa menghapus data sertifikat maupun status Issuer yang sudah ada, sehingga perbaikan bug atau peningkatan fitur tetap dapat dilakukan.
7. Sebagai Authorized Issuer, saya ingin menghubungkan dompet digital (*Wallet*) ke aplikasi, sehingga sistem mengenali identitas on-chain dan membuka akses halaman penerbitan sesuai hak akses.
8. Sebagai Authorized Issuer, saya ingin sistem mendeteksi jika Wallet berada di jaringan selain jaringan pengujian yang ditentukan dan menawarkan tombol pindah jaringan, sehingga saya tidak salah mengirim transaksi ke jaringan lain.
9. Sebagai Authorized Issuer, saya ingin melihat indikator status peran setelah Wallet terhubung (Owner, Issuer Aktif, atau Tidak Terotorisasi), sehingga saya mengetahui tindakan yang dapat dilakukan.
10. Sebagai Authorized Issuer, saya ingin mengunggah file sertifikat dalam format PDF, PNG, atau JPG dan menghitung hash SHA-256 langsung di browser, sehingga file asli tidak perlu dikirim ke server eksternal.
11. Sebagai Authorized Issuer, saya ingin melihat pratinjau nilai hash dokumen sebelum menandatangani transaksi, sehingga saya dapat memastikan file yang dipilih sudah benar.
12. Sebagai Authorized Issuer, saya ingin mengisi metadata sertifikat berupa nama penerima, judul program, nama penerbit, dan tanggal kedaluwarsa opsional, sehingga informasi konteks tersedia saat diverifikasi.
13. Sebagai Authorized Issuer, saya ingin mendapatkan pemberitahuan bahwa metadata sertifikat akan dipublikasikan secara permanen di blockchain dan mengonfirmasi bahwa penerima telah diberi tahu serta menyetujui publikasi identitasnya, sehingga privasi penerima tetap diperhatikan.
14. Sebagai Authorized Issuer, saya ingin sistem melakukan pengecekan awal sebelum meminta tanda tangan Wallet untuk memastikan hash dokumen belum pernah terdaftar, sehingga saya tidak membuang saldo token uji untuk transaksi yang berpotensi gagal.
15. Sebagai Authorized Issuer, saya ingin menandatangani transaksi penerbitan melalui Wallet dan melihat status progresnya (menunggu persetujuan wallet, menunggu konfirmasi blok, berhasil, atau gagal), sehingga alur transaksi transparan.
16. Sebagai Authorized Issuer, saya ingin mendapatkan Certificate ID unik, tautan verifikasi publik, QR Code yang dapat diunduh, dan tautan Block Explorer setelah transaksi berhasil, sehingga sertifikat dapat segera dibagikan kepada penerima.
17. Sebagai Authorized Issuer, saya ingin mencabut sertifikat yang pernah saya terbitkan dengan menyertakan alasan pencabutan, sehingga sertifikat yang salah input atau tidak lagi sah dapat ditandai tidak berlaku.
18. Sebagai Authorized Issuer, saya ingin sistem mencegah saya mencabut sertifikat milik Issuer lain, sehingga tidak terjadi penyalahgunaan wewenang antar lembaga.
19. Sebagai Authorized Issuer, saya ingin melihat riwayat sertifikat yang pernah saya terbitkan beserta status terkininya (Valid, Dicabut, atau Kedaluwarsa), sehingga saya dapat memantau seluruh dokumen yang telah dirilis.
20. Sebagai Super Admin, saya ingin dapat mencabut sertifikat dari Issuer mana pun, sehingga kesalahan penerbitan atau pelanggaran dapat ditangani pada tingkat administrasi tertinggi.
21. Sebagai Penerima Sertifikat, saya ingin menyalin tautan verifikasi atau menampilkan QR Code pada CV/portofolio profesional, sehingga perekrut dapat memeriksa catatan sertifikat dengan mudah.
22. Sebagai Penerima Sertifikat, saya ingin file asli yang tidak berubah dapat menghasilkan hash yang sama saat diperiksa kembali, sehingga integritas dokumen dapat diverifikasi selama kontrak dan data jaringan masih tersedia.
23. Sebagai Verifikator Publik, saya ingin membuka halaman verifikasi tanpa login, membuat akun, atau memasang Wallet, sehingga proses pemeriksaan dapat dilakukan tanpa hambatan.
24. Sebagai Verifikator Publik, saya ingin mengunggah file sertifikat yang dikirimkan pelamar agar sistem menghitung dan membandingkan hash-nya dengan catatan blockchain, sehingga saya dapat mengetahui apakah file tersebut cocok dengan dokumen yang didaftarkan.
25. Sebagai Verifikator Publik, saya ingin memverifikasi sertifikat melalui Certificate ID atau QR Code, sehingga saya dapat membaca catatan dan status sertifikat meskipun tidak memegang file aslinya.
26. Sebagai Verifikator Publik, saya ingin melihat hasil pemeriksaan dengan status yang berbeda secara jelas (**VALID**, **REVOKED**, **EXPIRED**, atau **NOT_FOUND**), sehingga tidak terjadi kesalahan interpretasi terhadap hasil verifikasi.
27. Sebagai Verifikator Publik, saya ingin melihat detail sertifikat yang terdaftar, seperti nama penerima, judul program, alamat wallet penerbit, waktu penerbitan on-chain, dan tanggal kedaluwarsa jika ada, sehingga saya dapat mencocokkan informasi dengan dokumen atau identitas pelamar.
28. Sebagai Verifikator Publik, saya ingin melihat alasan dan waktu pencabutan jika sertifikat berstatus **REVOKED**, sehingga saya memahami konteks ketidakabsahan sertifikat tersebut.
29. Sebagai Verifikator Publik, saya ingin mengklik tautan langsung menuju Block Explorer untuk melihat bukti transaksi penerbitan atau pencabutan, sehingga saya dapat melakukan pemeriksaan independen di luar aplikasi.
30. Sebagai Pengguna, saya ingin mendapatkan pesan error yang jelas dan solutif ketika transaksi dibatalkan melalui Wallet, saldo token uji tidak mencukupi, jaringan salah, atau koneksi jaringan blockchain terganggu, sehingga saya mengetahui langkah perbaikannya.
31. Sebagai Pengguna perangkat seluler, saya ingin halaman verifikasi tampil responsif dan mudah digunakan setelah memindai QR Code menggunakan kamera ponsel.
32. Sebagai Pengembang, saya ingin menjalankan seluruh kontrak dan aplikasi pada lingkungan simulasi blockchain lokal, sehingga iterasi pengembangan dan pengujian dapat dilakukan tanpa biaya transaksi jaringan publik.

## Implementation Decisions

### Arsitektur Modul Utama (Deep Modules)

Sistem dipecah menjadi empat modul utama dengan antarmuka sederhana dan tanggung jawab yang jelas agar setiap bagian dapat dikembangkan dan diuji secara terisolasi:

1. **Certificate Registry (On-Chain Core)**
   * Menggunakan arsitektur proxy dua lapis berbasis UUPS (*Universal Upgradeable Proxy Standard*): `ERC1967Proxy` menyimpan alamat kontrak permanen serta seluruh state on-chain, sedangkan kontrak implementasi mewarisi `Initializable`, `Ownable2StepUpgradeable`, dan `UUPSUpgradeable`.
   * Inisialisasi Owner awal dilakukan satu kali melalui `initialize(initialOwner)` lewat Proxy (`initializer`), sedangkan kontrak implementasi mentah wajib mengunci inisialisasi pada constructor (`_disableInitializers()`).
   * Otorisasi upgrade logika (`_authorizeUpgrade`) dibatasi hanya untuk `Owner`, sehingga hanya Super Admin yang dapat mengarahkan Proxy ke kontrak implementasi versi baru.
   * Mengenkapsulasi seluruh aturan bisnis, kontrol akses berbasis peran (`Owner` dan `Authorized Issuer`), penyimpanan data sertifikat, pencegahan duplikasi hash, serta pencabutan sertifikat secara permanen.
   * Antarmuka administrasi peran & upgrade: `initialize`, `grantIssuer`, `revokeIssuer`, `isIssuer`, `transferOwnership`, `acceptOwnership` (`renounceOwnership` dinonaktifkan), dan `upgradeToAndCall`.
   * Antarmuka siklus hidup sertifikat: `issueCertificate`, `revokeCertificate`, `verifyByHash`, `verifyById`, dan `totalCertificates`.
   * Pemilik kontrak (`Owner`) memiliki kewenangan administrasi, termasuk mengelola Issuer, meng-upgrade implementasi proxy, dan mencabut seluruh sertifikat. Owner tidak otomatis memiliki hak menerbitkan sertifikat kecuali alamatnya juga didaftarkan sebagai Issuer.
   * Issuer aktif hanya dapat menerbitkan sertifikat baru. Issuer yang statusnya dicabut tidak dapat menerbitkan sertifikat berikutnya, tetapi sertifikat yang diterbitkan ketika statusnya aktif tetap dapat diverifikasi.
   * Memancarkan event terindeks (`IssuerGranted`, `IssuerRevoked`, `CertificateIssued`, `CertificateRevoked`, `OwnershipTransferStarted`, `OwnershipTransferred`, dan `Upgraded` dari ERC-1967) untuk kebutuhan audit serta pembentukan riwayat di antarmuka pengguna.
   * Transfer kepemilikan menggunakan pola dua tahap: Owner saat ini menginisiasi transfer melalui `transferOwnership`, kemudian wallet calon Owner menyelesaikannya melalui `acceptOwnership`.

2. **Client-Side Document Hasher**
   * Modul di sisi klien (browser) yang mengubah input file biner menjadi digest hash kriptografis 256-bit menggunakan algoritma SHA-256.
   * Hash dihitung berdasarkan seluruh byte file, bukan hanya teks atau tampilan visual dokumen. Oleh karena itu, perubahan metadata dokumen, kompresi ulang, atau perubahan satu byte menghasilkan hash yang berbeda.
   * Tidak memiliki dependensi terhadap server penyimpanan file eksternal, sehingga file sertifikat tidak perlu dikirim keluar dari perangkat pengguna.
   * Mendukung format PDF, PNG, dan JPG dengan validasi tipe serta batas ukuran file maksimal 10 MB sebelum proses hashing.
   * Menangani proses hashing dan error klien dengan pesan yang jelas ketika kapabilitas kriptografi browser tidak tersedia atau pembacaan file gagal.

3. **Blockchain Gateway Adapter**
   * Mengisolasi seluruh konfigurasi koneksi jaringan blockchain, interaksi Wallet, dan pemanggilan kontrak dari komponen antarmuka pengguna.
   * Memisahkan **Public Read Client** untuk pembacaan data blockchain tanpa Wallet dan **Wallet Write Client** untuk transaksi bertanda tangan melalui Wallet.
   * Menangani deteksi identitas jaringan (*network ID*), permintaan pindah ke jaringan pengujian target, pembacaan status peran, serta pemetaan error jaringan atau transaksi menjadi pesan yang mudah dipahami.
   * Mengelola pembacaan event log dengan filter alamat kontrak, jenis event, dan parameter terindeks. Pemanggilan riwayat dilakukan secara terbatas berdasarkan rentang blok agar tidak membebani koneksi jaringan.
   * Menyediakan pengecekan awal menggunakan fungsi `verifyByHash` sebelum transaksi penerbitan, tetapi tetap mengandalkan validasi di Smart Contract sebagai perlindungan utama terhadap transaksi duplikat.

4. **Verification & Issuer Portal UI**
   * Terdiri dari dua area utama: halaman publik **Verifikasi** dan **Portal Admin/Issuer** yang menyesuaikan menu berdasarkan peran Wallet yang terhubung.
   * Halaman publik memiliki dua metode pemeriksaan, yaitu **Upload File** untuk membandingkan hash dan **Certificate ID/QR Code** untuk membaca catatan serta status sertifikat.
   * Portal Admin/Issuer menyediakan pengelolaan Issuer, penerbitan sertifikat, riwayat penerbitan, serta pencabutan sesuai hak akses.
   * Menghasilkan QR Code secara lokal di browser berdasarkan tautan verifikasi yang memuat Certificate ID.
   * Menampilkan perbedaan antara status catatan sertifikat dan kecocokan file secara tegas, sehingga pengguna tidak menganggap verifikasi berdasarkan ID sebagai bukti bahwa file yang dipegang identik dengan dokumen asli.

### Skema Data On-Chain & Kontrak Interaksi

* **Entitas Sertifikat:** Menyimpan `certificateId` (ID numerik unik berurutan), `documentHash` (digest hash kriptografis 256-bit), `issuer` (alamat wallet), `issuerName`, `recipientName`, `courseTitle`, `issuedAt` (timestamp blok), `expiresAt` (`0` jika tidak memiliki masa berlaku), `revoked` (boolean), `revokedAt`, dan `revocationReason`.
* **Indeks Pemetaan:** Menggunakan indeks kunci-nilai on-chain dari `certificateId` ke data sertifikat dan dari `documentHash` ke `certificateId`, sehingga pencarian berdasarkan ID maupun hash dapat dilakukan secara langsung tanpa iterasi seluruh sertifikat.
* **Pencegahan Duplikasi:** Satu `documentHash` hanya boleh didaftarkan satu kali. Pemeriksaan duplikasi di sisi klien berfungsi sebagai validasi awal, sedangkan kontrak tetap wajib menolak hash yang sudah terdaftar.
* **Validasi Input:** Kontrak menolak hash kosong, alamat wallet yang tidak valid, metadata wajib yang kosong, serta tanggal kedaluwarsa yang tidak berada di masa depan. Batas panjang metadata diterapkan untuk mengendalikan biaya penyimpanan on-chain (`issuerName` maks 128 byte, `recipientName` maks 128 byte, `courseTitle` maks 256 byte, dan `revocationReason` maks 256 byte).
* **Privasi Metadata:** `issuerName`, `recipientName`, `courseTitle`, dan `revocationReason` merupakan data publik yang tersimpan permanen. Sistem tidak menyimpan NIK, NIM, tanggal lahir, alamat rumah, nilai akademik, nomor telepon, atau informasi pribadi lain yang tidak diperlukan. Penerbit wajib memastikan penerima telah diberi tahu dan menyetujui publikasi identitasnya.
* **Timestamp:** Waktu penerbitan dan pencabutan menggunakan timestamp blok dalam format Unix timestamp (detik). Tanggal kedaluwarsa dikirim ke kontrak dalam format timestamp yang sama.
* **Prioritas Status:** Jika sertifikat telah dicabut, status `REVOKED` tetap menjadi hasil utama meskipun tanggal kedaluwarsanya juga telah lewat.
* **Strategi Efisiensi Jaringan:** Aplikasi tidak melakukan *polling* otomatis secara terus-menerus. Permintaan baca jaringan hanya dipicu oleh tindakan pengguna, kebutuhan pemuatan antarmuka, atau konfirmasi transaksi.
* **Riwayat Event:** Daftar Issuer dan riwayat sertifikat dibentuk dengan membaca event log dari alamat kontrak. Parameter alamat Issuer dan Certificate ID diindeks agar kueri dapat difilter. Pembacaan dilakukan berdasarkan rentang blok dan alamat kontrak, bukan dengan mengasumsikan bahwa struktur indeks kunci-nilai on-chain dapat diiterasi secara langsung.

### Non-Functional Requirements

* **Security:** Tidak ada private key, seed phrase, atau kredensial wallet yang disimpan di sisi klien, repositori kode, maupun konfigurasi lingkungan. Seluruh transaksi tulis harus ditandatangani secara eksplisit melalui Wallet pengguna.
* **Access Control:** Semua pembatasan peran wajib diperiksa di Smart Contract. Penyembunyian tombol atau menu di antarmuka pengguna bukan pengganti validasi hak akses on-chain.
* **Data Privacy:** File dokumen tidak boleh diunggah ke server eksternal. Metadata yang dipublikasikan wajib dibatasi dan disertai pemberitahuan mengenai sifat permanen data blockchain.
* **Document Integrity:** Hashing harus menggunakan algoritma SHA-256 terhadap byte file secara utuh. File yang identik harus menghasilkan hash identik, sedangkan perubahan sekecil satu byte harus menghasilkan hash yang berbeda.
* **Usability:** Halaman verifikasi publik dapat digunakan tanpa Wallet, sedangkan halaman penerbitan hanya dapat diakses oleh Wallet yang memiliki hak akses sesuai peran.
* **Responsive Design:** Halaman verifikasi dan hasil pemeriksaan harus dapat dibaca dengan baik melalui perangkat desktop maupun seluler.
* **Error Handling:** Gangguan koneksi jaringan, kegagalan Wallet, saldo token uji tidak cukup, transaksi yang ditolak pengguna, serta kegagalan pembacaan file harus ditangani dengan pesan yang informatif.
* **Resource Management:** Pembacaan event log dan pemanggilan data jaringan harus dibatasi agar tetap efisien terhadap kuota layanan koneksi blockchain.

## Testing Decisions

### Prinsip Pengujian yang Baik

Pengujian hanya memverifikasi **perilaku eksternal yang dapat diamati**, seperti nilai kembalian, perubahan status, event yang dipancarkan, hasil verifikasi, dan penolakan transaksi pada kondisi ilegal. Pengujian tidak boleh bergantung pada detail implementasi internal yang tidak memengaruhi perilaku sistem.

Tes harus tetap valid meskipun struktur internal kontrak atau komponen antarmuka diubah, serta harus segera gagal apabila aturan keamanan, integritas dokumen, atau kontrol akses dilanggar.

### Modul yang Diuji

1. **Certificate Registry (On-Chain Core — Cakupan Wajib):**
   * Kontrol akses: non-owner gagal menambah atau mencabut Issuer; non-Issuer dan Issuer yang sudah dicabut gagal menerbitkan sertifikat; Issuer lain gagal mencabut sertifikat yang bukan miliknya; Owner dapat mencabut sertifikat milik Issuer mana pun.
   * Kepemilikan: transfer ownership harus menunggu konfirmasi wallet calon Owner. Wallet yang tidak ditunjuk tidak dapat menerima kepemilikan.
   * Integritas & siklus hidup: penerbitan valid menghasilkan Certificate ID unik; hash duplikat ditolak; hash kosong dan metadata wajib kosong ditolak; tanggal kedaluwarsa yang tidak valid ditolak.
   * Status sertifikat: sertifikat yang belum dicabut dan belum kedaluwarsa berstatus `VALID`; sertifikat yang telah dicabut berstatus `REVOKED`; sertifikat yang melewati batas waktu berstatus `EXPIRED`; dan ID/hash yang tidak terdaftar berstatus `NOT_FOUND`.
   * Revocation: pencabutan menyimpan alasan dan timestamp; pencabutan kedua ditolak; Issuer yang dicabut tidak dapat menerbitkan sertifikat baru tetapi sertifikat lama tetap dapat diverifikasi.
   * Audit event: setiap perubahan peran, penerbitan, pencabutan, transfer kepemilikan, dan upgrade implementasi memancarkan event dengan parameter yang tepat.
   * Init Lock: pemanggilan `initialize()` melalui Proxy berhasil pada setup awal, pemanggilan ulang ke-2 ditolak, dan kontrak implementasi mentah terkunci melalui `_disableInitializers()`.
   * Upgrade Auth: non-owner dan Authorized Issuer gagal melakukan upgrade; hanya `Owner` yang berhasil meng-upgrade Proxy ke implementasi V2.
   * State Preservation: data sertifikat, penghitung `certificateId`, serta status Authorized Issuer tetap utuh setelah upgrade ke V2.
   * Storage Layout: kompatibilitas storage layout V1 → V2 terverifikasi aman sebelum proses upgrade dijalankan.
   * Pengujian input acak dasar untuk memastikan variasi input tidak merusak state atau melewati aturan kontrol akses.

2. **Client-Side Document Hasher (Unit Test):**
   * Memastikan file identik selalu menghasilkan hash SHA-256 yang sama.
   * Memastikan perubahan sekecil satu byte menghasilkan hash berbeda.
   * Memastikan file PDF, PNG, dan JPG dapat diproses sesuai validasi format.
   * Memastikan file dengan format tidak didukung atau ukuran di atas batas ditolak sebelum proses hashing.
   * Memastikan kegagalan pembacaan file menghasilkan error yang dapat ditangani antarmuka pengguna.

3. **Blockchain Gateway Adapter (Unit & Integration Test):**
   * Memastikan Public Read Client dapat membaca status kontrak tanpa Wallet.
   * Memastikan Wallet Write Client hanya menjalankan transaksi setelah Wallet terhubung.
   * Memastikan deteksi jaringan dan pergantian ke jaringan pengujian target berjalan sesuai kondisi Wallet.
   * Memastikan error transaksi dibatalkan, saldo tidak cukup, dan koneksi jaringan gagal dipetakan ke pesan yang sesuai.
   * Memastikan event log dapat difilter berdasarkan alamat Issuer dan Certificate ID.

4. **End-to-End Flow pada Lingkungan Simulasi Lokal:**
   * Menguji alur penuh sebelum deployment ke jaringan pengujian publik: otorisasi Issuer, penerbitan sertifikat, pembacaan status melalui Certificate ID, verifikasi file asli (hash cocok), verifikasi file yang diubah (hash tidak ditemukan), pencabutan sertifikat, dan verifikasi pasca-pencabutan (`REVOKED`).
   * Menguji akses halaman publik tanpa Wallet.
   * Menguji akses portal penerbitan menggunakan Wallet yang tidak terotorisasi.
   * Menguji skenario kedaluwarsa, gangguan koneksi jaringan, dan pembatalan transaksi oleh pengguna.

### Prior Art

Repositori ini dimulai dari nol (*greenfield*), sehingga belum ada rangkaian pengujian terdahulu di dalam kode. Pengujian kontrak mengacu pada pola standar verifikasi perilaku eksternal, meliputi simulasi akun pemanggil untuk skenario hak akses, ekspektasi penolakan transaksi untuk input atau otorisasi ilegal, serta manipulasi waktu blok untuk skenario kedaluwarsa. Pengujian aplikasi web mencakup unit test untuk fungsi hashing serta integration dan end-to-end test untuk memastikan alur antara antarmuka pengguna, Wallet, dan Smart Contract berjalan sesuai kontrak perilaku.

## Out of Scope

* Deployment ke jaringan blockchain produksi utama (*Mainnet*) dan pembayaran biaya transaksi menggunakan aset bernilai nyata.
* Penggunaan sertifikat sebagai aset token NFT maupun Soulbound Token.
* Unggah file PDF, PNG, atau JPG mentah maupun terenkripsi ke penyimpanan terdesentralisasi eksternal pada versi pertama.
* Server backend terpusat, basis data off-chain tradisional, autentikasi email/password, atau layanan pengindeksan event eksternal khusus.
* Generator desain template PDF otomatis di dalam aplikasi.
* Penerbitan massal (*batch issuance*).
* Sistem pemulihan private key atau seed phrase.
* Integrasi tanda tangan digital elektronik tersertifikasi atau pengakuan hukum sertifikat.
* Audit keamanan profesional untuk penggunaan produksi.

## Further Notes

* Pastikan alamat kontrak dan konfigurasi koneksi jaringan dikelola melalui konfigurasi lingkungan yang sesuai. Konfigurasi koneksi publik yang digunakan oleh browser bersifat terbuka bagi pengguna, sehingga penyedia koneksi perlu dilindungi dengan pembatasan domain dan pemantauan kuota.
* Jangan pernah menyimpan private key, seed phrase, atau kredensial wallet administrator di konfigurasi sisi klien maupun repositori kode publik.
* Pisahkan alamat kontrak dan konfigurasi antara lingkungan simulasi lokal dan jaringan pengujian publik. Aplikasi harus memvalidasi identitas jaringan (*network ID*) dan menolak transaksi jika jaringan Wallet tidak sesuai.
* Simpan alamat kontrak Proxy (`ERC1967Proxy` — bukan alamat kontrak implementasi), definisi antarmuka kontrak, identitas jaringan, dan nomor blok awal deployment sebagai konfigurasi aplikasi agar seluruh transaksi dan pembacaan event log tetap mengarah pada state permanen Proxy.
* Karena `Owner` memiliki kewenangan untuk mengubah logika kontrak melalui upgrade UUPS, penggunaan di luar lingkungan prototipe/pengujian disarankan mengalihkan kepemilikan ke Multisig atau `TimelockController`.
* Seluruh pengembangan dan pengujian awal dilakukan di lingkungan simulasi lokal. Jaringan pengujian publik digunakan untuk staging dan demonstrasi, bukan sebagai jaminan penyimpanan permanen atau bukti legal jangka panjang.
* Sebelum digunakan untuk kebutuhan institusi secara nyata, kontrak perlu melalui peninjauan keamanan lebih lanjut. Prototipe jaringan uji ini tidak boleh dianggap sebagai pengganti audit maupun sistem penerbitan sertifikat produksi.

### Logic Aplikasi

#### 1. Matriks Hak Akses (Role Permission Logic)

| Aksi | Super Admin (`Owner`) | Authorized Issuer | Publik (Tanpa Wallet) |
| --- | --- | --- | --- |
| Tambah / Cabut Issuer | Ya | Tidak | Tidak |
| Inisiasi Transfer Ownership | Ya | Tidak | Tidak |
| Menerima Transfer Ownership | Wallet calon Owner | Tidak | Tidak |
| Upgrade Implementasi Kontrak | Ya | Tidak | Tidak |
| Terbitkan Sertifikat | Jika juga terdaftar sebagai Issuer | Ya | Tidak |
| Cabut Sertifikat | Ya (semua sertifikat) | Ya (hanya miliknya) | Tidak |
| Lihat Riwayat Issuer | Ya | Tidak | Tidak |
| Lihat Riwayat Sertifikat Milik Sendiri | Ya (sesuai akses) | Ya | Tidak |
| Verifikasi Sertifikat | Ya | Ya | Ya |

Catatan: `Owner` tidak otomatis menjadi Issuer. Jika Owner ingin menerbitkan sertifikat, alamat wallet-nya harus terlebih dahulu didaftarkan sebagai Authorized Issuer.

#### 2. Logika State Machine & Evaluasi Status Verifikasi

Setiap sertifikat memiliki status yang dievaluasi secara dinamis saat dibaca. Status pencabutan memiliki prioritas lebih tinggi daripada status kedaluwarsa.

| Kondisi Data On-Chain | Hasil Evaluasi Status | Pesan ke Verifikator |
| --- | --- | --- |
| Hash / ID tidak ditemukan di indeks | **NOT_FOUND** | Catatan sertifikat tidak ditemukan atau file tidak cocok dengan dokumen yang terdaftar |
| Ditemukan dan `revoked == true` | **REVOKED** | Sertifikat telah dicabut beserta waktu dan alasan pencabutan |
| Ditemukan, `revoked == false`, `expiresAt != 0`, dan `waktu blok saat ini >= expiresAt` | **EXPIRED** | Sertifikat terdaftar, tetapi masa berlakunya sudah berakhir |
| Ditemukan, `revoked == false`, dan (`expiresAt == 0` atau `waktu blok saat ini < expiresAt`) | **VALID** | Sertifikat terdaftar, belum dicabut, dan masih dalam masa berlaku |

Catatan interpretasi:

* **VALID** menunjukkan catatan sertifikat terdaftar, belum dicabut, dan belum kedaluwarsa. Status ini bukan bukti independen bahwa seluruh informasi akademik atau identitas penerbit benar di dunia nyata.
* **NOT_FOUND** tidak secara otomatis berarti pemalsuan. Status ini hanya menyatakan bahwa hash atau ID tidak ditemukan pada kontrak yang diperiksa.
* Verifikasi dengan Certificate ID/QR hanya memeriksa catatan dan status sertifikat. Verifikasi dengan file memeriksa kecocokan hash sekaligus status catatan sertifikat.
* Ketika sertifikat telah dicabut, hasil tetap **REVOKED**, meskipun tanggal kedaluwarsanya juga sudah lewat.

#### 3. Alur Logika End-to-End

1. **Logika Hashing Lokal (Integritas Dokumen):**  
   Saat file dipilih, baik pada proses penerbitan maupun verifikasi, browser membaca seluruh byte file dan menghitung digest **SHA-256** menjadi nilai hash 256-bit. Hash dihitung dari isi biner file secara keseluruhan. Perubahan satu byte, metadata dokumen, atau proses ekspor ulang dapat menghasilkan hash berbeda. Dengan demikian, dokumen yang secara visual tampak sama belum tentu memiliki hash yang sama.

2. **Logika Penerbitan Sertifikat (Write Flow):**  
   Issuer menghubungkan Wallet → Gateway memvalidasi identitas jaringan pengujian dan status `isIssuer` → Issuer memilih file → Hasher memvalidasi format dan ukuran file lalu menghasilkan `documentHash` → Issuer mengisi metadata serta mengonfirmasi pemberitahuan dan persetujuan publikasi identitas penerima → Gateway menjalankan pra-cek `verifyByHash` untuk memeriksa duplikasi → Jika belum terdaftar, Wallet meminta tanda tangan transaksi `issueCertificate` → Kontrak memvalidasi ulang hak akses, hash duplikat, input wajib, dan tanggal kedaluwarsa → State disimpan dan event `CertificateIssued` dipancarkan → UI menampilkan Certificate ID, tautan verifikasi, QR Code, serta tautan Block Explorer.

3. **Logika Verifikasi Publik (Read Flow — Tanpa Wallet):**  
   Verifikator membuka halaman publik atau memindai QR Code yang mengisi parameter Certificate ID secara otomatis. Jika menggunakan file, browser menghitung SHA-256 lalu memanggil `verifyByHash`. Jika menggunakan ID, aplikasi langsung memanggil `verifyById` melalui Public Read Client tanpa meminta koneksi Wallet. Smart Contract mengevaluasi status berdasarkan tabel state machine → UI menampilkan status catatan sertifikat dan detail on-chain. Pada metode upload file, UI juga menampilkan apakah hash dokumen cocok dengan catatan yang terdaftar → Halaman menyediakan tautan menuju Block Explorer.

4. **Logika Pencabutan (Revocation Flow):**  
   Issuer atau Admin memilih sertifikat yang belum dicabut, baik yang masih berlaku maupun yang sudah kedaluwarsa, kemudian mengisi alasan pencabutan → Wallet meminta tanda tangan transaksi `revokeCertificate` → Kontrak memverifikasi bahwa pemanggil merupakan Owner atau Issuer asli, sertifikat tersedia, dan belum dicabut → Kontrak menandai `revoked = true`, menyimpan `revokedAt` dan `revocationReason`, kemudian memancarkan event `CertificateRevoked` → Seluruh pemeriksaan berikutnya mengembalikan status `REVOKED`.

5. **Logika Pengelolaan Authorized Issuer (Issuer Management Flow):**  
   Owner memilih alamat wallet untuk diberikan atau dicabut aksesnya → Wallet meminta tanda tangan transaksi `grantIssuer` atau `revokeIssuer` → Kontrak memvalidasi kewenangan Owner dan memperbarui status Issuer → Event `IssuerGranted` atau `IssuerRevoked` dipancarkan → Antarmuka pengguna membaca event log melalui Gateway untuk membentuk daftar Issuer aktif dan riwayat perubahan akses. Pencabutan Issuer tidak mengubah status sertifikat yang telah diterbitkan sebelumnya.

6. **Logika Riwayat Sertifikat (History Flow):**  
   Issuer membuka halaman riwayat → Gateway membaca event `CertificateIssued` berdasarkan alamat Issuer dan rentang blok kontrak → Antarmuka membentuk daftar Certificate ID yang pernah diterbitkan → Status terkini setiap sertifikat dibaca melalui fungsi kontrak berdasarkan ID → Jika ada pencabutan, informasi event `CertificateRevoked` digunakan untuk melengkapi riwayat → UI menampilkan data secara terbatas dan memberikan pesan ketika koneksi jaringan gagal membaca event log.
