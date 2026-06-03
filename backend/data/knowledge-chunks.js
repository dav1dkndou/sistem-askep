/**
 * KNOWLEDGE CHUNKS - Referensi SDKI/SLKI/SIKI
 * =============================================
 * Data dipecah menjadi chunks terstruktur per "pathway" diagnosis.
 * Setiap chunk berisi: diagnosis (SDKI) + luaran (SLKI) + intervensi (SIKI)
 * yang saling terkait, sehingga RAG bisa mengambil pathway yang relevan.
 *
 * Setiap chunk punya metadata untuk filtering dan field `text` untuk embedding.
 */

const KNOWLEDGE_CHUNKS = [
  // ================================================================
  // CHUNK 1: Bersihan Jalan Napas Tidak Efektif (D.0001)
  // ================================================================
  {
    id: 'pathway-D0001',
    category: 'Fisiologis',
    subcategory: 'Respirasi',
    diagnosis_code: 'D.0001',
    diagnosis_name: 'Bersihan Jalan Napas Tidak Efektif',
    related_slki: ['L.01001'],
    related_siki: ['I.01011', 'I.01014'],
    keywords: ['batuk', 'sputum', 'jalan napas', 'mengi', 'wheezing', 'ronkhi', 'dispnea', 'sekret', 'lendir', 'napas', 'respirasi', 'paru', 'bronkus', 'obstruksi'],
    text: `[SDKI D.0001] Bersihan Jalan Napas Tidak Efektif
Definisi: Ketidakmampuan membersihkan sekret atau obstruksi jalan napas untuk mempertahankan jalan napas tetap paten.

Penyebab Fisiologis: Spasme jalan napas, Hipersekresi jalan napas, Disfungsi neuromuskuler, Benda asing dalam jalan napas, Adanya jalan napas buatan, Sekresi yang tertahan, Hiperplasia dinding jalan napas, Proses infeksi, Respon alergi, Efek agen farmakologis (mis. anastesi).
Penyebab Situasional: Merokok aktif, Merokok pasif, Terpajan polutan.

Tanda & Gejala Mayor Objektif: Batuk tidak efektif, Tidak mampu batuk, Sputum berlebih, Mengi/wheezing/ronkhi kering, Mekonium di jalan napas (neonatus).
Tanda & Gejala Minor Subjektif: Dispnea, Sulit bicara, Ortopnea.
Tanda & Gejala Minor Objektif: Gelisah, Sianosis, Bunyi napas menurun, Frekuensi napas berubah, Pola napas berubah.

Kondisi Klinis: Gullain Barre syndrome, Sklerosis multipel, Myasthenia gravis, Prosedur diagnostik, Depresi SSP, Cedera kepala, Stroke, Kuadriplegia, Sindrom aspirasi mekonium, Infeksi saluran napas.

[SLKI L.01001] Bersihan Jalan Napas - Ekspektasi: Meningkat
Kriteria Hasil: Batuk efektif meningkat, Produksi sputum menurun, Mengi menurun, Wheezing menurun, Dispnea menurun, Ortopnea menurun, Sulit bicara menurun, Sianosis menurun, Gelisah menurun, Frekuensi napas membaik (16-20x/menit), Pola napas membaik (reguler).

[SIKI I.01011] Manajemen Jalan Napas
Observasi: Monitor pola napas (frekuensi, kedalaman, usaha napas), Monitor bunyi napas tambahan (gurgling, mengi, wheezing, ronkhi), Monitor sputum (jumlah, warna, aroma).
Terapeutik: Pertahankan kepatenan jalan napas dengan head-tilt dan chin-lift, Posisikan semi-Fowler/Fowler, Berikan minum hangat, Fisioterapi dada, Penghisapan lendir <15 detik, Hiperoksigenasi sebelum penghisapan endotrakeal, Berikan oksigen jika perlu.
Edukasi: Anjurkan asupan cairan 2000 ml/hari, Ajarkan teknik batuk efektif.
Kolaborasi: Kolaborasi pemberian bronkodilator, ekspektoran, mukolitik.

[SIKI I.01014] Pemantauan Respirasi
Observasi: Monitor frekuensi/irama/kedalaman/upaya napas, Monitor pola napas (bradipnea, takipnea, hiperventilasi, Kussmaul, Cheyne-Stokes), Monitor kemampuan batuk efektif, Monitor produksi sputum, Monitor sumbatan jalan napas, Palpasi kesimetrisan ekspansi paru, Auskultasi bunyi napas, Monitor saturasi oksigen, Monitor AGD, Monitor x-ray toraks.
Terapeutik: Atur interval pemantauan sesuai kondisi, Dokumentasikan hasil.
Edukasi: Jelaskan tujuan dan prosedur, Informasikan hasil pemantauan.`
  },

  // ================================================================
  // CHUNK 2: Gangguan Pertukaran Gas (D.0003)
  // ================================================================
  {
    id: 'pathway-D0003',
    category: 'Fisiologis',
    subcategory: 'Respirasi',
    diagnosis_code: 'D.0003',
    diagnosis_name: 'Gangguan Pertukaran Gas',
    related_slki: ['L.01003'],
    related_siki: ['I.01014', 'I.01026'],
    keywords: ['pertukaran gas', 'oksigen', 'CO2', 'PCO2', 'PO2', 'AGD', 'hipoksia', 'sianosis', 'takikardia', 'pH', 'asma', 'PPOK', 'pneumonia', 'napas cuping hidung', 'dispnea'],
    text: `[SDKI D.0003] Gangguan Pertukaran Gas
Definisi: Kelebihan atau kekurangan oksigenasi dan/atau eliminasi karbondioksida pada membran alveolus-kapiler.

Penyebab: Ketidakseimbangan ventilasi-perfusi, Perubahan membran alveolus-kapiler.

Tanda & Gejala Mayor Subjektif: Dispnea.
Tanda & Gejala Mayor Objektif: PCO2 meningkat/menurun, PO2 menurun, Takikardia, pH arteri meningkat/menurun, Bunyi napas tambahan.
Tanda & Gejala Minor Subjektif: Pusing, Penglihatan kabur.
Tanda & Gejala Minor Objektif: Sianosis, Diaforesis, Gelisah, Napas cuping hidung, Pola napas abnormal, Warna kulit abnormal, Kesadaran menurun.

Kondisi Klinis: PPOK, Gagal jantung kongestif, Asma, Pneumonia, Tuberkulosis paru, Penyakit membran hialin, Asfiksia, PPHN, Prematuritas, Infeksi saluran napas.

[SLKI L.01003] Pertukaran Gas - Ekspektasi: Meningkat
Kriteria Hasil: Tingkat kesadaran meningkat, Dispnea menurun, Bunyi napas tambahan menurun, Pusing menurun, Penglihatan kabur menurun, Diaforesis menurun, Gelisah menurun, Napas cuping hidung menurun, PCO2 membaik (35-45 mmHg), PO2 membaik (80-100 mmHg), Takikardia membaik, pH arteri membaik (7.35-7.45), Sianosis membaik, Pola napas membaik, Warna kulit membaik.

[SIKI I.01014] Pemantauan Respirasi
Observasi: Monitor frekuensi/irama/kedalaman/upaya napas, Monitor pola napas, Monitor kemampuan batuk efektif, Monitor produksi sputum, Monitor sumbatan jalan napas, Palpasi kesimetrisan ekspansi paru, Auskultasi bunyi napas, Monitor saturasi oksigen, Monitor AGD, Monitor x-ray toraks.
Terapeutik: Atur interval pemantauan sesuai kondisi, Dokumentasikan hasil.

[SIKI I.01026] Terapi Oksigen
Observasi: Monitor kecepatan aliran oksigen, Monitor posisi alat terapi oksigen, Monitor efektivitas terapi oksigen (oksimetri, AGD), Monitor tanda hipoventilasi, Monitor toksikasi oksigen dan atelektasis, Monitor kecemasan akibat terapi oksigen, Monitor integritas mukosa hidung.
Terapeutik: Bersihkan sekret pada mulut/hidung/trakea, Pertahankan kepatenan jalan napas, Siapkan dan atur peralatan oksigen, Berikan oksigen tambahan, Tetap berikan oksigen saat transportasi, Gunakan perangkat oksigen sesuai mobilitas.
Edukasi: Ajarkan cara menggunakan oksigen di rumah.
Kolaborasi: Kolaborasi penentuan dosis oksigen, Kolaborasi penggunaan oksigen saat aktivitas/tidur.`
  },

  // ================================================================
  // CHUNK 3: Pola Napas Tidak Efektif (D.0005)
  // ================================================================
  {
    id: 'pathway-D0005',
    category: 'Fisiologis',
    subcategory: 'Respirasi',
    diagnosis_code: 'D.0005',
    diagnosis_name: 'Pola Napas Tidak Efektif',
    related_slki: ['L.01004'],
    related_siki: ['I.01014'],
    keywords: ['pola napas', 'ventilasi', 'ekspirasi', 'inspirasi', 'takipnea', 'bradipnea', 'hiperventilasi', 'kussmaul', 'cheyne-stokes', 'otot bantu napas', 'dispnea', 'pursed-lip', 'cuping hidung', 'obesitas', 'kecemasan'],
    text: `[SDKI D.0005] Pola Napas Tidak Efektif
Definisi: Inspirasi dan/atau ekspirasi yang tidak memberikan ventilasi adekuat.

Penyebab: Depresi pusat pernapasan, Hambatan upaya napas (nyeri saat bernapas, kelemahan otot pernapasan), Deformitas dinding dada, Deformitas tulang dada, Gangguan neuromuskular, Gangguan neurologis, Imaturitas neurologis, Penurunan energi, Obesitas, Posisi tubuh menghambat ekspansi paru, Sindrom hipoventilasi, Kerusakan inervasi diafragma, Cedera medula spinalis, Efek agen farmakologis, Kecemasan.

Tanda & Gejala Mayor Subjektif: Dispnea.
Tanda & Gejala Mayor Objektif: Penggunaan otot bantu pernapasan, Fase ekspirasi memanjang, Pola napas abnormal (takipnea, bradipnea, hiperventilasi, kussmaul, cheyne-stokes).
Tanda & Gejala Minor Subjektif: Ortopnea.
Tanda & Gejala Minor Objektif: Pernapasan pursed-lip, Pernapasan cuping hidung, Diameter thoraks anterior-posterior meningkat, Ventilasi semenit menurun, Kapasitas vital menurun, Tekanan ekspirasi/inspirasi menurun, Ekskursi dada berubah.

[SLKI L.01004] Pola Napas - Ekspektasi: Membaik
Kriteria Hasil: Ventilasi semenit meningkat, Kapasitas vital meningkat, Diameter thoraks anterior-posterior meningkat, Tekanan ekspirasi meningkat, Tekanan inspirasi meningkat, Dispnea menurun, Penggunaan otot bantu napas menurun, Pemanjangan fase ekspirasi menurun, Ortopnea menurun, Pernapasan pursed-lip menurun, Pernapasan cuping hidung menurun, Frekuensi napas membaik (16-20x/menit), Kedalaman napas membaik, Ekskursi dada membaik.

[SIKI I.01014] Pemantauan Respirasi
Observasi: Monitor frekuensi/irama/kedalaman/upaya napas, Monitor pola napas, Monitor kemampuan batuk efektif, Monitor produksi sputum, Monitor sumbatan jalan napas, Palpasi kesimetrisan ekspansi paru, Auskultasi bunyi napas, Monitor saturasi oksigen, Monitor AGD, Monitor x-ray toraks.
Terapeutik: Atur interval pemantauan sesuai kondisi, Dokumentasikan hasil.
Edukasi: Jelaskan tujuan dan prosedur, Informasikan hasil pemantauan.`
  },

  // ================================================================
  // CHUNK 4: Nyeri Akut (D.0077)
  // ================================================================
  {
    id: 'pathway-D0077',
    category: 'Fisiologis',
    subcategory: 'Nyeri dan Kenyamanan',
    diagnosis_code: 'D.0077',
    diagnosis_name: 'Nyeri Akut',
    related_slki: ['L.08066'],
    related_siki: ['I.08238'],
    keywords: ['nyeri', 'sakit', 'meringis', 'gelisah', 'nadi meningkat', 'sulit tidur', 'tekanan darah meningkat', 'protektif', 'inflamasi', 'iskemia', 'trauma', 'operasi', 'post-op', 'analgetik'],
    text: `[SDKI D.0077] Nyeri Akut
Definisi: Pengalaman sensorik atau emosional yang berkaitan dengan kerusakan jaringan aktual atau fungsional, dengan onset mendadak atau lambat dan berintensitas ringan hingga berat yang berlangsung kurang dari 3 bulan.

Penyebab: Agen pencedera fisiologis (inflamasi, iskemia, neoplasma), Agen pencedera kimiawi (terbakar, bahan kimia iritan), Agen pencedera fisik (abses, amputasi, terbakar, terpotong, mengangkat berat, prosedur operasi, trauma, latihan fisik berlebihan).

Tanda & Gejala Mayor Subjektif: Mengeluh nyeri.
Tanda & Gejala Mayor Objektif: Tampak meringis, Bersikap protektif, Gelisah, Frekuensi nadi meningkat, Sulit tidur.
Tanda & Gejala Minor Objektif: Tekanan darah meningkat, Pola napas berubah, Nafsu makan berubah, Proses berpikir terganggu, Menarik diri, Berfokus pada diri sendiri, Diaforesis.

[SLKI L.08066] Tingkat Nyeri - Ekspektasi: Menurun
Kriteria Hasil: Kemampuan menuntaskan aktivitas meningkat, Keluhan nyeri menurun, Meringis menurun, Sikap protektif menurun, Gelisah menurun, Kesulitan tidur menurun, Menarik diri menurun, Diaforesis menurun, Perasaan depresi menurun, Ketegangan otot menurun, Muntah menurun, Mual menurun, Frekuensi nadi membaik, Pola napas membaik, Tekanan darah membaik, Proses berpikir membaik, Nafsu makan membaik, Pola tidur membaik.

[SIKI I.08238] Manajemen Nyeri
Observasi: Identifikasi lokasi/karakteristik/durasi/frekuensi/kualitas/intensitas nyeri, Identifikasi skala nyeri, Identifikasi respons nyeri non verbal, Identifikasi faktor memperberat dan memperingan nyeri, Monitor keberhasilan terapi komplementer, Monitor efek samping analgetik.
Terapeutik: Berikan teknik nonfarmakologis (TENS, hypnosis, akupresur, terapi musik, biofeedback, terapi pijat, aromaterapi, teknik imajinasi terbimbing, kompres hangat/dingin, terapi bermain), Kontrol lingkungan yang memperberat nyeri (suhu, pencahayaan, kebisingan), Fasilitasi istirahat dan tidur, Pertimbangkan jenis dan sumber nyeri.
Edukasi: Jelaskan penyebab/periode/pemicu nyeri, Jelaskan strategi meredakan nyeri, Anjurkan memonitor nyeri mandiri, Anjurkan menggunakan analgetik tepat, Ajarkan teknik nonfarmakologis.
Kolaborasi: Kolaborasi pemberian analgetik.`
  },

  // ================================================================
  // CHUNK 5: Defisit Nutrisi (D.0019)
  // ================================================================
  {
    id: 'pathway-D0019',
    category: 'Fisiologis',
    subcategory: 'Nutrisi dan Cairan',
    diagnosis_code: 'D.0019',
    diagnosis_name: 'Defisit Nutrisi',
    related_slki: ['L.03030'],
    related_siki: ['I.03119'],
    keywords: ['nutrisi', 'makan', 'berat badan', 'kurus', 'malnutrisi', 'nafsu makan', 'mual', 'muntah', 'diare', 'albumin', 'menelan', 'IMT', 'diet', 'sariawan', 'rambut rontok', 'mukosa pucat'],
    text: `[SDKI D.0019] Defisit Nutrisi
Definisi: Asupan nutrisi tidak cukup untuk memenuhi kebutuhan metabolisme.

Penyebab: Ketidakmampuan menelan makanan, Ketidakmampuan mencerna makanan, Ketidakmampuan mengabsorbsi nutrien, Peningkatan kebutuhan metabolisme, Faktor ekonomi (finansial tidak mencukupi), Faktor psikologis (stres, keengganan untuk makan).

Tanda & Gejala Mayor Objektif: Berat badan menurun minimal 10% di bawah rentang ideal.
Tanda & Gejala Minor Subjektif: Cepat kenyang setelah makan, Kram/nyeri abdomen, Nafsu makan menurun.
Tanda & Gejala Minor Objektif: Bising usus hiperaktif, Otot pengunyah lemah, Otot menelan lemah, Membran mukosa pucat, Sariawan, Serum albumin turun, Rambut rontok berlebihan, Diare.

[SLKI L.03030] Status Nutrisi - Ekspektasi: Membaik
Kriteria Hasil: Porsi makanan dihabiskan meningkat, Kekuatan otot pengunyah meningkat, Kekuatan otot menelan meningkat, Serum albumin meningkat, Verbalisasi keinginan meningkatkan nutrisi meningkat, Pengetahuan pilihan makanan sehat meningkat, Perasaan cepat kenyang menurun, Nyeri abdomen menurun, Sariawan menurun, Rambut rontok menurun, Diare menurun, Berat badan membaik (IMT 18.5-25), Frekuensi makan membaik, Nafsu makan membaik, Bising usus membaik, Membran mukosa membaik.

[SIKI I.03119] Manajemen Nutrisi
Observasi: Identifikasi status nutrisi, Identifikasi alergi dan intoleransi makanan, Identifikasi makanan yang disukai, Identifikasi kebutuhan kalori dan jenis nutrien, Identifikasi perlunya selang nasogastrik, Monitor asupan makanan, Monitor berat badan, Monitor hasil lab.
Terapeutik: Lakukan oral hygiene sebelum makan, Fasilitasi pedoman diet, Sajikan makanan menarik dan suhu sesuai, Berikan makanan tinggi serat, Berikan makanan tinggi kalori dan tinggi protein, Berikan suplemen makanan, Hentikan selang nasogastrik jika asupan oral toleransi.
Edukasi: Anjurkan posisi duduk, Ajarkan diet yang diprogramkan.
Kolaborasi: Kolaborasi pemberian medikasi sebelum makan (pereda nyeri, antiemetik), Kolaborasi dengan ahli gizi.`
  },

  // ================================================================
  // CHUNK 6: Intoleransi Aktivitas (D.0056)
  // ================================================================
  {
    id: 'pathway-D0056',
    category: 'Fisiologis',
    subcategory: 'Aktivitas dan Istirahat',
    diagnosis_code: 'D.0056',
    diagnosis_name: 'Intoleransi Aktivitas',
    related_slki: ['L.05047'],
    related_siki: ['I.05178'],
    keywords: ['aktivitas', 'lelah', 'lemah', 'kelelahan', 'tirah baring', 'imobilitas', 'jantung', 'frekuensi jantung', 'dispnea aktivitas', 'aritmia', 'EKG', 'mobilisasi', 'ADL'],
    text: `[SDKI D.0056] Intoleransi Aktivitas
Definisi: Ketidakcukupan energi untuk melakukan aktivitas sehari-hari.

Penyebab: Ketidakseimbangan antara suplai dan kebutuhan oksigen, Tirah baring, Kelemahan, Imobilitas, Gaya hidup monoton.

Tanda & Gejala Mayor Subjektif: Mengeluh lelah.
Tanda & Gejala Mayor Objektif: Frekuensi jantung meningkat >20% dari kondisi istirahat.
Tanda & Gejala Minor Subjektif: Dispnea saat/setelah aktivitas, Merasa tidak nyaman setelah beraktivitas, Merasa lemah.
Tanda & Gejala Minor Objektif: Tekanan darah berubah >20% dari kondisi istirahat, Gambaran EKG menunjukkan aritmia saat/setelah aktivitas, Gambaran EKG iskemia, Sianosis.

[SLKI L.05047] Toleransi Aktivitas - Ekspektasi: Meningkat
Kriteria Hasil: Frekuensi nadi meningkat (normal saat aktivitas), Saturasi oksigen meningkat (>95%), Kemudahan melakukan ADL meningkat, Kecepatan berjalan meningkat, Jarak berjalan meningkat, Kekuatan tubuh bagian atas meningkat, Kekuatan tubuh bagian bawah meningkat, Toleransi menaiki tangga meningkat, Keluhan lelah menurun, Dispnea saat aktivitas menurun, Dispnea setelah aktivitas menurun, Perasaan lemah menurun, Aritmia menurun, Sianosis menurun, Warna kulit membaik, Tekanan darah membaik, Frekuensi napas membaik, EKG iskemia membaik.

[SIKI I.05178] Manajemen Energi
Observasi: Identifikasi gangguan fungsi tubuh yang mengakibatkan kelelahan, Monitor kelelahan fisik dan emosional, Monitor pola dan jam tidur, Monitor lokasi ketidaknyamanan selama aktivitas.
Terapeutik: Sediakan lingkungan nyaman dan rendah stimulus, Lakukan latihan rentang gerak pasif dan/atau aktif, Berikan aktivitas distraksi menenangkan, Fasilitasi duduk di sisi tempat tidur.
Edukasi: Anjurkan tirah baring, Anjurkan melakukan aktivitas secara bertahap, Anjurkan menghubungi perawat jika kelelahan tidak berkurang, Ajarkan strategi koping untuk kelelahan.
Kolaborasi: Kolaborasi dengan ahli gizi tentang cara meningkatkan asupan makanan.`
  },

  // ================================================================
  // CHUNK 7: Risiko Infeksi (D.0142)
  // ================================================================
  {
    id: 'pathway-D0142',
    category: 'Fisiologis',
    subcategory: 'Keamanan dan Proteksi',
    diagnosis_code: 'D.0142',
    diagnosis_name: 'Risiko Infeksi',
    related_slki: ['L.14137'],
    related_siki: ['I.14539'],
    keywords: ['infeksi', 'demam', 'luka', 'leukosit', 'WBC', 'sel darah putih', 'invasif', 'kateter', 'infus', 'operasi', 'diabetes', 'malnutrisi', 'imunitas', 'antibiotik', 'steril', 'aseptik', 'pus', 'drainase', 'bengkak', 'kemerahan'],
    text: `[SDKI D.0142] Risiko Infeksi
Definisi: Berisiko mengalami peningkatan terserang organisme patogenik.

Faktor Risiko: Penyakit kronis (diabetes mellitus), Efek prosedur invasif, Malnutrisi, Peningkatan paparan organisme patogen lingkungan, Ketidakadekuatan pertahanan tubuh primer (gangguan peristaltik, kerusakan integritas kulit, perubahan sekresi pH, penurunan kerja siliaris, ketuban pecah lama/sebelum waktunya, merokok, statis cairan tubuh), Ketidakadekuatan pertahanan tubuh sekunder (penurunan hemoglobin, imunosupresi, leukopenia, supresi respon inflamasi, vaksinasi tidak adekuat).

[SLKI L.14137] Tingkat Infeksi - Ekspektasi: Menurun
Kriteria Hasil: Kebersihan tangan meningkat, Kebersihan badan meningkat, Demam menurun, Kemerahan menurun, Nyeri menurun, Bengkak menurun, Vesikel menurun, Cairan berbau busuk menurun, Sputum berwarna hijau menurun, Drainase purulen menurun, Piuria menurun, Periode malaise menurun, Letargi menurun, Gangguan kognitif menurun, Kadar sel darah putih membaik (4.000-11.000/uL), Kultur darah/urine/sputum/area luka/feses membaik (negatif).

[SIKI I.14539] Pencegahan Infeksi
Observasi: Monitor tanda dan gejala infeksi lokal dan sistemik.
Terapeutik: Batasi jumlah pengunjung, Berikan perawatan kulit pada area edema, Cuci tangan sebelum dan sesudah kontak, Pertahankan teknik aseptik pada pasien berisiko tinggi.
Edukasi: Jelaskan tanda dan gejala infeksi, Ajarkan cara mencuci tangan dengan benar, Ajarkan etika batuk, Ajarkan cara memeriksa kondisi luka/luka operasi, Anjurkan meningkatkan asupan nutrisi, Anjurkan meningkatkan asupan cairan.
Kolaborasi: Kolaborasi pemberian imunisasi jika perlu.`
  },

  // ================================================================
  // CHUNK 8: Perfusi Perifer Tidak Efektif (D.0009)
  // ================================================================
  {
    id: 'pathway-D0009',
    category: 'Fisiologis',
    subcategory: 'Sirkulasi',
    diagnosis_code: 'D.0009',
    diagnosis_name: 'Perfusi Perifer Tidak Efektif',
    related_slki: ['L.02011'],
    related_siki: ['I.02079'],
    keywords: ['perfusi', 'sirkulasi', 'nadi perifer', 'akral dingin', 'CRT', 'pengisian kapiler', 'edema', 'pucat', 'turgor', 'hiperglikemia', 'hemoglobin', 'tekanan darah', 'ankle-brachial', 'klaudikasi', 'parastesia', 'nekrosis', 'diabetes', 'hipertensi'],
    text: `[SDKI D.0009] Perfusi Perifer Tidak Efektif
Definisi: Penurunan sirkulasi darah pada level kapiler yang dapat mengganggu metabolisme tubuh.

Penyebab: Hiperglikemia, Penurunan konsentrasi hemoglobin, Peningkatan tekanan darah, Kekurangan volume cairan, Penurunan aliran arteri dan/atau vena, Kurang terpapar informasi tentang faktor pemberat.

Tanda & Gejala Mayor Objektif: Pengisian kapiler >3 detik, Nadi perifer menurun/tidak teraba, Akral teraba dingin, Warna kulit pucat, Turgor kulit menurun.
Tanda & Gejala Minor Subjektif: Parastesia, Nyeri ekstremitas (klaudikasi intermiten).
Tanda & Gejala Minor Objektif: Edema, Penyembuhan luka lambat, Indeks ankle-brachial <0.90, Bruit femoral.

[SLKI L.02011] Perfusi Perifer - Ekspektasi: Meningkat
Kriteria Hasil: Denyut nadi perifer meningkat, Penyembuhan luka meningkat, Sensasi meningkat, Warna kulit pucat menurun, Edema perifer menurun, Nyeri ekstremitas menurun, Parastesia menurun, Kelemahan otot menurun, Kram otot menurun, Nekrosis menurun, Pengisian kapiler membaik (<3 detik), Akral membaik (hangat), Turgor kulit membaik (elastis), Tekanan darah membaik, Indeks ankle-brachial membaik (>0.90).

[SIKI I.02079] Perawatan Sirkulasi
Observasi: Periksa sirkulasi perifer (nadi perifer, edema, pengisian kapiler, warna, suhu, ankle-brachial index), Identifikasi faktor risiko gangguan sirkulasi (diabetes, perokok, orang tua, hipertensi, kolesterol tinggi), Monitor panas/kemerahan/nyeri/bengkak pada ekstremitas.
Terapeutik: Hindari pemasangan infus atau pengambilan darah di area keterbatasan perfusi, Hindari pengukuran TD pada ekstremitas dengan keterbatasan perfusi, Hindari penekanan dan tourniquet pada area cedera, Lakukan pencegahan infeksi, Lakukan perawatan kaki dan kuku, Lakukan hidrasi.
Edukasi: Anjurkan berolahraga rutin, Anjurkan mengecek air mandi, Anjurkan obat penurun TD/antikoagulan/penurun kolesterol, Anjurkan minum obat pengontrol TD secara teratur, Anjurkan perawatan kulit tepat, Anjurkan program rehabilitasi vaskular, Ajarkan diet memperbaiki sirkulasi (rendah lemak jenuh, minyak ikan omega 3), Informasikan tanda dan gejala darurat.`
  },

  // ================================================================
  // CHUNK 9: Panduan Penyusunan Askep (Umum)
  // ================================================================
  {
    id: 'panduan-umum',
    category: 'Panduan',
    subcategory: 'Format',
    diagnosis_code: null,
    diagnosis_name: null,
    related_slki: [],
    related_siki: [],
    keywords: ['askep', 'asuhan keperawatan', 'format', 'diagnosis', 'luaran', 'intervensi', 'implementasi', 'evaluasi', 'SOAP', 'pengkajian', 'etiologi', 'tanda gejala'],
    text: `=== PANDUAN PENYUSUNAN ASKEP ===

Format penulisan diagnosis keperawatan:
"[Masalah] berhubungan dengan [Etiologi/Penyebab] dibuktikan dengan [Tanda & Gejala]"

Contoh:
"Bersihan jalan napas tidak efektif berhubungan dengan hipersekresi jalan napas dibuktikan dengan batuk tidak efektif, sputum berlebih, ronkhi, dispnea"

Langkah penyusunan Askep:
1. PENGKAJIAN: Kumpulkan data subjektif & objektif pasien
2. DIAGNOSIS: Cocokkan data dengan tanda & gejala di SDKI, tentukan diagnosis keperawatan
3. LUARAN: Tentukan kriteria hasil berdasarkan SLKI yang sesuai dengan diagnosis
4. INTERVENSI: Pilih tindakan keperawatan dari SIKI yang sesuai dengan diagnosis
5. IMPLEMENTASI: Laksanakan intervensi yang telah direncanakan
6. EVALUASI: Evaluasi pencapaian luaran menggunakan metode SOAP`
  },
];

module.exports = KNOWLEDGE_CHUNKS;
