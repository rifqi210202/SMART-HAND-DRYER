# Krisbow KW18-620 — Smart Jet Hand Dryer 3D Studio

Visualisasi model 3D interaktif berpresisi tinggi untuk **Smart Jet Hand Dryer Krisbow KW18-620** yang dibangun menggunakan React, TypeScript, dan Three.js. Model ini merekonstruksi seluruh detail fisik dari enam sudut referensi (depan, 3/4, samping, belakang, atas, dan bawah), dilengkapi layar LCD digital interaktif, kontrol sentuh kapasitif, pencahayaan studio PBR realistis, serta fitur ekspor langsung ke format **`.glb` (Binary glTF 2.0)**.

---

## Spesifikasi Perangkat

| Parameter | Spesifikasi |
| --- | --- |
| **Model** | Krisbow Jet Hand Dryer `KW18-620` |
| **Tegangan Input** | `220–240V ~ 50/60Hz` |
| **Daya Terukur** | `1650W` |
| **Tingkat Proteksi Air** | `IPX4` (Tahan percikan air untuk area kamar mandi) |
| **Rentang Suhu Udara** | `25°C – 55°C` (Mode Dingin & Mode Hangat) |
| **Kecepatan Aliran Udara** | `60 – 100 m/s` (`ECO 65 m/s` · `NORMAL 82 m/s` · `TURBO 98 m/s`) |
| **Skala Fisik Model 3D** | `0.30 m (L) × 0.685 m (T) × 0.225 m (D)` |

---

## Fungsi & Fitur Utama Smart Hand Dryer

### 1. Layar LCD Digital Jernih (High-DPI)
Terintegrasi pada panel kaca hitam melengkung di bagian atas nosel udara dengan tampilan real-time:
- **Indikator Suhu Udara (`°C`)**: Menampilkan suhu aktual yang bertransisi mulus menuju suhu target lengkap dengan status `MODE DINGIN` atau `MODE HANGAT`.
- **Indikator Kecepatan Angin (`m/s`)**: Menampilkan kecepatan semburan udara beserta grafik batang 8 segmen yang bergerak dinamis saat proses pengeringan berlangsung.
- **Status Operasi & Hitung Mundur**: Menampilkan kondisi `STANDBY`, mode kecepatan (`ECO` / `NORMAL` / `TURBO`), atau hitung mundur siklus pengeringan (`AKTIF 10s`).

### 2. Kontrol Sentuh Kapasitif Responsif (Langsung di Model 3D)
Pengguna dapat mengetuk langsung 4 tombol sentuh kapasitif pada permukaan layar LCD 3D (dengan umpan balik cahaya tekan dan bunyi bip audio prosedural):
- **`PWR` (Daya)**: Menghidupkan atau memasukkan perangkat ke mode *standby*.
- **`LED` (Lampu)**: Menyalakan atau mematikan lampu LED indikator biru.
- **`SUHU` (Temperatur)**: Mengubah target suhu udara secara bertahap (`25°C → 35°C → 45°C → 55°C`).
- **`ANGIN` (Kecepatan)**: Berpindah mode semburan angin (`ECO` → `NORMAL` → `TURBO`).

### 3. Lampu LED Indikator Biru 17-Segmen (Nyala / Mati)
- Lengkung lampu LED biru 17 segmen pada mahkota atas perangkat dengan lensa difuser optik transparan.
- Dilengkapi pencahayaan dinamis nyata (*PointLight*) yang memancarkan pendaran biru lembut ke bagian atas bodi dan ruang rongga pengeringan saat menyala, serta meredup bersih saat dimatikan.
- Dapat dikontrol melalui tombol sentuh LCD, panel kontrol bawah, atau klik langsung pada lampu LED 3D.

### 4. Sensor Tangan Inframerah & Simulasi Pengeringan Dual-Blade
- **Aktivasi Sensor IR**: Klik langsung di dalam rongga tangan berbentuk U atau tekan tombol **Tes Sensor** untuk menjalankan siklus pengeringan otomatis selama 10 detik.
- **Aliran Udara Dual-Blade**: Partikel aliran udara berkecepatan tinggi keluar dari celah nosel depan dan belakang, dengan kecepatan dan warna visual (biru dingin hingga oranye hangat) yang menyesuaikan pengaturan suhu serta kecepatan angin.
- **Audio Motor Prosedural**: Sintesis suara motor *brushless* dan hembusan jet udara menggunakan Web Audio API yang nada dan volumenya berubah secara real-time mengikuti kecepatan angin (dapat dibisukan kapan saja).

### 5. Komponen Mekanis & Perawatan Interaktif
- **Baki Penampung Air (*Drip Water Tray*)**: Baki polikarbonat asap semi-transparan dengan sekat internal, kolom drainase, dan simulasi permukaan air. Klik langsung pada baki atau gunakan tombol kontrol untuk menarik baki keluar/masuk.
- **Akses Filter HEPA Samping**: Pintu penutup berbentuk huruf D di sisi kiri atas bodi yang dapat dibuka secara mulus untuk memperlihatkan kartrid filter HEPA berlipat di bagian dalam.
- **Detail Chassis Belakang & Bawah**: Dilengkapi tulang penguat cetakan, 2 lubang gantungan dinding (*keyhole mount*), 4 kaki karet, jalur kabel daya beserta klip penjepit, plat spesifikasi metalik `KW18-620`, serta 2 kisi hisap udara bawah dan panel servis.

---

## Fitur Studio 3D & Ekspor `.GLB`

- **Pencahayaan Studio PBR Realistis**: Menggunakan `RoomEnvironment` PMREM, rig pencahayaan 3 titik (*Key*, *Fill*, *Rim*), *softbox* `RectAreaLight`, dan bayangan kontak dasar.
- **3 Preset Pencahayaan**: `Terang` (studio produk bersih), `Dramatis` (sorotan gelap agar LED dan LCD menonjol), dan `Hangat` (nuansa kamar mandi modern).
- **7 Sudut Kamera Cepat**: `3/4 Utama`, `Depan`, `Samping`, `Belakang`, `Atas`, `Bawah`, dan *close-up* `Panel LCD` dengan transisi kamera yang halus.
- **Mode Tampilan Bersih**: Panel kontrol bawah dapat dilipat (`Sembunyikan Kontrol` atau tombol keyboard `H`) agar area 3D tampil penuh tanpa halangan.
- **Ekspor Format `.GLB`**: Tekan tombol **Unduh .GLB** di pojok kanan atas untuk mengunduh model lengkap beserta material PBR dan seluruh tekstur tertanam ke file `krisbow-kw18-620-jet-hand-dryer.glb` yang siap dibuka di Blender, Unity, Unreal Engine, atau penampil glTF lainnya.

---

## Menjalankan Proyek Secara Lokal

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev

# 3. Bangun untuk produksi
npm run build
```

## Teknologi yang Digunakan

- **React 19** & **TypeScript**
- **Three.js** (`WebGLRenderer`, `OrbitControls`, `RoomEnvironment`, `RectAreaLight`, `GLTFExporter`)
- **Tailwind CSS v4** & **Lucide Icons**
- **Web Audio API** (sintesis audio prosedural tanpa aset eksternal)
