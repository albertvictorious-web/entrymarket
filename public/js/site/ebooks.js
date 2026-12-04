/* Perpustakaan ebook trading Entry Market.
   Setiap ebook berisi bab yang bisa dibaca langsung di aplikasi. */

export const EBOOK_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'dasar', label: 'Dasar' },
  { id: 'risiko', label: 'Manajemen Risiko' },
  { id: 'analisis', label: 'Analisis' },
  { id: 'psikologi', label: 'Psikologi' },
];

export const EBOOKS = [
  {
    id: 'dasar-forex',
    cover: '/img/edu/lot-leverage.jpg',
    category: 'dasar',
    title: 'Dasar Forex untuk Pemula',
    subtitle: 'Dari nol sampai bisa membaca chart',
    pages: 24,
    level: 'Pemula',
    updated: '2026-11-28',
    summary: 'Panduan lengkap memahami pasar forex: apa yang diperdagangkan, siapa pelakunya, bagaimana harga bergerak, dan apa saja yang wajib diketahui sebelum membuka posisi pertama.',
    chapters: [
      {
        title: 'Bab 1 — Apa Itu Forex',
        body: [
          'Forex (foreign exchange) adalah pasar tempat mata uang suatu negara ditukar dengan mata uang negara lain. Ini pasar keuangan terbesar di dunia dengan transaksi harian menembus triliunan dolar.',
          'Berbeda dengan saham yang diperdagangkan di bursa terpusat, forex berjalan over-the-counter (OTC): transaksi terjadi langsung antar bank, institusi, dan broker di seluruh dunia melalui jaringan elektronik.',
          'Pasar forex buka 24 jam selama lima hari kerja karena mengikuti perputaran sesi Sydney, Tokyo, London, dan New York. Inilah yang membuat forex populer bagi trader yang punya pekerjaan lain.',
        ],
      },
      {
        title: 'Bab 2 — Pasangan Mata Uang',
        body: [
          'Semua transaksi forex melibatkan pasangan mata uang, misalnya EUR/USD. Mata uang pertama disebut base currency, yang kedua quote currency. Harga 1,0850 pada EUR/USD berarti 1 euro setara 1,0850 dolar AS.',
          'Pasangan dikelompokkan menjadi tiga: mayor (EUR/USD, GBP/USD, USD/JPY, USD/CHF, AUD/USD, USD/CAD, NZD/USD) yang paling likuid dan spread-nya paling tipis; minor (pasangan tanpa USD seperti EUR/GBP); dan eksotik (pasangan dengan mata uang negara berkembang) yang spread-nya lebar.',
          'Untuk pemula, fokus pada satu atau dua pasangan mayor saja. Terlalu banyak pasangan membuat Anda sulit mengenali karakter pergerakan harga.',
        ],
      },
      {
        title: 'Bab 3 — Pip, Lot, dan Perhitungan',
        body: [
          'Pip adalah satuan pergerakan harga terkecil yang lazim dipakai. Pada EUR/USD, satu pip adalah 0,0001. Pada USD/JPY, satu pip adalah 0,01 karena yen memiliki dua desimal.',
          'Lot adalah ukuran transaksi. 1 lot standar = 100.000 unit base currency, 1 mini lot = 10.000 unit, 1 mikro lot = 1.000 unit. Nilai per pip bergantung pada ukuran lot: pada EUR/USD, 1 lot standar bernilai sekitar $10 per pip, 0,10 lot bernilai $1 per pip.',
          'Contoh: Anda membuka 0,10 lot EUR/USD di 1,0850 lalu menutup di 1,0900. Selisih 50 pip × $1 = $50 keuntungan (belum termasuk biaya).',
        ],
      },
      {
        title: 'Bab 4 — Membaca Chart Candlestick',
        body: [
          'Candlestick merangkum empat informasi dalam satu batang: harga pembukaan (open), tertinggi (high), terendah (low), dan penutupan (close). Body menunjukkan selisih open-close, sedangkan sumbu (wick) menunjukkan rentang high-low.',
          'Candle hijau berarti close lebih tinggi dari open (harga naik pada periode itu), candle merah berarti sebaliknya. Yang lebih penting adalah konteks: candle besar di area support berbeda maknanya dengan candle besar di tengah range.',
          'Timeframe menentukan kecepatan informasi. Timeframe H4 dan Daily cocok untuk menentukan arah, M15 dan H1 untuk mencari titik masuk. Jangan menganalisis arah tren dari M5.',
        ],
      },
      {
        title: 'Bab 5 — Jenis Order',
        body: [
          'Market order dieksekusi seketika pada harga terbaik yang tersedia. Cocok ketika Anda butuh masuk cepat, tetapi rentan slippage saat pasar sedang volatil.',
          'Pending order dieksekusi ketika harga menyentuh level tertentu. Buy limit dipasang di bawah harga sekarang, sell limit di atas harga sekarang, buy stop di atas harga sekarang, sell stop di bawah harga sekarang.',
          'Stop loss menutup posisi otomatis saat kerugian mencapai batas yang Anda tentukan. Take profit menutup posisi otomatis saat target keuntungan tercapai. Keduanya wajib dipasang bersamaan dengan entry.',
        ],
      },
      {
        title: 'Bab 6 — Langkah Pertama yang Aman',
        body: [
          'Mulai dengan akun demo minimal satu bulan. Tujuannya bukan mengumpulkan profit, tetapi membuktikan bahwa Anda bisa mengikuti aturan sendiri secara konsisten.',
          'Saat pindah ke akun riil, gunakan modal yang siap hilang dan lot terkecil yang tersedia. Target realistis tahun pertama adalah tidak kehilangan modal, bukan melipatgandakannya.',
          'Catat setiap transaksi. Tanpa catatan, Anda tidak akan pernah tahu apakah hasil Anda berasal dari strategi atau keberuntungan.',
        ],
      },
    ],
  },
  {
    id: 'manajemen-risiko',
    cover: '/img/edu/stop-loss.jpg',
    category: 'risiko',
    title: 'Manajemen Risiko & Money Management',
    subtitle: 'Cara bertahan cukup lama untuk menjadi profitable',
    pages: 18,
    level: 'Menengah',
    updated: '2026-11-26',
    summary: 'Kerugian bukan kegagalan, tapi biaya operasional. Ebook ini membahas aturan risiko per transaksi, ukuran posisi, rasio risk-reward, dan cara menghitung drawdown yang wajar.',
    chapters: [
      {
        title: 'Bab 1 — Mengapa Risiko Didahulukan',
        body: [
          'Trader pemula biasanya bertanya "berapa target saya?" Trader berpengalaman bertanya "berapa kerugian maksimal yang bisa saya terima hari ini?" Urutan pertanyaan inilah yang menentukan umur akun.',
          'Dengan risiko 1% per transaksi, Anda butuh 100 kerugian beruntun untuk kehilangan seluruh modal. Dengan risiko 20% per transaksi, hanya 5 kerugian beruntun yang dibutuhkan. Peluangnya sama, konsekuensinya berbeda jauh.',
          'Aturan sederhana: risiko per transaksi maksimal 1–2% dari ekuitas, dan total risiko terbuka (semua posisi) maksimal 5%.',
        ],
      },
      {
        title: 'Bab 2 — Menghitung Ukuran Posisi',
        body: [
          'Rumus: Lot = (Ekuitas × Risiko%) ÷ (Jarak stop loss dalam pip × Nilai per pip per lot).',
          'Contoh: ekuitas $5.000, risiko 1% = $50. Stop loss 40 pip. Nilai per pip 1 lot standar EUR/USD = $10. Maka lot = 50 ÷ (40 × 10) = 0,125 lot, dibulatkan ke 0,12 lot.',
          'Perhatikan bahwa lot adalah hasil akhir, bukan titik awal. Anda menentukan risiko dulu, baru lot menyesuaikan. Ini kebalikan dari kebiasaan banyak trader pemula.',
        ],
      },
      {
        title: 'Bab 3 — Rasio Risk-Reward',
        body: [
          'Risk-reward (RR) membandingkan potensi kerugian dengan potensi keuntungan. RR 1:2 berarti Anda mempertaruhkan $1 untuk mendapatkan $2.',
          'Dengan RR 1:2, win rate 40% sudah cukup untuk menghasilkan profit. Dengan RR 1:1, Anda butuh win rate di atas 50%. Semakin baik RR, semakin kecil tuntutan akurasi.',
          'Jangan memaksakan RR tinggi dengan target yang tidak realistis. Target harus berada di level teknikal yang masuk akal, bukan di angka yang enak dilihat.',
        ],
      },
      {
        title: 'Bab 4 — Drawdown dan Pemulihan',
        body: [
          'Drawdown adalah penurunan ekuitas dari puncak tertinggi. Drawdown 10% butuh kenaikan 11,1% untuk pulih. Drawdown 50% butuh kenaikan 100%. Semakin dalam drawdown, semakin berat pemulihannya.',
          'Tetapkan batas drawdown pribadi, misalnya 15% dari ekuitas. Jika tercapai, berhenti trading minimal satu minggu dan evaluasi. Batas ini melindungi Anda dari keputusan yang makin buruk saat emosi tidak stabil.',
          'Kurangi ukuran lot setelah beberapa kerugian beruntun, bukan menambahnya. Prinsip ini menjaga penurunan tetap landai.',
        ],
      },
      {
        title: 'Bab 5 — Checklist Sebelum Entry',
        body: [
          '1) Apakah setup ini sesuai rencana trading saya? 2) Di mana level invalidasi (stop loss) yang logis? 3) Berapa lot yang sesuai dengan risiko 1%? 4) Berapa target pertama dan apakah RR minimal 1:1,5? 5) Apakah ada event ekonomi high impact dalam 30 menit ke depan?',
          'Jika salah satu jawaban tidak jelas, jangan entry. Tidak ada kewajiban untuk trading setiap hari.',
        ],
      },
    ],
  },
  {
    id: 'analisis-teknikal',
    cover: '/img/edu/multi-timeframe.jpg',
    category: 'analisis',
    title: 'Analisis Teknikal Praktis',
    subtitle: 'Struktur pasar, support-resistance, dan indikator',
    pages: 32,
    level: 'Menengah',
    updated: '2026-11-24',
    summary: 'Belajar membaca struktur pasar, menentukan level kunci, dan memakai indikator secukupnya. Termasuk cara memadukan multi-timeframe tanpa membuat analisis jadi rumit.',
    chapters: [
      {
        title: 'Bab 1 — Struktur Pasar',
        body: [
          'Tren naik terbentuk dari rangkaian higher high (HH) dan higher low (HL). Tren turun terbentuk dari lower high (LH) dan lower low (LL). Ketika pola itu rusak, struktur berubah dan bias perlu ditinjau ulang.',
          'Break of structure (BOS) terjadi ketika harga menembus swing point terakhir searah tren. Change of character (CHoCH) terjadi ketika harga menembus swing point berlawanan arah tren — tanda awal pembalikan.',
          'Selalu tandai swing high dan swing low terakhir sebelum menentukan bias. Tanpa struktur, indikator hanya memberi sinyal acak.',
        ],
      },
      {
        title: 'Bab 2 — Support dan Resistance',
        body: [
          'Support adalah area tempat tekanan beli cukup kuat menahan penurunan. Resistance adalah area tempat tekanan jual menahan kenaikan. Keduanya berupa zona, bukan garis tunggal.',
          'Semakin sering sebuah level diuji dan semakin besar reaksi harga saat menyentuhnya, semakin penting level tersebut. Level yang belum pernah diuji ulang (fresh level) biasanya memberi reaksi lebih kuat.',
          'Gunakan body candle, bukan hanya wick, untuk menentukan level. Wick sering menembus level lalu kembali, sehingga level berbasis body lebih stabil.',
        ],
      },
      {
        title: 'Bab 3 — Indikator yang Cukup',
        body: [
          'Tiga kelompok indikator sudah memadai: tren (moving average), momentum (RSI atau MACD), dan volatilitas (ATR). Menambah indikator sejenis hanya menambah kebisingan.',
          'Moving average 20 dan 50 membantu melihat arah jangka menengah. RSI di atas 70 menandakan jenuh beli, di bawah 30 jenuh jual — tetapi di tren kuat, RSI bisa bertahan lama di area ekstrem.',
          'ATR membantu menentukan jarak stop loss yang wajar terhadap volatilitas saat ini. Stop loss 1,5× ATR biasanya memberi ruang cukup tanpa terlalu jauh.',
        ],
      },
      {
        title: 'Bab 4 — Multi-Timeframe',
        body: [
          'Aturan sederhana: tentukan arah di timeframe besar (H4/Daily), cari titik masuk di timeframe kecil (M15/H1). Jangan mencari arah di timeframe kecil lalu memaksakan narasi ke timeframe besar.',
          'Contoh alur: Daily menunjukkan tren naik → H4 menunjukkan pullback ke area support → M15 menunjukkan candle reversal di support tersebut → entry buy dengan stop loss di bawah swing low M15.',
          'Jika timeframe besar dan kecil bertentangan, tunggu. Setup terbaik muncul ketika keduanya selaras.',
        ],
      },
      {
        title: 'Bab 5 — Pola Harga yang Layak Dipakai',
        body: [
          'Pola yang paling bertahan adalah yang berbasis struktur: pullback ke level, breakout-retest, dan range rejection. Pola klasik seperti head and shoulders atau double top berguna sebagai konfirmasi, bukan alasan utama entry.',
          'Hindari pola yang membutuhkan imajinasi berlebihan. Jika Anda harus menggambar ulang garis tiga kali agar pola terlihat, kemungkinan besar pola itu tidak ada.',
        ],
      },
    ],
  },
  {
    id: 'psikologi-trading',
    cover: '/img/edu/psikologi.jpg',
    category: 'psikologi',
    title: 'Psikologi Trading',
    subtitle: 'Mengendalikan emosi yang menggerus akun',
    pages: 16,
    level: 'Semua Level',
    updated: '2026-11-22',
    summary: 'FOMO, revenge trading, dan overconfidence adalah tiga penyebab utama kerugian yang tidak ada hubungannya dengan analisis. Ebook ini membahas cara mengenali dan menanganinya.',
    chapters: [
      {
        title: 'Bab 1 — Kerugian adalah Biaya',
        body: [
          'Setiap bisnis punya biaya operasional. Dalam trading, kerugian kecil yang terkendali adalah biaya untuk mendapatkan peluang keuntungan. Trader yang menolak menerima kerugian kecil biasanya berakhir dengan kerugian besar.',
          'Ubah cara pandang: bukan "saya rugi $50", tetapi "saya membayar $50 untuk menguji sebuah hipotesis pasar". Selama risikonya sesuai rencana, hasilnya adalah data, bukan kegagalan pribadi.',
        ],
      },
      {
        title: 'Bab 2 — FOMO',
        body: [
          'FOMO (fear of missing out) muncul ketika harga bergerak jauh tanpa Anda. Dorongannya adalah masuk di harga terburuk, tepat sebelum pullback.',
          'Aturan penangkal: jika setup sudah terlewat lebih dari 30% jarak ke target, lewati. Selalu ada peluang berikutnya; modal yang habis tidak kembali.',
        ],
      },
      {
        title: 'Bab 3 — Revenge Trading',
        body: [
          'Setelah kerugian, dorongan membuka posisi baru dengan lot lebih besar sangat kuat. Ini upaya "membalas" pasar, dan hampir selalu berakhir dengan kerugian kedua yang lebih besar.',
          'Pasang aturan keras: maksimal dua kerugian per hari, lalu berhenti. Jeda satu sesi sebelum kembali ke chart memberi otak waktu memulihkan penilaian.',
        ],
      },
      {
        title: 'Bab 4 — Overconfidence',
        body: [
          'Setelah beberapa kemenangan beruntun, trader cenderung menaikkan lot dan mengabaikan aturan. Ini fase paling berbahaya karena kerugian besar biasanya datang setelah rentetan profit.',
          'Tetapkan kenaikan lot berbasis aturan, misalnya hanya setelah ekuitas naik 10% dan tetap memakai risiko 1%. Jangan pernah menaikkan risiko karena "sedang panas".',
        ],
      },
      {
        title: 'Bab 5 — Rutinitas Mental',
        body: [
          'Sebelum sesi: tentukan maksimal kerugian harian, jumlah transaksi maksimal, dan jam berhenti. Sesudah sesi: catat kondisi emosi dan satu pelajaran.',
          'Tidur cukup, hindari trading saat marah atau lelah, dan jangan memantau posisi terus-menerus. Kesehatan mental adalah bagian dari manajemen risiko.',
        ],
      },
    ],
  },
  {
    id: 'kalender-ekonomi',
    cover: '/img/edu/kalender.jpg',
    category: 'analisis',
    title: 'Membaca Kalender Ekonomi',
    subtitle: 'Menghindari kejutan, memanfaatkan volatilitas',
    pages: 14,
    level: 'Pemula',
    updated: '2026-11-20',
    summary: 'Data ekonomi menggerakkan pasar dalam hitungan detik. Pelajari event mana yang penting, bagaimana menyikapinya, dan kapan sebaiknya menjauh dari chart.',
    chapters: [
      {
        title: 'Bab 1 — Event yang Wajib Dipantau',
        body: [
          'Empat kelompok event paling berpengaruh: keputusan suku bunga bank sentral, data tenaga kerja (Non-Farm Payroll, unemployment rate), inflasi (CPI, PPI), dan pertemuan bank sentral (FOMC, ECB).',
          'Event dengan label high impact bisa menggerakkan ratusan pip dalam satu menit. Event medium impact biasanya memicu pergerakan lebih terbatas tetapi tetap bisa menyapu stop loss yang terlalu rapat.',
        ],
      },
      {
        title: 'Bab 2 — Actual, Forecast, Previous',
        body: [
          'Forecast adalah perkiraan konsensus analis. Previous adalah nilai periode sebelumnya. Actual adalah angka yang benar-benar dirilis.',
          'Reaksi pasar ditentukan oleh selisih actual terhadap forecast, bukan oleh besarnya angka. Actual 3,2% bisa dianggap positif jika forecast 3,0%, meski secara absolut angkanya turun dari periode sebelumnya.',
        ],
      },
      {
        title: 'Bab 3 — Strategi Menyikapi Rilis',
        body: [
          'Sebelum rilis: kurangi ukuran posisi atau tutup posisi yang sudah profit. Spread melebar dan slippage meningkat beberapa detik sebelum dan sesudah rilis.',
          'Setelah rilis: tunggu 15–30 menit sampai pasar menemukan arah. Reaksi awal sering menipu dan berbalik setelah likuiditas kembali normal.',
          'Jangan menebak angka. Fokus pada reaksi harga terhadap data, bukan pada prediksi data itu sendiri.',
        ],
      },
      {
        title: 'Bab 4 — Zona Waktu',
        body: [
          'Kalender ekonomi internasional umumnya disajikan dalam UTC atau waktu lokal penyedia data. Selalu konversikan ke zona waktu Anda agar tidak salah menghitung mundur.',
          'Di Entry Market, seluruh jadwal agenda ekonomi sudah disajikan dalam WIB (UTC+7), sehingga Anda tidak perlu mengonversi manual.',
        ],
      },
    ],
  },
  {
    id: 'jurnal-trading',
    cover: '/img/edu/jurnal.jpg',
    category: 'dasar',
    title: 'Jurnal & Evaluasi Trading',
    subtitle: 'Mengubah pengalaman menjadi kompetensi',
    pages: 12,
    level: 'Semua Level',
    updated: '2026-11-18',
    summary: 'Tanpa catatan, pengalaman trading hanya menjadi kenangan. Ebook ini memberi kerangka jurnal minimal dan cara mengevaluasinya setiap minggu dan bulan.',
    chapters: [
      {
        title: 'Bab 1 — Data yang Wajib Dicatat',
        body: [
          'Tanggal, simbol, arah (buy/sell), lot, harga masuk, stop loss, target, harga keluar, hasil nominal, dan alasan masuk.',
          'Alasan masuk adalah kolom terpenting. Tanpa itu, Anda tidak akan pernah tahu setup mana yang benar-benar bekerja dan mana yang hanya kebetulan.',
        ],
      },
      {
        title: 'Bab 2 — Konteks Pasar',
        body: [
          'Catat sesi (Asia/London/New York), kondisi tren (naik/turun/sideways), dan event ekonomi hari itu. Setelah beberapa minggu, pola akan muncul: misalnya performa terbaik Anda terjadi pada sesi London saat tren jelas.',
          'Tambahkan catatan emosi singkat: tenang, ragu, atau terburu-buru. Data emosi sering menjelaskan hasil lebih baik daripada analisis teknikal.',
        ],
      },
      {
        title: 'Bab 3 — Metrik Evaluasi',
        body: [
          'Win rate = jumlah transaksi profit ÷ total transaksi. Rata-rata RR = rata-rata keuntungan ÷ rata-rata kerugian. Profit factor = total profit ÷ total kerugian. Drawdown maksimum = penurunan terbesar dari puncak ekuitas.',
          'Empat angka ini memberi gambaran jauh lebih akurat daripada saldo akhir. Sistem dengan win rate 35% tetapi RR 1:3 bisa jauh lebih sehat daripada win rate 70% dengan RR 1:0,3.',
        ],
      },
      {
        title: 'Bab 4 — Ritme Review',
        body: [
          'Review mingguan 15 menit: cek kepatuhan pada aturan, bukan hasil. Review bulanan 1 jam: cari satu perbaikan konkret.',
          'Perubahan kecil yang konsisten lebih efektif daripada merombak strategi setiap kali mengalami kerugian. Beri setiap aturan minimal 30 transaksi sebelum menilainya.',
        ],
      },
    ],
  },
];

export function getEbooks(category = 'all') {
  if (category === 'all') return EBOOKS;
  return EBOOKS.filter((b) => b.category === category);
}

export function getEbook(id) {
  return EBOOKS.find((b) => b.id === id) || null;
}
