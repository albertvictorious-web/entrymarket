# Copy Trade — Struktur Sistem

Dokumen rancangan untuk fitur **Copy Trade** di website Entry Market.
Tujuan: trader (master) menghubungkan akun **real MT5**, menentukan **biaya**, dan trader lain (follower) dapat **mengikuti** strateginya secara otomatis.

Stack saat ini: Express 5 + MongoDB Atlas + Vercel (serverless) + SPA vanilla JS.
Modul terkait yang sudah ada: `traders` (auth pengunjung situs), `mt5-bridge` (Python worker), `ai_accounts` (akun MT5 untuk Entry AI), dashboard internal (`/api/*`).

---

## 1. Aktor & peran

| Aktor | Koleksi | Kemampuan |
|---|---|---|
| **Trader** | `traders` (sudah ada) | Daftar/login di situs, menjadi follower dan/atau master |
| **Master** | `copy_masters` | Hubungkan akun real, atur strategi + biaya, publikasikan, lihat follower & payout |
| **Follower** | `copy_accounts` | Pilih master, atur mode & risiko, bayar, pause/cancel |
| **Admin** | `users` role `admin`/`master` | Verifikasi master, atur batas biaya, pantau invoice & payout |

Satu trader bisa menjadi master **dan** follower sekaligus.

---

## 2. Alur utama

### 2.1 Master mendaftarkan akun real
```
Trader login
  → Buat strategi (nama, deskripsi, fee, risiko)
  → Hubungkan akun real MT5 (login + server investor/read-only, atau MetaApi)
  → Sistem verifikasi (status akun real, bukan demo; heartbeat bridge)
  → Admin approve
  → Master ACTIVE → tampil di daftar Copy Trade
```

### 2.2 Follower mengikuti master
```
Follower pilih master
  → Atur mode copy (ratio / fixed lot / equity ratio), max lot, batas loss
  → Sistem buat invoice (bulan pertama / profit share)
  → Pembayaran sukses → copy_account ACTIVE
  → Setiap trade master difan-out ke akun follower (executor)
```

### 2.3 Siklus trade
```
MT5 master (via bridge / MetaApi)
  → POST /api/copy-trade/bridge/trades  (trade dibuka/ditutup)
  → Server catat copy_trades + update stats
  → Fan-out: untuk tiap follower ACTIVE → hitung volume → copy_orders (queued)
  → Executor (MetaApi / bridge follower) eksekusi → update status + tiket
```

---

## 3. Struktur data (MongoDB)

### 3.1 `copy_masters`
```js
{
  _id,
  traderId,                 // ref traders._id (pemilik)
  name, slug, description,
  status,                   // draft | pending | active | paused | rejected | suspended
  visibility,               // public | private (link saja)
  account: {
    provider,               // 'metaapi' | 'bridge'
    login, server, broker, currency,
    demo: false,            // wajib real
    balance, equity,
    metaApiAccountId,       // bila provider metaapi
    verifiedAt,
  },
  bridge: {
    tokenHash, lastSeenAt, version, ipHash
  },
  fee: {
    model,                  // monthly | profit_share | per_lot | hybrid
    monthly,                // IDR / bulan
    profitSharePct,         // % dari profit follower
    perLot,                 // IDR / lot
    minCapital,             // modal minimum follower
    maxFollowers,
    trialDays,
  },
  risk: {
    maxDrawdownPct,         // stop copy bila DD master melewati
    stopOnDrawdown,         // bool
    symbols,                // whitelist (kosong = semua)
    maxLotPerTrade,
  },
  stats: {
    followers, aum, roi30d, roi90d, winRate, maxDD,
    trades, updatedAt
  },
  createdAt, updatedAt
}
```
Index: `{ traderId: 1 }`, `{ slug: 1 } unique`, `{ status: 1, "stats.roi30d": -1 }`.

