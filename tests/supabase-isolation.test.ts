import { afterEach, describe, expect, it } from "vitest";
import { getSupabaseConfig } from "@/lib/supabase/server";
import { getSupabaseConfig as getMiddlewareConfig } from "@/lib/supabase/middleware";
import { createClient as createBrowserClient, getBrowserSupabaseConfig } from "@/lib/supabase/client";
import { AUTH_COOKIE_NAME } from "@/lib/supabase/auth-cookie";

const names = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SERVER_URL",
] as const;
const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));

afterEach(() => {
  for (const name of names) {
    const value = original[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("isolated Supabase configuration", () => {
  it("has no production fallback when configuration is missing", () => {
    for (const name of names) delete process.env[name];
    expect(getSupabaseConfig()).toEqual({ url: undefined, anonKey: undefined, serviceKey: "" });
    expect(() => createBrowserClient()).toThrow("requires its own Supabase URL and anon key");
  });

  it("uses only the configured instance", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
    expect(getSupabaseConfig()).toMatchObject({
      url: "http://127.0.0.1:54321",
      anonKey: "test-anon-key",
    });
  });

  it("uses an internal server URL while leaving the browser URL public", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
    process.env.SUPABASE_SERVER_URL = "http://host.docker.internal:54321";
    expect(getSupabaseConfig().url).toBe("http://host.docker.internal:54321");
    expect(getMiddlewareConfig().url).toBe("http://host.docker.internal:54321");
    expect(getBrowserSupabaseConfig().supabaseUrl).toBe("http://127.0.0.1:54321");
    expect((createBrowserClient().auth as unknown as { storageKey: string }).storageKey).toBe(AUTH_COOKIE_NAME);
  });
});
