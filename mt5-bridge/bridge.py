#!/usr/bin/env python3
"""
Entry Market — MT5 Bridge
Menghubungkan Entry AI Trader (web) dengan MetaTrader 5 di VPS Windows.

Jalankan:  python bridge.py
Konfigurasi: config.json (lihat README.md)
"""

from __future__ import annotations

import json
import logging
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

try:
    import MetaTrader5 as mt5
except ImportError:  # pragma: no cover
    print("MetaTrader5 belum terpasang. Jalankan: pip install MetaTrader5 requests")
    sys.exit(1)

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "config.json"

logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("bridge")


def load_config() -> dict:
    if not CONFIG_PATH.exists():
        log.error("config.json tidak ditemukan di %s", BASE_DIR)
        sys.exit(1)
    with CONFIG_PATH.open("r", encoding="utf-8") as fh:
        cfg = json.load(fh)

    token = os.environ.get("MT5_BRIDGE_TOKEN") or cfg.get("bridge_token", "")
    if not token or token.startswith("ISI_"):
        log.error("bridge_token belum diisi (config.json atau env MT5_BRIDGE_TOKEN)")
        sys.exit(1)
    cfg["bridge_token"] = token
    cfg.setdefault("api_base", "https://entrymarket.vercel.app")
    cfg.setdefault("poll_seconds", 5)
    cfg.setdefault("heartbeat_seconds", 30)
    cfg.setdefault("magic", 20261130)
    cfg.setdefault("deviation", 20)
    return cfg


class Api:
    def __init__(self, base: str, token: str):
        self.base = base.rstrip("/")
        self.session = requests.Session()
        self.session.headers.update(
            {"Content-Type": "application/json", "x-bridge-token": token}
        )

    def heartbeat(self, payload: dict) -> bool:
        try:
            r = self.session.post(
                f"{self.base}/api/ai-trading/bridge/heartbeat", json=payload, timeout=15
            )
            if r.status_code != 200:
                log.warning("heartbeat gagal (%s): %s", r.status_code, r.text[:160])
                return False
            return True
        except requests.RequestException as exc:
            log.warning("heartbeat error: %s", exc)
            return False

    def orders(self) -> list[dict]:
        try:
            r = self.session.get(f"{self.base}/api/ai-trading/bridge/orders", timeout=15)
            if r.status_code != 200:
                log.warning("ambil order gagal (%s): %s", r.status_code, r.text[:160])
                return []
            return r.json().get("orders", [])
        except requests.RequestException as exc:
            log.warning("ambil order error: %s", exc)
            return []

    def report(self, order_id: str, ok: bool, ticket=None, price=None, error=None) -> None:
        try:
            self.session.post(
                f"{self.base}/api/ai-trading/bridge/orders/{order_id}/result",
                json={"ok": ok, "ticket": ticket, "price": price, "error": error},
                timeout=15,
            )
        except requests.RequestException as exc:
            log.warning("lapor hasil error: %s", exc)


def connect_mt5(cfg: dict) -> bool:
    kwargs = {}
    if cfg.get("mt5_path"):
        kwargs["path"] = cfg["mt5_path"]
    if cfg.get("mt5_login"):
        kwargs.update(
            login=int(cfg["mt5_login"]),
            password=cfg.get("mt5_password", ""),
            server=cfg.get("mt5_server", ""),
        )
    if not mt5.initialize(**kwargs):
        log.error("initialize() gagal: %s", mt5.last_error())
        return False

    info = mt5.account_info()
    if info is None:
        log.error("account_info() kosong: %s", mt5.last_error())
        return False
    log.info(
        "MT5 terhubung: akun %s (%s) balance %.2f %s",
        info.login,
        info.server,
        info.balance,
        info.currency,
    )
    return True


def account_payload() -> dict | None:
    info = mt5.account_info()
    if info is None:
        return None
    return {
        "login": str(info.login),
        "broker": info.company or "",
        "balance": float(info.balance),
        "equity": float(info.equity),
        "currency": info.currency,
        "version": "bridge-py-1.0",
    }


