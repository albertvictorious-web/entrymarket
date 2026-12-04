/* Penerjemah konten analis KVB (Inggris → Indonesia).
   Kalimat analis berpola tetap, jadi diterjemahkan dengan aturan pola
   agar hasilnya konsisten tanpa layanan terjemahan eksternal. */

const AUTHOR_ID = 'Entry-market';

const NUM = '(\\d[\\d,]*(?:\\.\\d+)?)';

/* Aturan kalimat. Diterapkan global agar tetap cocok di tengah paragraf. */
const RULES = [
  /* Judul & ringkasan */
  [
    new RegExp(`The upside prevails as long as ${NUM} is support, with ${NUM} and ${NUM} as targets\\.?`, 'gi'),
    'Kecenderungan naik berlaku selama $1 menjadi support, dengan target $2 dan $3.',
  ],
  [
    new RegExp(`The downside prevails as long as ${NUM} is resistance, with ${NUM} and ${NUM} as targets\\.?`, 'gi'),
    'Kecenderungan turun berlaku selama $1 menjadi resistance, dengan target $2 dan $3.',
  ],
  [
    new RegExp(`The upside prevails as long as ${NUM} is support\\.?`, 'gi'),
    'Kecenderungan naik berlaku selama $1 menjadi support.',
  ],
  [
    new RegExp(`The downside prevails as long as ${NUM} is resistance\\.?`, 'gi'),
    'Kecenderungan turun berlaku selama $1 menjadi resistance.',
  ],
  [
    new RegExp(`short positions below ${NUM} with targets at ${NUM} & ${NUM} in extension\\.?`, 'gi'),
    'posisi short di bawah $1 dengan target $2 & $3 sebagai perpanjangan.',
  ],
  [new RegExp(`below ${NUM}, expect ${NUM} and ${NUM}\\.?`, 'gi'), 'di bawah $1, perkirakan $2 dan $3.'],
  [new RegExp(`above ${NUM}, look for ${NUM} and ${NUM}\\.?`, 'gi'), 'di atas $1, cari $2 dan $3.'],
  [
    new RegExp(`above ${NUM} look for further upside with ${NUM} & ${NUM} as targets\\.?`, 'gi'),
    'di atas $1 cari kenaikan lanjutan dengan target $2 & $3.',
  ],
  [
    new RegExp(`as long as ${NUM} is resistance, expect a return to ${NUM}\\.?`, 'gi'),
    'selama $1 menjadi resistance, perkirakan kembali ke $2.',
  ],
  [
    new RegExp(`a break below ${NUM} would trigger a drop towards ${NUM}\\.?`, 'gi'),
    'penembusan di bawah $1 akan memicu penurunan menuju $2.',
  ],

  /* Komentar indikator */
  [
    /the RSI is above 70\. It could mean either that the price is in a lasting uptrend or just overbought and therefore bound to correct \(look for bearish divergence in this case\)\./gi,
    'RSI berada di atas 70. Ini bisa berarti harga sedang dalam tren naik yang bertahan, atau jenuh beli sehingga cenderung terkoreksi (perhatikan kemungkinan divergensi bearish).',
  ],
  [/the RSI is above its neutrality area at 50\./gi, 'RSI berada di atas area netral di 50.'],
  [/the RSI is below its neutrality area at 50\./gi, 'RSI berada di bawah area netral di 50.'],
  [/the RSI is mixed and calls for caution\./gi, 'RSI campuran dan menuntut kehati-hatian.'],
  [/the RSI is mixed to bearish\./gi, 'RSI campuran cenderung bearish.'],
  [/The MACD is above its signal line and positive\./gi, 'MACD berada di atas garis sinyalnya dan positif.'],
  [/The MACD is below its signal line and negative\./gi, 'MACD berada di bawah garis sinyalnya dan negatif.'],
  [/The MACD is above its signal line and negative\./gi, 'MACD berada di atas garis sinyalnya namun negatif.'],
  [/The MACD is below its signal line and positive\./gi, 'MACD berada di bawah garis sinyalnya namun positif.'],
  [/The configuration is positive\./gi, 'Konfigurasinya positif.'],
  [/The configuration is negative\./gi, 'Konfigurasinya negatif.'],
  [
    new RegExp(`The price is above its 20 and 50 period moving average \\(respectively at ${NUM} and ${NUM}\\)\\.?`, 'gi'),
    'Harga berada di atas moving average 20 dan 50 periode (masing-masing di $1 dan $2).',
  ],
  [
    new RegExp(`The price stands below its 20 and 50 period moving average \\(respectively at ${NUM} and ${NUM}\\)\\.?`, 'gi'),
    'Harga berada di bawah moving average 20 dan 50 periode (masing-masing di $1 dan $2).',
  ],
  [
    new RegExp(`The (Gold|Silver|Oil) is trading above its upper Bollinger band \\(standing at ${NUM}\\)\\.?`, 'gi'),
    '$1 diperdagangkan di atas band Bollinger atas (di $2).',
  ],

  /* Narasi skenario */
  [
    /As prices close in on our first target, this level may spark a pullback\. However, a definitive break below it could pave the way for a deeper decline\./gi,
    'Saat harga mendekati target pertama kami, level ini bisa memicu pullback. Namun, penembusan tegas di bawahnya dapat membuka jalan penurunan yang lebih dalam.',
  ],
  [
    /As prices near our first target, a throwback could occur, though a clean break above could fuel further gains\./gi,
    'Saat harga mendekati target pertama kami, pullback bisa terjadi, meski penembusan bersih ke atas dapat memicu kenaikan lanjutan.',
  ],
  [
    /Price is almost testing our pivot level; this may be the last chance for a reversal\./gi,
    'Harga hampir menguji level pivot kami; ini bisa menjadi kesempatan terakhir untuk pembalikan arah.',
  ],
  [
    /Prices are now within reach of our first target, a level that could invite the price to consolidate\. On the flip side, a clear break above it may well sustain the upward move\./gi,
    'Harga kini mendekati target pertama kami, level yang bisa membuat harga konsolidasi. Sebaliknya, penembusan jelas ke atasnya dapat melanjutkan pergerakan naik.',
  ],
  [
    /Prices are now within reach of our first target, a level that could trigger a pullback\. On the flip side, a decisive break below it may extend the current decline\./gi,
    'Harga kini mendekati target pertama kami, level yang bisa memicu pullback. Sebaliknya, penembusan tegas di bawahnya dapat memperpanjang penurunan saat ini.',
  ],
  [
    /The asset's price is approaching our pivot level at a critical juncture, leaving little room for the asset to reverse its current trajectory\./gi,
    'Harga aset mendekati level pivot kami pada titik kritis, menyisakan sedikit ruang untuk membalik arah pergerakan saat ini.',
  ],
];

