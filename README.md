# Simulasi Interaktif PID Otomasi Industri

Proyek ini adalah simulasi antarmuka mesin manusia (HMI) berbasis web untuk sistem kendali PID pada mesin *Rotary Ore Dryer* (Pengering Bijih). Dibangun menggunakan HTML, CSS (Tailwind), dan JavaScript murni, aplikasi ini sangat cocok untuk media pembelajaran sistem otomasi dan kendali.

## Fitur Utama

- **Visualisasi Plant Area**: Animasi interaktif bergaya modern lengkap dengan efek panas, pergerakan sabuk konveyor, silinder putar, dan partikel uap.
- **Kendali PID (Proportional, Integral, Derivative)**: Simulasi nyata bagaimana mikrokontroler/PLC mengatur daya pemanas (heater) untuk mencapai dan menstabilkan suhu pada nilai target (setpoint).
- **Tuning Parameter Real-time**: Pengguna dapat mengubah nilai Kp, Ti, dan Td secara langsung untuk melihat efeknya terhadap performa sistem (kecepatan respons, *overshoot*, osilasi, dll).
- **Injeksi Gangguan (Load Disturbance)**: Mensimulasikan kondisi ekstrem (misal: material basah mendadak masuk) yang menurunkan suhu secara drastis untuk menguji ketangguhan parameter PID.
- **Data Historian & Grafik Real-time**: Plotting data Suhu Aktual (PV) terhadap Target Suhu (SP) secara langsung (live) pada elemen Canvas.
- **Ekspor Data (CSV)**: Log perekaman performa sistem yang dapat diunduh untuk keperluan analisis lebih lanjut.

## Cara Menggunakan

Aplikasi ini 100% *client-side* (berjalan sepenuhnya di browser pembaca), sehingga tidak memerlukan instalasi server atau dependensi eksternal.

1. *Clone* atau unduh (*download zip*) repository ini.
2. Buka file `index.html` menggunakan web browser modern apa saja (Google Chrome, Firefox, Microsoft Edge, Safari).
3. Anda sudah bisa langsung menggunakan simulasi, menghidupkan *power*, dan mengatur *setpoint* maupun nilai PID.



## Teknologi yang Digunakan

- **HTML5** untuk struktur dokumen.
- **Vanilla JavaScript** untuk logika komputasi fisika (FOPDT), algoritma kontrol PID, dan penggambaran grafik.
- **Tailwind CSS (via CDN)** untuk *styling* antarmuka yang cepat, modern, dan responsif.
- **HTML5 Canvas API** untuk merender grafik *Data Historian*.

## Lisensi

Proyek ini menggunakan lisensi **MIT**. Silakan gunakan, modifikasi, dan distribusikan secara bebas.