### 3.2 `copy_accounts` (langganan follower)
```js
{
  _id,
  masterId, followerTraderId,
  mode,                     // ratio | fixed_lot | equity_ratio
  ratio,                    // 1.0 = sama dengan master
  fixedLot,
  maxLot,
  status,                   // pending_payment | active | paused | expired | cancelled
  billing: {
    model, amount, nextChargeAt, lastPaidAt, invoiceId
  },
  risk: {
    maxDailyLoss, maxLot, stopOutPct
  },
  provider: {                 // akun follower untuk eksekusi
    type,                     // metaapi | bridge
    metaApiAccountId, login, server, connected
  },
  createdAt, activatedAt, cancelledAt
}
```
Index: `{ masterId: 1, status: 1 }`, `{ followerTraderId: 1, status: 1 }`, unique `{ masterId: 1, followerTraderId: 1 }` (satu langganan aktif per pasangan).

### 3.3 `copy_trades` (posisi master)
```js
{
  _id, masterId, ticket, symbol, side, volume,
  openPrice, closePrice, sl, tp, profit, commission, swap,
  status,                   // open | closed
  openedAt, closedAt, source // bridge | metaapi
}
```
Index: `{ masterId: 1, openedAt: -1 }`, `{ masterId: 1, status: 1 }`.

### 3.4 `copy_orders` (fan-out & eksekusi)
```js
{
  _id, masterId, masterTradeId, followerTraderId, copyAccountId,
  symbol, side, volume, sl, tp,
  idempotencyKey,           // `${masterTradeId}:${copyAccountId}`
  status,                   // queued | sent | filled | failed | skipped
  attempts, ticket, price, error,
  createdAt, sentAt, filledAt
}
```
Index: unique `{ idempotencyKey: 1 }`, `{ status: 1, createdAt: 1 }`.

### 3.5 `copy_invoices`
```js
{
  _id, masterId, followerTraderId, copyAccountId,
  period,                   // '2026-12' | 'profit:2026-12'
  kind,                     // subscription | profit_share | per_lot
  amount, platformFee, masterShare,
  status,                   // pending | paid | expired | refunded
  provider, reference, paidAt, createdAt
}
```
Index: `{ copyAccountId: 1, period: 1 }`, `{ status: 1, createdAt: 1 }`.

### 3.6 `copy_equity` (grafik performa)
```js
{ masterId, at, balance, equity, drawdownPct }
```
Index: `{ masterId: 1, at: -1 }` (simpan snapshot 15–60 menit; retensi 1 tahun).

### 3.7 `copy_payouts`
```js
{ masterId, period, gross, platformFee, net, status, providerRef, paidAt, createdAt }
```

### 3.8 `copy_audit` (opsional, wajib untuk keamanan)
```js
{ actorType, actorId, action, targetType, targetId, meta, ip, at }
```

---

## 4. API

Prefix: `/api/copy-trade`. Auth trader memakai token `traders` (sudah ada); admin memakai `authRequired` + role.

### 4.1 Publik
| Method | Path | Fungsi |
|---|---|---|
| GET | `/masters` | Daftar master aktif (filter ROI, DD, fee, min capital; sort; paginate) |
| GET | `/masters/:slug` | Detail + stats + equity curve + posisi terbuka |
| GET | `/masters/:slug/performance` | Equity curve & metrik |

### 4.2 Trader (follower/master)
| Method | Path | Fungsi |
|---|---|---|
| POST | `/masters` | Buat strategi (draft) |
| PATCH | `/masters/:id` | Ubah strategi/fee/risk (owner) |
| POST | `/masters/:id/account` | Hubungkan akun real (MetaApi / kredensial bridge) |
| POST | `/masters/:id/publish` | Ajukan verifikasi |
| POST | `/masters/:id/pause` | Pause strategi |
| GET | `/mine/master` | Dashboard master (follower, P/L, payout) |
| POST | `/masters/:id/follow` | Buat langganan + invoice |
| GET | `/mine/follows` | Langganan saya |
| PATCH | `/follows/:id` | Ubah mode/ratio/risk, pause/resume |
| DELETE | `/follows/:id` | Cancel |
| POST | `/follows/:id/pay` | Bayar invoice (gateway/manual) |

