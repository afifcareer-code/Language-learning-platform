import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  GOOGLE_COOKIE_PATH,
  GOOGLE_FLOW_COOKIE,
  GoogleSignInError,
  googleClient,
  googleIdentity,
  googleRedirectUri,
  parseGoogleFlow,
} from "@/server/auth/google";
import { deleteGuest, signInWithGoogle, tooManyAttempts } from "@/server/auth/accounts";
import { clientKey, endSession, sessionAccount, startSession } from "@/server/auth/session";
import { getContextOrNull } from "@/server/context";

export const dynamic = "force-dynamic";

async function finish(request: Request, client: { id: string; secret: string }): Promise<void> {
  const jar = await cookies();
  const flow = parseGoogleFlow(jar.get(GOOGLE_FLOW_COOKIE)?.value);
  jar.set(GOOGLE_FLOW_COOKIE, "", { path: GOOGLE_COOKIE_PATH, maxAge: 0 });
  if (tooManyAttempts(`google:${await clientKey()}`)) throw new GoogleSignInError("too_many");

  const query = new URL(request.url).searchParams;
  const code = query.get("code");
  if (!flow || query.get("state") !== flow.state) throw new GoogleSignInError("google_failed");
  if (query.get("error") === "access_denied") throw new GoogleSignInError("google_cancelled");
  if (!code) throw new GoogleSignInError("google_failed");
  const identity = await googleIdentity(client, googleRedirectUri(request.headers), code, flow);

  const { db } = await getContextOrNull();
  const current = await sessionAccount(db);
  const guestId = current?.role === "guest" ? current.accountId : null;
  const result = await signInWithGoogle(db, identity, { guestId, keepGuest: flow.signup });
  if (result === "existing") throw new GoogleSignInError("google_existing");
  await endSession(db);
  // As with a password: logging in to an account that already existed leaves the guest behind.
  if (guestId && guestId !== result.accountId) await deleteGuest(db, guestId);
  await startSession(db, result.accountId);
}

/** Google sends the visitor back here. */
export async function GET(request: Request) {
  const client = googleClient();
  if (!client) notFound();
  let target = "/";
  try {
    await finish(request, client);
  } catch (error) {
    if (!(error instanceof GoogleSignInError)) throw error;
    target = `/login?error=${error.code}`;
  }
  redirect(target);
}
