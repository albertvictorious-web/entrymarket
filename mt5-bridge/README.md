# Entry Market — MT5 Bridge

Worker kecil yang menghubungkan **Entry AI Trader** (web) dengan **MetaTrader 5** di VPS Windows.
Bridge ini:

1. Mengirim *heartbeat* tiap 30 detik (menandai akun real `connected` + sinkron balance/equity).
2. Mengambil order dari antrean (`/bridge/orders`) dan mengeksekusinya di MT5.
3. Melaporkan hasil eksekusi (tiket, harga, error) kembali ke web.

> **Penting:** jalankan hanya di VPS Windows yang Anda kendalikan. Token bridge bersifat rahasia —
> siapa pun yang memilikinya bisa mengirim order ke akun Anda.

---

## 1. Prasyarat

| Kebutuhan | Keterangan |
|---|---|
| VPS Windows | Windows Server 2016+ / Windows 10+, 2 vCPU, 2 GB RAM |
| MetaTrader 5 | Terminal MT5 terpasang & login ke akun real |
| Python 3.10+ | [python.org](https://www.python.org/downloads/windows/) — centang *Add Python to PATH* |
| Token bridge | `MT5_BRIDGE_TOKEN` dari dashboard Vercel (Settings → Environment Variables) |

---

## 2. Instalasi

Buka **PowerShell** di VPS:

```powershell
# 1. Siapkan folder
mkdir C:\entrymarket-bridge
cd C:\entrymarket-bridge

# 2. Salin file bridge.py ke folder ini (dari repo: mt5-bridge/bridge.py)

# 3. Buat virtual environment & install dependency
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install MetaTrader5 requests
```

Jika `Activate.ps1` diblokir, jalankan sekali:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

---

## 3. Konfigurasi

Buat file `config.json` di `C:\entrymarket-bridge`:

```json
{
  "api_base": "https://entrymarket.vercel.app",
  "bridge_token": "ISI_DENGAN_MT5_BRIDGE_TOKEN",
  "mt5_path": "C:\\Program Files\\MetaTrader 5\\terminal64.exe",
  "mt5_login": 12345678,
  "mt5_password": "password-akun-anda",
  "mt5_server": "NamaServer-Live",
  "poll_seconds": 5,
  "heartbeat_seconds": 30,
  "magic": 20261130,
  "deviation": 20
}
```

| Field | Arti |
|---|---|
| `api_base` | URL web Entry Market |
| `bridge_token` | Sama persis dengan env `MT5_BRIDGE_TOKEN` di Vercel |
| `mt5_path` | Lokasi `terminal64.exe` |
| `mt5_login` / `mt5_password` / `mt5_server` | Kredensial akun **real** yang sudah didaftarkan di web |
| `poll_seconds` | Interval cek order baru |
| `heartbeat_seconds` | Interval lapor status online |
| `magic` | Nomor penanda order dari Entry Market (jangan diubah sembarangan) |
| `deviation` | Toleransi slippage dalam point |

---

## 4. Menjalankan

```powershell
cd C:\entrymarket-bridge
.\.venv\Scripts\Activate.ps1
python bridge.py
```

Log yang benar akan terlihat seperti:

```
[12:00:01] MT5 terhubung: akun 12345678 (NamaServer-Live) balance 5000.00 USD
[12:00:01] heartbeat OK
[12:00:06] order 6b0d... EURUSD BUY 0.10 -> tiket 123456789 @ 1.09012
```

---

## 5. Jalankan otomatis saat VPS menyala

### Opsi A — Task Scheduler (paling sederhana)

1. Buka **Task Scheduler** → **Create Task**.
2. Tab **General**: nama `Entry Market Bridge`, centang *Run whether user is logged on or not*.
3. Tab **Triggers**: *At startup*.
4. Tab **Actions**: Program `C:\entrymarket-bridge\.venv\Scripts\python.exe`,
   Arguments `C:\entrymarket-bridge\bridge.py`, Start in `C:\entrymarket-bridge`.
5. Tab **Settings**: centang *Restart the task if it fails* → setiap 1 menit.

### Opsi B — NSSM (service Windows)

```powershell
# unduh nssm dari https://nssm.cc/download, lalu:
nssm install EntryMarketBridge "C:\entrymarket-bridge\.venv\Scripts\python.exe" "C:\entrymarket-bridge\bridge.py"
nssm set EntryMarketBridge AppDirectory "C:\entrymarket-bridge"
nssm set EntryMarketBridge Start SERVICE_AUTO_START
nssm start EntryMarketBridge
```

---

## 6. Checklist keamanan

- [ ] Token bridge **tidak** dibagikan / tidak di-commit ke Git.
- [ ] `config.json` hanya ada di VPS (jangan di repo).
- [ ] VPS memakai password kuat + RDP dibatasi IP.
- [ ] Akun real yang dipakai adalah akun khusus, bukan akun utama dengan seluruh dana.
- [ ] Uji dulu dengan akun **demo** di MT5 (ganti `mt5_login` ke akun demo) sebelum real.
- [ ] Pantau menu **Posisi & Trade** di web setelah order pertama.

---

## 7. Troubleshooting

| Gejala | Penyebab umum |
|---|---|
| `initialize() failed` | Path MT5 salah, atau terminal belum pernah login |
| `heartbeat 401` | `bridge_token` tidak sama dengan env Vercel |
| `heartbeat 404` | Akun belum didaftarkan di web sebagai akun **Real** |
| Order tidak masuk | Akun masih `pending` (bridge belum heartbeat) atau auto-trading mati |
| `order_send retcode 10027` | AutoTrading di terminal MT5 belum diaktifkan (tombol *Algo Trading*) |
| `retcode 10019` | Margin tidak cukup untuk lot yang diminta |
