import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, lt, notInArray } from "drizzle-orm";
import type { Database } from "../db/client";
import { LOCAL_LEARNER_ID, type Learner } from "../repositories/learners";
import { readEnv } from "../env";
import { hashPassword, verifyPassword } from "./password";

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 200;
export const SESSION_DAYS = 30;

export type SignUpError = "invalid_email" | "weak_password" | "invalid_name" | "email_taken";

export class AccountError extends Error {
  constructor(readonly code: SignUpError) {
    super(code);
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Guests get a placeholder address on a reserved domain that can never receive mail or sign up. */
const GUEST_EMAIL_DOMAIN = "@guest.invalid";
/** Not a password hash, so no password ever matches it. */
const NO_PASSWORD = "none";

/** Validate sign-up input, check that the email is free and hash the password. */
async function prepareCredentials(
  db: Database,
  input: { email: string; password: string; displayName: string },
): Promise<{ email: string; name: string; passwordHash: string }> {
  const email = normalizeEmail(input.email);
  const name = input.displayName.trim();
  if (email.length > 190 || !EMAIL.test(email) || email.endsWith(GUEST_EMAIL_DOMAIN))
    throw new AccountError("invalid_email");
  if (input.password.length < MIN_PASSWORD_LENGTH || input.password.length > MAX_PASSWORD_LENGTH)
    throw new AccountError("weak_password");
  if (name.length < 1 || name.length > 80) throw new AccountError("invalid_name");

  const { accounts } = db.t;
  const [existing] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.email, email))
    .limit(1);
  if (existing) throw new AccountError("email_taken");
  return { email, name, passwordHash: await hashPassword(input.password) };
}

/**
 * Create an account and its learner. The first account takes over the original
 * single-user learner when nobody owns it yet, so existing progress is kept.
 */
export async function createAccount(
  db: Database,
  input: { email: string; password: string; displayName: string },
): Promise<{ accountId: string; learnerId: string }> {
  return insertAccount(db, await prepareCredentials(db, input));
}

async function insertAccount(
  db: Database,
  account: { email: string; name: string; passwordHash: string; googleId?: string },
): Promise<{ accountId: string; learnerId: string }> {
  const { name, ...credentials } = account;
  const { accounts, learners } = db.t;
  const accountId = randomUUID();
  return db.transaction(async (tx) => {
    const [legacy] = await tx.select().from(learners).where(eq(learners.id, LOCAL_LEARNER_ID)).limit(1);
    const [claimed] = legacy
      ? await tx.select({ id: accounts.id }).from(accounts).where(eq(accounts.learnerId, legacy.id)).limit(1)
      : [];
    let learnerId: string;
    if (legacy && !claimed) {
      learnerId = legacy.id;
      await tx.update(learners).set({ displayName: name }).where(eq(learners.id, learnerId));
    } else {
      learnerId = randomUUID();
      await tx.insert(learners).values({ id: learnerId, displayName: name, targetLanguage: "ja" });
    }
    await tx.insert(accounts).values({ id: accountId, learnerId, ...credentials });
    return { accountId, learnerId };
  });
}

/**
 * Start learning without signing up: an account with no usable email or password, reachable only
 * through its session cookie. It always gets a new learner and never claims the original one.
 */
export async function createGuest(
  db: Database,
  displayName: string,
  now = new Date(),
): Promise<{ accountId: string; learnerId: string }> {
  const { accounts, learners } = db.t;
  const accountId = randomUUID();
  const learnerId = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(learners).values({ id: learnerId, displayName, targetLanguage: "ja" });
    await tx.insert(accounts).values({
      id: accountId,
      learnerId,
      email: `${accountId}${GUEST_EMAIL_DOMAIN}`,
      passwordHash: NO_PASSWORD,
      role: "guest",
      createdAt: now,
    });
  });
  return { accountId, learnerId };
}

/** Turn a guest into a full account. The learner stays the same, so all progress is kept. */
export async function upgradeGuest(
  db: Database,
  accountId: string,
  input: { email: string; password: string; displayName: string },
): Promise<void> {
  await fillGuest(db, accountId, await prepareCredentials(db, input));
}

async function fillGuest(
  db: Database,
  accountId: string,
  account: { email: string; name: string; passwordHash: string; googleId?: string },
): Promise<void> {
  const { name, ...credentials } = account;
  const { accounts, learners } = db.t;
  await db.transaction(async (tx) => {
    const [guest] = await tx
      .select({ learnerId: accounts.learnerId })
      .from(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.role, "guest")))
      .limit(1);
    if (!guest) throw new Error("Not a guest account");
    await tx
      .update(accounts)
      .set({ ...credentials, role: "learner" })
      .where(eq(accounts.id, accountId));
    await tx.update(learners).set({ displayName: name }).where(eq(learners.id, guest.learnerId));
  });
}

/**
 * The account for someone Google has identified: the one linked to them, else the one with their
 * email, else a new one (a guest's own account when there is a guest). `keepGuest` answers
 * "existing" instead of leaving a guest's progress behind for an account that already exists.
 */
