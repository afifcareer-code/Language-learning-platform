import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  checkGoogleToken,
  googleAuthorizeUrl,
  googleClient,
  googleErrorFrom,
  googleRedirectUri,
  newGoogleFlow,
  parseGoogleFlow,
} from "@/server/auth/google";

const now = Date.UTC(2026, 11, 26);
const claims = {
  iss: "https://accounts.google.com",
  aud: "client",
  exp: now / 1000 + 60,
  nonce: "nonce",
  sub: "123",
  email: "Ani@Example.test",
  email_verified: true,
  name: "Ani",
};
const token = (change: object = {}) =>
  `h.${Buffer.from(JSON.stringify({ ...claims, ...change })).toString("base64url")}.s`;
const check = (value: unknown) => checkGoogleToken(value, "client", "nonce", now);

afterEach(() => vi.unstubAllEnvs());

describe("Google id token", () => {
  it("gives the person behind a valid token", () => {
    expect(check(token())).toEqual({ googleId: "123", email: "Ani@Example.test", name: "Ani" });
  });

  it.each([
    ["another issuer", { iss: "https://evil.example" }],
    ["another app", { aud: "other" }],
    ["an expired token", { exp: now / 1000 - 1 }],
    ["another sign-in", { nonce: "other" }],
    ["no id", { sub: undefined }],
  ])("refuses %s", (_, change) => {
    expect(() => check(token(change))).toThrow("google_failed");
  });

  it("refuses what is not a token", () => {
    for (const value of [undefined, "", "a.b.c", 3]) expect(() => check(value)).toThrow("google_failed");
  });

  it("refuses an email Google has not verified", () => {
    expect(() => check(token({ email_verified: false }))).toThrow("google_unverified");
    expect(() => check(token({ email_verified: undefined }))).toThrow("google_unverified");
  });
});

describe("Google settings", () => {
  it("needs accounts mode and both keys", () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubEnv("AUTH_MODE", "single");
    expect(googleClient()).toBeNull();
    vi.stubEnv("AUTH_MODE", "accounts");
    expect(googleClient()).toEqual({ id: "id", secret: "secret" });
    vi.stubEnv("GOOGLE_CLIENT_SECRET", " ");
    expect(googleClient()).toBeNull();
  });

  it("returns to APP_URL, or to the address that was opened", () => {
    const headers = new Headers({
      host: "internal",
      "x-forwarded-host": "learn.test",
      "x-forwarded-proto": "https",
    });
    vi.stubEnv("APP_URL", "");
    expect(googleRedirectUri(headers)).toBe("https://learn.test/api/auth/google/callback");
    vi.stubEnv("APP_URL", "https://app.test/");
    expect(googleRedirectUri(headers)).toBe("https://app.test/api/auth/google/callback");
  });

  it("keeps the secret half of the flow out of the address", () => {
    const flow = newGoogleFlow(true);
    const url = googleAuthorizeUrl("client", "https://app.test/cb", flow);
    expect(url).toContain("https://accounts.google.com/");
    expect(url).not.toContain(flow.verifier);
    expect(parseGoogleFlow(JSON.stringify(flow))).toEqual(flow);
    for (const bad of [undefined, "", "{}", '{"state":"x"}']) expect(parseGoogleFlow(bad)).toBeNull();
  });

  it("shows only known errors", () => {
    expect(googleErrorFrom("google_failed")).toBe("google_failed");
    for (const value of ["<b>", undefined, ["google_failed"]]) expect(googleErrorFrom(value)).toBeNull();
  });
});
