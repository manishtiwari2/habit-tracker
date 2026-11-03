import { describe, expect, it } from "vitest";
import { describeSupabaseConfig } from "./supabaseClient";

describe("describeSupabaseConfig", () => {
  const KEY = "some-anon-key";

  it("is fine when both values are valid", () => {
    expect(describeSupabaseConfig("https://abc.supabase.co", KEY)).toBeNull();
  });

  it("is fine when nothing is set (offline demo mode)", () => {
    expect(describeSupabaseConfig(undefined, undefined)).toBeNull();
    expect(describeSupabaseConfig("", "")).toBeNull();
  });

  it("flags a half-set configuration", () => {
    expect(describeSupabaseConfig("https://abc.supabase.co", undefined)).toMatch(/set both/);
    expect(describeSupabaseConfig(undefined, KEY)).toMatch(/set both/);
  });

  it("flags a placeholder URL such as the Vercel sensitive-value text", () => {
    expect(describeSupabaseConfig("[SENSITIVE]", KEY)).toMatch(/not a valid URL/);
  });

  it("flags a URL with quotes, spaces or no scheme", () => {
    expect(describeSupabaseConfig('"https://abc.supabase.co"', KEY)).toMatch(/not a valid URL/);
    expect(describeSupabaseConfig("abc.supabase.co", KEY)).toMatch(/not a valid URL/);
    expect(describeSupabaseConfig("https://abc .supabase.co", KEY)).toMatch(/not a valid URL/);
  });
});
