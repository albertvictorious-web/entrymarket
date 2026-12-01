/* Artikel edukasi yang dirangkum tim Entry Market.
   Ditampilkan di halaman Berita sebagai tab "Edukasi". */

export const EDU_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'dasar', label: 'Dasar' },
  { id: 'risiko', label: 'Manajemen Risiko' },
  { id: 'analisis', label: 'Analisis' },
  { id: 'psikologi', label: 'Psikologi' },
];

export const EDU_ARTICLES = [
  {
    id: 'lot-dan-leverage',
    image: '/img/edu/lot-leverage.jpg',
    category: 'dasar',
    title: 'Memahami Lot, Leverage, dan Margin Tanpa Bingung',
    excerpt: 'Tiga istilah ini menentukan seberapa besar risiko tiap posisi. Pahami hubungannya sebelum menekan tombol buy atau sell.',
    readMinutes: 5,
    updated: '2026-11-28',
    body: [
      { h: 'Apa itu lot?', p: 'Lot adalah satuan ukuran transaksi. Pada forex standar, 1 lot setara 100.000 unit mata uang dasar. Jika Anda membuka 0,10 lot EURUSD, nilai kontraknya 10.000 euro. Semakin besar lot, semakin besar pergerakan nilai per pip — dan semakin besar pula risiko Anda.' },
      { h: 'Leverage bukan bonus', p: 'Leverage 1:500 berarti Anda dapat mengendalikan posisi 500 kali lebih besar dari margin yang disetor. Leverage memperbesar daya beli, tetapi juga memperbesar kerugian. Leverage tinggi bukan keuntungan; ia hanya alat efisiensi modal.' },
      { h: 'Margin adalah jaminan', p: 'Margin adalah dana yang dikunci broker sebagai jaminan posisi terbuka. Jika ekuitas turun mendekati batas margin, broker akan menutup posisi secara paksa (margin call). Karena itu, sisakan margin bebas yang cukup agar posisi tidak tertutup saat pasar berfluktuasi.' },
      { h: 'Rumus praktis ukuran posisi', p: 'Ukuran lot = (modal × risiko per transaksi) ÷ (jarak stop loss dalam pip × nilai per pip). Contoh: modal $5.000, risiko 1% = $50, stop loss 50 pip, nilai per pip $10 per lot standar → lot = 50 ÷ (50 × 10) = 0,10 lot.' },
      { h: 'Kesimpulan', p: 'Tentukan risiko dalam nominal terlebih dahulu, baru hitung lot. Jangan pernah menentukan lot berdasarkan perasaan atau keinginan balik modal.' },
    ],
  },
  {
    id: 'stop-loss-wajib',
    image: '/img/edu/stop-loss.jpg',
    category: 'risiko',
    title: 'Kenapa Stop Loss Bukan Pilihan, Tapi Kewajiban',
    excerpt: 'Satu posisi tanpa stop loss bisa menghapus keuntungan puluhan transaksi. Ini cara memasangnya dengan benar.',
    readMinutes: 4,
    updated: '2026-11-26',
    body: [
      { h: 'Fungsi sebenarnya stop loss', p: 'Stop loss bukan alat untuk "membatasi keuntungan", melainkan pelindung modal. Ia memastikan kerugian terburuk sudah diketahui sebelum posisi dibuka, sehingga Anda tidak mengambil keputusan panik saat harga bergerak melawan.' },
      { h: 'Letakkan di level teknikal, bukan angka bulat', p: 'Pasang stop loss di balik level struktur pasar — di atas swing high untuk posisi sell, di bawah swing low untuk posisi buy. Angka bulat sering menjadi tempat berkumpulnya order dan mudah tersapu.' },
      { h: 'Beri ruang bernapas', p: 'Gunakan ATR (Average True Range) sebagai acuan. Stop loss 1,5× ATR memberi ruang bagi volatilitas normal tanpa terlalu jauh dari titik masuk. Stop loss terlalu rapat membuat Anda sering terkena noise.' },
      { h: 'Selalu hitung risk-reward', p: 'Dengan stop loss 50 pip dan target 150 pip, rasio 1:3 berarti Anda hanya perlu menang 30% transaksi untuk tetap untung. Rasio ini yang membuat sistem trading bertahan dalam jangka panjang.' },
    ],
  },
  {
    id: 'membaca-tren',
    image: '/img/edu/multi-timeframe.jpg',
    category: 'analisis',
    title: 'Membaca Tren dengan Multi-Timeframe',
    excerpt: 'Tren besar menentukan arah, timeframe kecil menentukan waktu masuk. Begini cara memadukannya.',
    readMinutes: 6,
    updated: '2026-11-24',
    body: [
      { h: 'Prinsip dasar', p: 'Gunakan timeframe besar (H4 atau Daily) untuk menentukan arah, dan timeframe kecil (M15 atau H1) untuk mencari titik masuk. Melawan tren besar dengan alasan "harga sudah terlalu tinggi" adalah penyebab kerugian paling umum.' },
      { h: 'Struktur pasar', p: 'Tren naik ditandai higher high dan higher low. Tren turun ditandai lower high dan lower low. Ketika pola itu rusak (break of structure), tren berpotensi berbalik — inilah saatnya mengurangi eksposur, bukan menambah.' },
      { h: 'Konfirmasi momentum', p: 'RSI di atas 50 mendukung tren naik, di bawah 50 mendukung tren turun. ADX di atas 25 menandakan tren kuat; di bawah 20 menandakan pasar menyamping sehingga strategi breakout kurang cocok.' },
      { h: 'Kesabaran adalah bagian dari strategi', p: 'Tidak setiap hari ada setup valid. Sistem yang baik justru sering memilih untuk tidak trading. Menunggu konfirmasi lebih murah daripada memaksakan posisi.' },
    ],
  },
  {
    id: 'psikologi-trading',
    image: '/img/edu/psikologi.jpg',
    category: 'psikologi',
    title: 'Mengelola Emosi Saat Posisi Merah',
    excerpt: 'Kerugian bukan kegagalan, tapi biaya operasional. Cara berpikir ini yang membedakan trader konsisten.',
    readMinutes: 5,
    updated: '2026-11-22',
    body: [
      { h: 'Kerugian adalah biaya bisnis', p: 'Setiap bisnis punya biaya operasional. Dalam trading, kerugian kecil yang terkendali adalah biaya untuk mendapatkan peluang keuntungan. Trader yang menolak menerima kerugian kecil biasanya berakhir dengan kerugian besar.' },
      { h: 'Jangan balas dendam ke pasar', p: 'Setelah loss, dorongan untuk langsung membuka posisi baru dengan lot lebih besar sangat kuat. Ini disebut revenge trading dan merupakan penyebab utama kehancuran akun. Beri jeda minimal satu sesi sebelum kembali trading.' },
      { h: 'Fokus pada proses, bukan hasil harian', p: 'Hasil satu hari ditentukan pasar; proses ditentukan Anda. Evaluasi diri dari kepatuhan pada aturan (apakah stop loss dipasang, apakah lot sesuai rencana), bukan dari profit hari itu.' },
      { h: 'Catat dan tinjau', p: 'Catat alasan setiap entry, kondisi emosi, dan hasilnya. Setelah 30 transaksi, pola akan terlihat: jam berapa Anda paling sering rugi, setup mana yang paling menguntungkan. Data mengalahkan perasaan.' },
    ],
  },
  {
    id: 'kalender-ekonomi',
    image: '/img/edu/kalender.jpg',
    category: 'analisis',
    title: 'Membaca Kalender Ekonomi untuk Menghindari Kejutan',
    excerpt: 'Berita ekonomi bisa mengubah harga dalam hitungan detik. Ini cara memanfaatkan kalender, bukan terjebak olehnya.',
    readMinutes: 4,
    updated: '2026-11-20',
    body: [
      { h: 'Apa yang dicari', p: 'Fokus pada event berlabel high impact: keputusan suku bunga, data Non-Farm Payroll, inflasi (CPI), dan pertemuan bank sentral. Event ini paling sering memicu lonjakan volatilitas dan pelebaran spread.' },
      { h: 'Sebelum rilis', p: 'Kurangi ukuran posisi atau tutup posisi yang sudah profit. Spread melebar dan slippage meningkat beberapa detik sebelum dan sesudah rilis, sehingga stop loss bisa tereksekusi jauh dari level yang dipasang.' },
      { h: 'Setelah rilis', p: 'Tunggu 15–30 menit hingga pasar menemukan arah. Reaksi awal sering menipu dan berbalik. Setup yang lebih aman muncul setelah struktur baru terbentuk.' },
      { h: 'Jangan menebak angka', p: 'Memprediksi hasil data ekonomi hampir sama dengan berjudi. Fokus pada reaksi harga terhadap data, bukan pada angka itu sendiri.' },
    ],
  },
  {
    id: 'jurnal-trading',
    image: '/img/edu/jurnal.jpg',
    category: 'dasar',
    title: 'Membuat Jurnal Trading yang Benar-Benar Berguna',
    excerpt: 'Jurnal bukan sekadar catatan profit. Ini kerangka minimal yang membuat evaluasi bulanan Anda bermakna.',
    readMinutes: 4,
    updated: '2026-11-18',
    body: [
      { h: 'Data yang wajib dicatat', p: 'Tanggal, simbol, arah, lot, harga masuk, stop loss, target, hasil, dan alasan masuk. Tanpa alasan masuk, Anda tidak akan pernah tahu setup mana yang bekerja.' },
      { h: 'Tambahkan konteks pasar', p: 'Catat sesi (Asia/London/New York), kondisi tren, dan event ekonomi hari itu. Setelah beberapa minggu, Anda akan melihat pola: misalnya performa terbaik Anda terjadi pada sesi London saat tren jelas.' },
      { h: 'Ukur dengan metrik', p: 'Hitung win rate, rata-rata risk-reward, profit factor, dan drawdown maksimum. Empat angka ini memberi gambaran jauh lebih akurat daripada saldo akhir.' },
      { h: 'Tinjau secara berkala', p: 'Lakukan review mingguan 15 menit dan review bulanan 1 jam. Cari satu perbaikan konkret per bulan — perubahan kecil yang konsisten lebih efektif daripada merombak strategi terus-menerus.' },
    ],
  },
];

export function getEduArticles(category = 'all') {
  if (category === 'all') return EDU_ARTICLES;
  return EDU_ARTICLES.filter((a) => a.category === category);
}

export function getEduArticle(id) {
  return EDU_ARTICLES.find((a) => a.id === id) || null;
}
