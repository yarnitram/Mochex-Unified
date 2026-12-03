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
    endpoint = app_base + "/api/chart-watchlist"
    call(endpoint, expected=401)
    call(endpoint, {"symbol": "BTC"}, expected=401)
    call(endpoint, {"id": str(uuid.uuid4())}, method="DELETE", expected=401)
    assert call(endpoint, headers=a)["tokens"] == []
    default_group = call(endpoint, headers=a)["groups"][0]
    other_group = call(endpoint, headers=b)["groups"][0]
    token = call(endpoint, {"symbol": "btc", "user_id": users[1], "entry_price": 100, "stop_loss": 95}, a)["token"]
    assert token["symbol"] == "BTC_USDT"
    for alias in ["BTCUSDT", "BTC_USDT", "btc/usdt"]:
        assert call(endpoint, {"symbol": alias}, a)["token"]["id"] == token["id"]
    assert len(call(endpoint, headers=a)["tokens"]) == 1
    assert call(endpoint, headers=b)["tokens"] == []
    call(endpoint, {"id": token["id"]}, b, method="DELETE", expected=404)
    assert len(call(endpoint, headers=a)["tokens"]) == 1
    for invalid in ["", "BTC/ETH", "BTC USDT", {"symbol": "BTC"}]:
        call(endpoint, {"symbol": invalid}, a, expected=400)
    # Direct Data API requests verify the database policies, beyond the owner filters in app routes.
    direct_b = {"apikey": env["NEXT_PUBLIC_SUPABASE_ANON_KEY"], "Authorization": "Bearer " + sessions[1]["access_token"]}
    rest = auth_base + "/rest/v1/chart_watchlist_tokens"
    assert call(rest + "?id=eq." + token["id"] + "&select=*", headers=direct_b) == []
    assert call(rest + "?id=eq." + token["id"], headers={**direct_b, "Prefer": "return=representation"}, method="DELETE") == []
    assert len(call(endpoint, headers=a)["tokens"]) == 1
    call(rest, {"user_id": users[0], "group_id": default_group["id"], "symbol": "ETH_USDT"}, direct_b, expected=403)
    call(rest + "?id=eq." + token["id"], {"user_id": users[1]}, direct_b, method="PATCH", expected=403)
    own_b = call(endpoint, {"symbol": "BTC_USDT"}, b)["token"]
    assert own_b["id"] != token["id"]
    for headers in [a, b]:
        workflow = call(app_base + "/api/chart-workflow", headers=headers)
        assert all(workflow[key] == [] for key in ["watchlist", "triggered", "trades", "journal"]), "Token save created trading records"
    group_endpoint = endpoint + "/groups"
    research = call(group_endpoint, {"name": " Research "}, a)["group"]
    assert research["name"] == "Research"
    separate = call(endpoint, {"symbol": "BTC", "group_id": research["id"]}, a)["token"]
    assert separate["id"] != token["id"]
    assert call(endpoint, {"symbol": "BTCUSDT", "group_id": research["id"]}, a)["token"]["id"] == separate["id"]
    call(group_endpoint, {"id": research["id"], "name": "Renamed Research"}, a, method="PATCH")
    assert any(group["name"] == "Renamed Research" for group in call(endpoint, headers=a)["groups"])
    call(group_endpoint, {"id": research["id"], "name": "Stolen"}, b, method="PATCH", expected=404)
    call(group_endpoint, {"id": research["id"]}, b, method="DELETE", expected=404)
    call(endpoint, {"symbol": "ETH", "group_id": research["id"]}, b, expected=400)
    call(rest, {"user_id": users[1], "group_id": research["id"], "symbol": "ETH_USDT"}, direct_b, expected=403)
    group_rest = auth_base + "/rest/v1/chart_watchlist_groups"
    call(group_rest + "?id=eq." + other_group["id"], {"user_id": users[0]}, direct_b, method="PATCH", expected=403)
    assert call(group_rest + "?id=eq." + research["id"] + "&select=*", headers=direct_b) == []
    assert call(endpoint, {"symbol": "H", "group_id": research["id"]}, a)["token"]["symbol"] == "H_USDT"
    call(group_endpoint, {"id": research["id"]}, a, method="DELETE")
    assert len(call(endpoint, headers=a)["tokens"]) == 1
    call(group_endpoint, {"id": default_group["id"]}, a, method="DELETE", expected=400)
    call(endpoint, {"id": token["id"]}, a, method="DELETE")
    assert call(endpoint, headers=a)["tokens"] == []
    assert len(call(endpoint, headers=b)["tokens"]) == 1
    extra = call(group_endpoint, {"name": "Concurrent deletion test"}, a)["group"]
    def remove_group(group_id):
        try:
            call(group_endpoint, {"id": group_id}, a, method="DELETE")
            return 200
        except AssertionError as error:
            if "got 400" in str(error) and "Keep at least one watchlist" in str(error): return 400
            raise
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(remove_group, [default_group["id"], extra["id"]]))
    assert sorted(statuses) == [200, 400]
    remaining = call(endpoint, headers=a)["groups"]
    assert len(remaining) == 1 and remaining[0]["id"] in [default_group["id"], extra["id"]]
    print("PASS: persisted grouped watchlists; profile create/rename/delete; per-profile deduplication; concurrent last-profile protection; direct RLS ownership; zero trading side effects.")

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