export async function signInWithGoogle(
  db: Database,
  identity: { googleId: string; email: string; name: string },
  { guestId = null, keepGuest = false }: { guestId?: string | null; keepGuest?: boolean } = {},
): Promise<{ accountId: string } | "existing"> {
  const { accounts, accountSessions } = db.t;
  const email = normalizeEmail(identity.email);
  const columns = { id: accounts.id, googleId: accounts.googleId };
  const [linked] = await db
    .select(columns)
    .from(accounts)
    .where(eq(accounts.googleId, identity.googleId))
    .limit(1);
  const [existing] = linked
    ? [linked]
    : await db.select(columns).from(accounts).where(eq(accounts.email, email)).limit(1);

  if (existing) {
    if (guestId && keepGuest) return "existing";
    if (existing.googleId !== identity.googleId) {
      // Signing up never proved that the email belongs to whoever chose the password; Google has.
      // So the old password and sessions end here, or a stranger who registered this address
      // first could still get in.
      await db.transaction(async (tx) => {
        await tx
          .update(accounts)
          .set({ googleId: identity.googleId, passwordHash: NO_PASSWORD })
          .where(eq(accounts.id, existing.id));
        await tx.delete(accountSessions).where(eq(accountSessions.accountId, existing.id));
      });
    }
    return { accountId: existing.id };
  }

  const account = {
    email,
    name: (identity.name.trim() || email.split("@")[0]!).slice(0, 80),
    passwordHash: NO_PASSWORD,
    googleId: identity.googleId,
  };
  if (guestId) {
    await fillGuest(db, guestId, account);
    return { accountId: guestId };
  }
  const { accountId } = await insertAccount(db, account);
  return { accountId };
}

/** Delete a guest and everything it did. Does nothing for a real account. */
export async function deleteGuest(db: Database, accountId: string): Promise<void> {
  const t = db.t;
  await db.transaction(async (tx) => {
    const [guest] = await tx
      .select({ learnerId: t.accounts.learnerId })
      .from(t.accounts)
      .where(and(eq(t.accounts.id, accountId), eq(t.accounts.role, "guest")))
      .limit(1);
    if (!guest) return;
    const id = guest.learnerId;
    // Children first. Writing samples, assessment results and sessions cascade.
    await tx.delete(t.confusionPairs).where(eq(t.confusionPairs.learnerId, id));
    await tx.delete(t.reviewSchedule).where(eq(t.reviewSchedule.learnerId, id));
    await tx.delete(t.mastery).where(eq(t.mastery.learnerId, id));
    await tx.delete(t.assessmentAttempts).where(eq(t.assessmentAttempts.learnerId, id));
    await tx.delete(t.learningAttempts).where(eq(t.learningAttempts.learnerId, id));
    await tx.delete(t.learningSessions).where(eq(t.learningSessions.learnerId, id));
    await tx.delete(t.learnerLanguages).where(eq(t.learnerLanguages.learnerId, id));
    await tx.delete(t.accounts).where(eq(t.accounts.id, accountId));
    await tx.delete(t.learners).where(eq(t.learners.id, id));
  });
}

/** Delete guests whose session has expired: nobody can reach them any more. A few at a time. */
export async function deleteExpiredGuests(db: Database, now = new Date(), limit = 5): Promise<number> {
  const { accounts, accountSessions } = db.t;
  const active = db
    .select({ id: accountSessions.accountId })
    .from(accountSessions)
    .where(gt(accountSessions.expiresAt, now));
  const expired = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(
        eq(accounts.role, "guest"),
        lt(accounts.createdAt, new Date(now.getTime() - SESSION_DAYS * 86_400_000)),
        notInArray(accounts.id, active),
      ),
    )
    .limit(limit);
  for (const { id } of expired) await deleteGuest(db, id);
  return expired.length;
}

// A fixed hash to compare against when the email is unknown, so timing does not reveal accounts.
let dummyHash: Promise<string> | undefined;

/** The account id for valid credentials, otherwise null. */
export async function verifyCredentials(
  db: Database,
  email: string,
  password: string,
): Promise<string | null> {
  const { accounts } = db.t;
  const [account] = await db
    .select({ id: accounts.id, hash: accounts.passwordHash })
    .from(accounts)
    .where(eq(accounts.email, normalizeEmail(email)))
    .limit(1);
  if (!account) {
    dummyHash ??= hashPassword("not-a-real-password");
    await verifyPassword(password, await dummyHash);
    return null;
  }
  return (await verifyPassword(password, account.hash)) ? account.id : null;
}

/**
 * What is stored for a session token: an HMAC keyed by APP_SECRET when it is set (so a leaked
 * database alone cannot be matched to cookies), otherwise a plain SHA-256.
 */
function tokenHash(token: string): string {
  const secret = readEnv().APP_SECRET;
  return secret
    ? createHmac("sha256", secret).update(token).digest("hex")
    : createHash("sha256").update(token).digest("hex");
}

export type AccountRole = "learner" | "admin" | "guest";

