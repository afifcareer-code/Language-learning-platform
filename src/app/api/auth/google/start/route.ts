import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  GOOGLE_COOKIE_PATH,
  GOOGLE_FLOW_COOKIE,
  GOOGLE_FLOW_SECONDS,
  googleAuthorizeUrl,
  googleClient,
  googleRedirectUri,
  newGoogleFlow,
} from "@/server/auth/google";

export const dynamic = "force-dynamic";

/** Send the visitor to Google. `?from=signup` keeps a guest's progress from being replaced silently. */
export async function GET(request: Request) {
  const client = googleClient();
  if (!client) notFound();
  const redirectUri = googleRedirectUri(request.headers);
  const flow = newGoogleFlow(new URL(request.url).searchParams.get("from") === "signup");
  (await cookies()).set(GOOGLE_FLOW_COOKIE, JSON.stringify(flow), {
    httpOnly: true,
    sameSite: "lax",
    secure: redirectUri.startsWith("https://"),
    path: GOOGLE_COOKIE_PATH,
    maxAge: GOOGLE_FLOW_SECONDS,
  });
  redirect(googleAuthorizeUrl(client.id, redirectUri, flow));
}
