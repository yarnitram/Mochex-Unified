"""Authenticated end-to-end API check on local Docker; never prints credentials."""
from pathlib import Path
import base64
import concurrent.futures
import json
import subprocess
import urllib.error
import urllib.request
import urllib.parse
import uuid

root = Path(__file__).resolve().parents[1]
env = dict(line.split("=", 1) for line in (root / "deploy/docker.env").read_text().splitlines() if "=" in line and not line.lstrip().startswith("#"))
auth_base = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
if urllib.parse.urlsplit(auth_base).hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise RuntimeError("This disposable test only supports a loopback local Supabase stack")
app_base = "http://localhost:3015"
users = []
sessions = []
def call(url, body=None, headers=None, method=None, expected=200):
    request = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json", **(headers or {})}, method=method)
    try:
        response = urllib.request.urlopen(request, timeout=30)
        status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    if status != expected:
        raise AssertionError(f"Expected HTTP {expected}, got {status}: {raw.decode()[:300]}")
    return json.loads(raw) if raw else {}
admin = {"apikey": env["SUPABASE_SERVICE_ROLE_KEY"], "Authorization": "Bearer " + env["SUPABASE_SERVICE_ROLE_KEY"]}
def make_user():
    email, password = f"chart-{uuid.uuid4()}@example.invalid", str(uuid.uuid4()) + "aA7!"
    user = call(auth_base + "/auth/v1/admin/users", {"email": email, "password": password, "email_confirm": True}, admin)
    users.append(str(uuid.UUID(user["id"])))
    session = call(auth_base + "/auth/v1/token?grant_type=password", {"email": email, "password": password}, {"apikey": env["NEXT_PUBLIC_SUPABASE_ANON_KEY"]})
    sessions.append(session)
    encoded = "base64-" + base64.urlsafe_b64encode(json.dumps(session, separators=(",", ":")).encode()).decode().rstrip("=")
    pieces = [encoded[index:index + 3000] for index in range(0, len(encoded), 3000)]
    name = "sb-mochex-unified-auth-token"
    return {"Cookie": "; ".join(f"{name + ('.' + str(index) if len(pieces) > 1 else '')}={piece}" for index, piece in enumerate(pieces))}
try:
    a, b = make_user(), make_user()
    call(app_base + "/api/chart-workflow", expected=401)
    setup = call(app_base + "/api/watchlist", {"symbol": "BTC_USDT", "entry_price": 100, "stop_loss": 95, "take_profit": 110, "notes": "Disposable chart HTTP integration"}, a, expected=201)["item"]
    snapshot = call(app_base + "/api/chart-workflow", headers=a)
    assert any(row["id"] == setup["id"] for row in snapshot["watchlist"])
    triggered = call(app_base + "/api/triggered-watchlist", {"symbol": "BTC_USDT", "source_item_id": setup["id"], "entry_price": 100, "stop_loss": 95, "take_profit": 110, "fired_price": 100}, a, expected=201)
    trigger_id = triggered["item"]["id"]
    plan = {"symbol": "BTCUSDT", "side": "long", "entry": 100, "stop": 95, "target": 110, "margin": 10, "leverage": 2,
            "source": "triggered", "record": trigger_id, "request_id": str(uuid.uuid4())}
    trade = call(app_base + "/api/chart-workflow", plan, a)["trade"]
    assert call(app_base + "/api/chart-workflow", plan, a)["trade"]["id"] == trade["id"]
    call(app_base + "/api/chart-workflow", {**plan, "request_id": str(uuid.uuid4())}, b, expected=400)
    assert call(app_base + "/api/chart-workflow", headers=b)["trades"] == []
    call(app_base + "/api/trade-alerts/close", {"alert_id": trade["id"], "exit_price": 110}, b, expected=404)
    def close(_):
        return call(app_base + "/api/trade-alerts/close", {"alert_id": trade["id"], "exit_price": 110, "leverage": 2}, a)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(close, range(2)))
    assert all(item["journalLogged"] for item in results)
    assert results[0]["journalId"] == results[1]["journalId"]
    snapshot = call(app_base + "/api/chart-workflow", headers=a)
    journals = [row for row in snapshot["journal"] if row.get("source_trade_alert_id") == trade["id"]]
    assert len(journals) == 1
    journal = journals[0]
    actual = call(app_base + "/api/trades?account=" + journal["account_id"], headers=a)["trades"]
    assert abs(next(row for row in actual if row["id"] == journal["id"])["pnl_dollars"] - 2) < .000001
    assert call(app_base + "/api/chart-workflow", headers=b)["journal"] == []
    manual = call(app_base + "/api/trade-alerts/manual", {"symbol": "BTC", "entry_price": 100, "stop_loss": 95, "take_profit": 110,
        "margin_usd": 10, "leverage": 2, "status": "closed", "exit_price": 110}, a)["alert"]
    editable = call(app_base + "/api/chart-workflow", {**plan, "source": None, "record": None, "request_id": str(uuid.uuid4())}, a)["trade"]
    call(app_base + "/api/trade-alerts/" + editable["id"], {"status": "closed", "exit_price": 110}, a, method="PATCH")
    automatic = call(app_base + "/api/chart-workflow", {**plan, "source": None, "record": None, "request_id": str(uuid.uuid4())}, a)["trade"]
    def check(_):
        return call(app_base + "/api/trade-alerts/check", {}, a)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        checks = list(pool.map(check, range(2)))
    assert not any(item.get("priceError") for item in checks), "Live MEXC ticker unavailable for automatic-close check"
    snapshot = call(app_base + "/api/chart-workflow", headers=a)
    for alert_id in [manual["id"], editable["id"], automatic["id"]]:
        assert len([row for row in snapshot["journal"] if row.get("source_trade_alert_id") == alert_id]) == 1
    assert len(snapshot["journal"]) == 4, "A close path wrote an extra unlinked journal entry"
    assert next(row for row in snapshot["trades"] if row["id"] == automatic["id"])["source"] == "closed-trade"
    call(app_base + "/api/trade-alerts/" + editable["id"], {"exit_price": 112}, a, method="PATCH")
    edited_journals = [row for row in call(app_base + "/api/chart-workflow", headers=a)["journal"] if row.get("source_trade_alert_id") == editable["id"]]
    assert len(edited_journals) == 1 and edited_journals[0]["exit_price"] == 112
    print("PASS: watchlist -> triggered -> chart -> concurrent close -> one journal; P&L agrees; manual/edited/automatic closes each journal once; ownership isolation.")
finally:
    for session in sessions:
        try:
            call(auth_base + "/auth/v1/logout?scope=global", headers={"apikey": env["NEXT_PUBLIC_SUPABASE_ANON_KEY"], "Authorization": "Bearer " + session["access_token"]}, method="POST", expected=204)
        except Exception:
            pass
    if users:
        ids = ",".join("'" + user + "'" for user in users)
        cleanup = f"""begin;
        delete from public.trades where account_id in (select id from public.accounts where user_id in ({ids}));
        delete from public.trade_alerts where user_id in ({ids});
        delete from public.triggered_watchlist_items where user_id in ({ids});
        delete from public.watchlist_items where user_id in ({ids});
        delete from public.notifications where user_id in ({ids});
        delete from public.accounts where user_id in ({ids});
        delete from auth.users where id in ({ids});
        commit;"""
        result = subprocess.run(["docker","exec","-i","supabase_db_workspace","psql","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],
                                input=cleanup, text=True, capture_output=True)
        if result.returncode: raise RuntimeError("Disposable fixture cleanup failed: " + result.stderr)
    print("Removed disposable users and HTTP workflow records.")