### 4.3 Bridge / executor
| Method | Path | Auth | Fungsi |
|---|---|---|---|
| POST | `/bridge/heartbeat` | token per-master | Status akun + balance/equity |
| POST | `/bridge/trades` | token per-master | Batch trade open/close |
| GET | `/bridge/config` | token per-master | Konfirmasi strategi & status |
| GET | `/executor/orders` | token per-akun | Ambil order follower (jika bridge) |
| POST | `/executor/orders/:id/result` | token per-akun | Hasil eksekusi |

### 4.4 Master Admin (platform)
Kontrol copy trade hanya untuk role **master** (Master Admin), bukan admin tenant.

| Method | Path | Fungsi |
|---|---|---|
| GET | `/admin/masters?status=pending` | Verifikasi master |
| POST | `/admin/masters/:id/approve` | Setujui |
| POST | `/admin/masters/:id/reject` | Tolak + alasan |
| GET | `/admin/invoices` | Pantau pembayaran |
| POST | `/admin/payouts` | Proses payout master |
| GET | `/admin/stats` | Ringkasan platform |

### 4.5 Cron (Vercel Cron)
| Path | Jadwal | Fungsi |
|---|---|---|
| `/api/cron/copy-dispatch` | tiap menit | Kirim `copy_orders` queued ke executor |
| `/api/cron/copy-equity` | tiap 15 menit | Snapshot equity + hitung DD, pause bila perlu |
| `/api/cron/copy-billing` | harian | Tagih langganan, profit share, suspend overdue |

---

## 5. Eksekusi order — pilihan arsitektur

### Opsi A — MetaApi (rekomendasi produksi)
- Master dan follower masing-masing punya akun cloud MT5 (MetaApi).
- Server hanya menyimpan `metaApiAccountId`; password tidak disimpan.
- Fan-out order dieksekusi via REST/SDK MetaApi; hasil di-update.
- Kelebihan: tidak perlu VPS per akun, skalabel, aman.
- Biaya: langganan MetaApi per akun.

### Opsi B — Bridge lokal per akun (murah, terbatas)
- Reuse `mt5-bridge` yang sudah ada, tetapi **token per akun** (bukan token global).
- Master menjalankan bridge read-only untuk melaporkan trade.
- Follower harus menjalankan bridge sendiri untuk eksekusi → tidak praktis untuk banyak follower.
- Cocok untuk MVP/uji internal, bukan skala publik.

### Opsi C — Broker PAMM/MAM API
- Jika broker partner menyediakan PAMM/MAM, eksekusi di sisi broker.
- Perlu kerja sama dan API broker; paling ideal secara operasional bila tersedia.

**Rekomendasi:** bangun interface `executor` yang abstrak, mulai dengan Opsi B untuk uji internal, siapkan Opsi A untuk produksi.

---

## 6. Fee & billing

Model biaya (dipilih master, dibatasi admin):
| Model | Perhitungan |
|---|---|
| `monthly` | Biaya tetap per bulan |
| `profit_share` | % dari profit bersih follower per bulan |
| `per_lot` | Biaya per lot yang dicopy |
| `hybrid` | Bulanan + profit share |

Aturan:
- Batas wajar ditetapkan admin (mis. bulanan 0–2 juta, profit share 0–40%, per lot 0–100rb).
- Platform mengambil komisi (mis. 15%) dari fee master.
- Invoice dibuat saat follow, lalu berulang sesuai model.
- Grace period 3 hari; gagal bayar → `paused`; 14 hari → `cancelled`.
- Profit share dihitung dari `copy_trades` follower pada periode berjalan.

Payment gateway: Midtrans Snap / Xendit (IDR). Fase awal bisa transfer manual + verifikasi admin.

---

## 7. Risk engine