/** The signed-in account behind a session token, with its role. */
export async function accountForSession(
  db: Database,
  token: string,
  now = new Date(),
): Promise<{ accountId: string; learnerId: string; role: AccountRole } | null> {
  const { accountSessions, accounts } = db.t;
  const [row] = await db
    .select({ accountId: accounts.id, learnerId: accounts.learnerId, role: accounts.role })
    .from(accountSessions)
    .innerJoin(accounts, eq(accounts.id, accountSessions.accountId))
    .where(and(eq(accountSessions.tokenHash, tokenHash(token)), gt(accountSessions.expiresAt, now)))
    .limit(1);
  return row ? { ...row, role: row.role === "admin" || row.role === "guest" ? row.role : "learner" } : null;
}

/**
 * Make sure the admin from ADMIN_EMAIL / ADMIN_PASSWORD exists. A new account is created with
 * that password; an existing account is promoted and keeps its own password. The password is
 * never logged.
 */
export async function ensureAdminAccount(
  db: Database,
  email: string,
  password: string,
): Promise<"created" | "promoted" | "unchanged"> {
  const { accounts } = db.t;
  const normalized = normalizeEmail(email);
  const [existing] = await db
    .select({ id: accounts.id, role: accounts.role })
    .from(accounts)
    .where(eq(accounts.email, normalized))
    .limit(1);
  if (existing) {
    if (existing.role === "admin") return "unchanged";
    await db.update(accounts).set({ role: "admin" }).where(eq(accounts.id, existing.id));
    return "promoted";
  }
  const { accountId } = await createAccount(db, { email: normalized, password, displayName: "Admin" });
  await db.update(accounts).set({ role: "admin" }).where(eq(accounts.id, accountId));
  return "created";
}

export type AccountChangeError = "not_found" | "guest" | "self" | "weak_password";

/** An admin's change to an account was refused; `code` says why. */
export class AccountChangeRefused extends Error {
  constructor(readonly code: AccountChangeError) {
    super(code);
  }
}

/** A full (non-guest) account that `adminId` wants to change. */
async function managedAccount(db: Database, accountId: string) {
  const { accounts } = db.t;
  const [account] = await db
    .select({ id: accounts.id, role: accounts.role })
    .from(accounts)
    .where(eq(accounts.id, accountId))
    .limit(1);
  if (!account) throw new AccountChangeRefused("not_found");
  if (account.role === "guest") throw new AccountChangeRefused("guest");
  return account;
}

/** Give or take the admin role. Admins cannot change their own, so there is always one left. */
export async function setAccountRole(
  db: Database,
  adminId: string,
  accountId: string,
  role: "learner" | "admin",
): Promise<void> {
  if (adminId === accountId) throw new AccountChangeRefused("self");
  await managedAccount(db, accountId);
  await db.update(db.t.accounts).set({ role }).where(eq(db.t.accounts.id, accountId));
}

/** Replace a forgotten password. Whoever is signed in to the account is signed out. */
export async function resetAccountPassword(db: Database, accountId: string, password: string): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH)
    throw new AccountChangeRefused("weak_password");
  await managedAccount(db, accountId);
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await tx.update(db.t.accounts).set({ passwordHash }).where(eq(db.t.accounts.id, accountId));
    await tx.delete(db.t.accountSessions).where(eq(db.t.accountSessions.accountId, accountId));
  });
}

/** Sign an account out on every device. Its progress is untouched. */
export async function endAccountSessions(db: Database, accountId: string): Promise<void> {
  await managedAccount(db, accountId);
  await db.delete(db.t.accountSessions).where(eq(db.t.accountSessions.accountId, accountId));
}

export async function createSession(db: Database, accountId: string, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await db
    .insert(db.t.accountSessions)
    .values({ tokenHash: tokenHash(token), accountId, expiresAt, createdAt: now });
  return { token, expiresAt };
}

export async function deleteSession(db: Database, token: string): Promise<void> {
  await db.delete(db.t.accountSessions).where(eq(db.t.accountSessions.tokenHash, tokenHash(token)));
}

/** The learner of a valid, unexpired session token. */
export async function learnerForSession(
  db: Database,
  token: string,
  now = new Date(),
): Promise<Learner | null> {
  const { accountSessions, accounts, learners } = db.t;
  const [row] = await db
    .select({ learner: learners })
    .from(accountSessions)
    .innerJoin(accounts, eq(accounts.id, accountSessions.accountId))
    .innerJoin(learners, eq(learners.id, accounts.learnerId))
    .where(and(eq(accountSessions.tokenHash, tokenHash(token)), gt(accountSessions.expiresAt, now)))
    .limit(1);
  return row?.learner ?? null;
}

export async function accountEmailForLearner(db: Database, learnerId: string): Promise<string | null> {
  const [row] = await db
    .select({ email: db.t.accounts.email })
    .from(db.t.accounts)
    .where(eq(db.t.accounts.learnerId, learnerId))
    .limit(1);
  return row?.email ?? null;
}

/** A small per-process limiter for sign-in attempts: `limit` per `windowMs` per key. */
const attempts = new Map<string, number[]>();
export function tooManyAttempts(key: string, now = Date.now(), limit = 10, windowMs = 15 * 60_000): boolean {
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  attempts.set(key, recent);
  return recent.length > limit;
}
