import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { readEnv } from "../env";

/**
 * "Continue with Google": the OpenID Connect authorization code flow with state, nonce and PKCE.
 * Google proves who the person is; accounts.ts decides which account that is.
 */
const FLOW_MINUTES = 10;
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const GOOGLE_FLOW_COOKIE = "fl_google";
export const GOOGLE_COOKIE_PATH = "/api/auth/google";
export const GOOGLE_FLOW_SECONDS = FLOW_MINUTES * 60;

export const GOOGLE_ERRORS = [
  "google_cancelled",
  "google_failed",
  "google_unverified",
  "google_existing",
  "too_many",
] as const;
export type GoogleError = (typeof GOOGLE_ERRORS)[number];

export class GoogleSignInError extends Error {
  constructor(readonly code: GoogleError) {
    super(code);
  }
}

/** The error code from `?error=`, if it is one of ours. */
export function googleErrorFrom(value: string | string[] | undefined): GoogleError | null {
  return GOOGLE_ERRORS.find((code) => code === value) ?? null;
}

export function googleClient(): { id: string; secret: string } | null {
  const env = readEnv();
  if (env.AUTH_MODE !== "accounts" || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  return { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET };
}

/** Must match an authorised redirect URI of the Google client exactly. */
export function googleRedirectUri(headers: Headers): string {
  const configured = readEnv().APP_URL;
  if (configured) return new URL(`${GOOGLE_COOKIE_PATH}/callback`, configured).toString();
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "localhost";
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "http";
  return `${proto}://${host}${GOOGLE_COOKIE_PATH}/callback`;
}

const flowSchema = z.object({
  state: z.string().min(20),
  nonce: z.string().min(20),
  verifier: z.string().min(43),
  signup: z.boolean(),
});
export type GoogleFlow = z.infer<typeof flowSchema>;

export function newGoogleFlow(signup: boolean): GoogleFlow {
  const random = () => randomBytes(32).toString("base64url");
  return { state: random(), nonce: random(), verifier: random(), signup };
}

export function parseGoogleFlow(cookie: string | undefined): GoogleFlow | null {
  try {
    return flowSchema.parse(JSON.parse(cookie ?? ""));
  } catch {
    return null;
  }
}

export function googleAuthorizeUrl(clientId: string, redirectUri: string, flow: GoogleFlow): string {
  const url = new URL(readEnv().GOOGLE_AUTH_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

const claimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1).max(190),
  email: z.string(),
  email_verified: z.union([z.boolean(), z.string()]).optional(),
  name: z.string().optional(),
});

export type GoogleIdentity = { googleId: string; email: string; name: string };

/**
 * Trade the code for an id token and check it. The token comes straight from Google over TLS, so
 * its claims are checked without fetching Google's signing keys.
 */
export async function googleIdentity(
  client: { id: string; secret: string },
  redirectUri: string,
  code: string,
  flow: GoogleFlow,
): Promise<GoogleIdentity> {
  let body: unknown;
  try {
    const response = await fetch(readEnv().GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: client.id,
        client_secret: client.secret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: flow.verifier,
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    body = await response.json();
    if (!response.ok) {
      // Google's reason (such as invalid_client) contains no secret and is what an owner needs.
      const reason = z.object({ error: z.string() }).safeParse(body);
      console.error(`Google sign-in: ${reason.success ? reason.data.error : response.status}`);
      throw new GoogleSignInError("google_failed");
    }
  } catch (error) {
    if (error instanceof GoogleSignInError) throw error;
    console.error("Google sign-in: could not reach Google");
    throw new GoogleSignInError("google_failed");
  }
  return checkGoogleToken((body as { id_token?: unknown }).id_token, client.id, flow.nonce);
}

export function checkGoogleToken(
  token: unknown,
  clientId: string,
  nonce: string,
  now = Date.now(),
): GoogleIdentity {
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(String(token).split(".")[1] ?? "", "base64url").toString("utf8"));
  } catch {
    throw new GoogleSignInError("google_failed");
  }
  const parsed = claimsSchema.safeParse(payload);
  if (!parsed.success) throw new GoogleSignInError("google_failed");
  const claims = parsed.data;
  if (
    !ISSUERS.includes(claims.iss) ||
    claims.aud !== clientId ||
    claims.exp * 1000 <= now ||
    claims.nonce !== nonce
  )
    throw new GoogleSignInError("google_failed");
  if (claims.email_verified !== true && claims.email_verified !== "true")
    throw new GoogleSignInError("google_unverified");
  return { googleId: claims.sub, email: claims.email, name: claims.name ?? "" };
}