Saat menerima trade master:
1. Validasi strategi `active`, akun master `verified`.
2. Untuk tiap follower aktif:
   - Hitung volume: `ratio × volume`, `fixedLot`, atau `equity_ratio = (followerEquity / masterEquity) × volume × ratio`.
   - Clamp ke `maxLot` follower & `risk.maxLotPerTrade` master.
   - Cek whitelist simbol, margin bebas, dan daily loss limit.
3. Buat `copy_orders` dengan `idempotencyKey` unik.
4. Bila master DD > `maxDrawdownPct`: pause semua follower + notifikasi.

Perlindungan follower: max lot, stop-out %, batas loss harian, pause manual.

---

## 8. UI / halaman

### Website publik (`public/site.html`)
| Route | Isi |
|---|---|
| `#/copy` | **Daftar master**: filter (ROI, risk, fee, min capital), kartu master (equity curve, ROI, DD, followers, fee), CTA Ikuti |
| `#/copy/:slug` | **Detail master**: profil, metrik, equity curve, posisi terbuka, aturan risiko, fee, tombol Ikuti |
| `#/copy/account` | **Akun copy saya**: langganan aktif, P/L, invoice, pause/resume/cancel |
| `#/copy/master` | **Dashboard master**: status verifikasi, akun real, fee, follower, P/L, payout, publish/pause |

Menu kategori di beranda: tile **Copy Trade** → `#/copy` (sudah ada di data kategori, tinggal arahkan).

### Dashboard internal (Master Admin)
Menu **Copy Trade** di grup Platform — hanya muncul untuk role `master`:
- Master pending (approve/reject + cek akun real)
- Semua master + performa
- Invoice & payout
- Pengaturan platform: batas fee, komisi, gateway

---

## 9. Keamanan

- Token bridge **per akun** (hash di DB, bisa dicabut), bukan token global.
- Kredensial MT5: gunakan MetaApi (tanpa simpan password). Jika bridge, simpan terenkripsi (AES-GCM + kunci env), bukan base64.
- Wajib verifikasi akun **real** (bukan demo) dan status heartbeat.
- Verifikasi identitas master (KYC ringan) sebelum payout.
- Audit log untuk approve/reject, pause, payout.
- Rate limit endpoint publik & bridge.
- Jangan pernah menampilkan nomor akun penuh / kredensial di API publik.

---

## 10. Roadmap implementasi

**Fase 1 — Fondasi (tanpa eksekusi otomatis)**
- Koleksi + index, API master list/detail, registrasi strategi, verifikasi admin.
- Halaman `#/copy` & detail, tombol follow → invoice manual.
- Statistik dari input bridge read-only.

**Fase 2 — Eksekusi otomatis**
- Integrasi MetaApi (atau bridge per-akun), worker dispatch, risk engine, idempotensi.
- Halaman akun follower & dashboard master.

**Fase 3 — Billing & payout**
- Gateway pembayaran, invoice berulang, profit share otomatis, payout master.

**Fase 4 — Skala**
- Leaderboard, notifikasi, equity curve historis, laporan pajak.

---

## 11. Keputusan yang sudah ditetapkan

- **Pembayaran:** manual (transfer bank + verifikasi admin) untuk fase 1.
- **Komisi platform:** 20% dari fee master.
- **Eksekusi otomatis:** belum ditentukan (MetaApi vs bridge) — ditunda ke fase 2.
- **Kontrol copy trade:** hanya Master Admin (role `master`), bukan admin tenant.

## 12. Keputusan yang masih terbuka

1. Model fee default & batas maksimum per model?
2. Payment gateway: Midtrans, Xendit, atau manual dulu?
3. Eksekusi: MetaApi (berbayar, produksi) atau bridge-only (murah, terbatas)?
4. Verifikasi master: investor password read-only, MetaApi read-only, atau heartbeat bridge?
5. Komisi platform (%) dan skema payout master?
6. Modal minimum follower & batas jumlah follower per master?
