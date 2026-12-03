import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/mexc/kline/route";

afterEach(() => vi.unstubAllGlobals());

describe("Futures-only kline route", () => {
  it("rejects an unsupported symbol before contacting MEXC", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET(new Request("http://localhost/api/mexc/kline?symbol=BTCUSD&interval=15m"));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns an upstream error instead of Spot or fabricated candles", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Futures feed unavailable")));
    const response = await GET(new Request("http://localhost/api/mexc/kline?symbol=XRP_USDT&interval=15m"));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ success: false, error: "Futures feed unavailable" });
  });

  it("labels and parses live Futures data", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      data: { time: [1700000000], open: [100], high: [102], low: [99], close: [101], vol: [5] },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET(new Request("http://localhost/api/mexc/kline?symbol=ETHUSDT&interval=1h"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      market: "MEXC_USDT_PERP",
      symbol: "ETH_USDT",
      candles: [{ time: 1700000000, close: 101 }],
    });
    expect(String(fetchMock.mock.calls[0][0])).toContain("/contract/kline/ETH_USDT?interval=Min60");
  });
});