def resolve_symbol(symbol: str) -> str | None:
    """Cari nama simbol yang tersedia di broker (mis. EURUSD, EURUSD.a, EURUSDm)."""
    if mt5.symbol_info(symbol) is not None:
        return symbol
    for suffix in (".a", "m", ".raw", ".pro", ".ecn", "_i", ".i"):
        candidate = f"{symbol}{suffix}"
        if mt5.symbol_info(candidate) is not None:
            return candidate
    return None


def send_order(order: dict, cfg: dict) -> tuple[bool, str | None, float | None, str | None]:
    symbol = resolve_symbol(order["symbol"])
    if not symbol:
        return False, None, None, f"Simbol {order['symbol']} tidak ditemukan di broker"

    info = mt5.symbol_info(symbol)
    if not info.visible:
        mt5.symbol_select(symbol, True)

    tick = mt5.symbol_info_tick(symbol)
    if tick is None:
        return False, None, None, "Tick harga tidak tersedia"

    is_buy = order["direction"].upper() == "BUY"
    price = tick.ask if is_buy else tick.bid
    digits = info.digits

    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": float(order["lot"]),
        "type": mt5.ORDER_TYPE_BUY if is_buy else mt5.ORDER_TYPE_SELL,
        "price": round(price, digits),
        "sl": round(float(order["stopLoss"]), digits) if order.get("stopLoss") else 0.0,
        "tp": round(float(order["takeProfit"]), digits) if order.get("takeProfit") else 0.0,
        "deviation": int(cfg["deviation"]),
        "magic": int(cfg["magic"]),
        "comment": "EntryMarket AI",
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_IOC,
    }

    result = mt5.order_send(request)
    if result is None:
        return False, None, None, f"order_send None: {mt5.last_error()}"

    if result.retcode != mt5.TRADE_RETCODE_DONE:
        # sebagian broker hanya mendukung FOK
        if result.retcode == mt5.TRADE_RETCODE_INVALID_FILL:
            request["type_filling"] = mt5.ORDER_FILLING_FOK
            result = mt5.order_send(request)

    if result is None or result.retcode != mt5.TRADE_RETCODE_DONE:
        code = getattr(result, "retcode", "?")
        comment = getattr(result, "comment", "")
        return False, None, None, f"retcode {code} {comment}".strip()

    return True, str(result.order), float(result.price), None


def main() -> None:
    cfg = load_config()
    api = Api(cfg["api_base"], cfg["bridge_token"])

    if not connect_mt5(cfg):
        sys.exit(1)

    last_heartbeat = 0.0
    log.info("Bridge aktif. Polling order tiap %ss.", cfg["poll_seconds"])

    while True:
        try:
            now = time.time()

            if now - last_heartbeat >= cfg["heartbeat_seconds"]:
                payload = account_payload()
                if payload:
                    if api.heartbeat(payload):
                        log.info("heartbeat OK (balance %.2f)", payload["balance"])
                else:
                    log.warning("account_info() kosong, mencoba reconnect")
                    mt5.shutdown()
                    connect_mt5(cfg)
                last_heartbeat = now

            for order in api.orders():
                oid = order["_id"]
                log.info(
                    "order %s %s %s %.2f lot",
                    oid[:8],
                    order["symbol"],
                    order["direction"],
                    float(order["lot"]),
                )
                ok, ticket, price, error = send_order(order, cfg)
                if ok:
                    log.info("  -> tiket %s @ %s", ticket, price)
                else:
                    log.warning("  -> gagal: %s", error)
                api.report(oid, ok, ticket, price, error)

            time.sleep(cfg["poll_seconds"])
        except KeyboardInterrupt:
            log.info("Bridge dihentikan.")
            break
        except Exception as exc:  # noqa: BLE001
            log.exception("Error tak terduga: %s", exc)
            time.sleep(10)

    mt5.shutdown()


if __name__ == "__main__":
    main()