/* Judul pendek yang tidak mengikuti pola kalimat. */
const TITLES = [
  ['Pivotal moment', 'Momen penting'],
  ['the RSI is overbought', 'RSI jenuh beli'],
  ['the downside prevails.', 'kecenderungan turun berlaku.'],
  ['under pressure.', 'di bawah tekanan.'],
  ['Throwback or further upside?', 'Pullback atau kenaikan lanjutan?'],
  ['Rebound or deeper decline ahead?', 'Rebound atau penurunan lebih dalam?'],
  ['On the edge of pivot level', 'Di ambang level pivot'],
  ['Gains at stake near target', 'Kenaikan terancam di dekat target'],
  ['Critical support closing in', 'Support kritis mendekat'],
];

const ASSET_ID = { Gold: 'Emas', Silver: 'Perak', Oil: 'Minyak' };

function applyRules(text) {
  let out = String(text || '');
  for (const [re, id] of RULES) out = out.replace(re, id);
  return out.replace(/\bGold\b/g, ASSET_ID.Gold).replace(/\bSilver\b/g, ASSET_ID.Silver);
}

function translateTitle(title) {
  const raw = String(title || '').trim();
  const m = raw.match(/^Intraday:\s*(.*)$/i);
  const prefix = m ? 'Intraday: ' : '';
  let body = m ? m[1] : raw;

  for (const [en, id] of TITLES) {
    if (body.toLowerCase() === en.toLowerCase()) return prefix + id;
  }

  body = applyRules(body)
    .replace(/^Look for (.+)$/i, 'Cari $1')
    .replace(/^look for (.+)$/i, 'cari $1')
    .replace(/^Aim at (.+)$/i, 'Bidik $1')
    .replace(/^Towards (.+)$/i, 'Menuju $1')
    .replace(/^Watch (.+)$/i, 'Perhatikan $1')
    .replace(/^(.+?) in sight$/i, '$1 di depan mata');

  return prefix + body;
}

/* Konten detail: blok dipisah <br/>, judul bagian diterjemahkan. */
export function translateContent(content) {
  const heads = { preference: 'Preferensi', 'alternative scenario': 'Skenario alternatif', comment: 'Komentar' };
  return String(content || '')
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => heads[line.toLowerCase()] || applyRules(line))
    .join('<br/>');
}

export function translateSignal(item) {
  return {
    ...item,
    title: translateTitle(item.title),
    summary: applyRules(item.summary),
    content: item.content ? translateContent(item.content) : '',
    author: AUTHOR_ID,
    authorOriginal: item.author || '',
  };
}
