import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  accountForSession,
  createAccount,
  createGuest,
  createSession,
  signInWithGoogle,
  verifyCredentials,
} from "@/server/auth/accounts";
import { prepareDatabase } from "@/server/db/bootstrap";
import { createDatabase, type Database } from "@/server/db/client";
import { createTestDatabase, TEST_DIALECTS, type TestDatabase } from "./databases";

const PASSWORD = "a-long-password";

describe.each(TEST_DIALECTS)("Google sign-in on $dialect", (dialect) => {
  let testDb: TestDatabase;
  let db: Database;

  const account = async (id: string) =>
    (await db.select().from(db.t.accounts).where(eq(db.t.accounts.id, id)))[0]!;
  const learnerName = async (id: string) =>
    (
      await db
        .select()
        .from(db.t.learners)
        .where(eq(db.t.learners.id, (await account(id)).learnerId))
    )[0]!.displayName;
  const signIn = async (
    ...args: Parameters<typeof signInWithGoogle> extends [unknown, ...infer R] ? R : never
  ) => {
    const result = await signInWithGoogle(db, ...args);
    if (result === "existing") throw new Error("existing");
    return result.accountId;
  };

  beforeAll(async () => {
    testDb = await createTestDatabase(dialect.dialect, dialect.serverUrl);
    db = createDatabase(testDb.config);
    await prepareDatabase(db, { migrate: true, seed: true, log: () => {} });
    await createAccount(db, { email: "first@example.test", password: PASSWORD, displayName: "First" });
  });
  afterAll(async () => {
    await db?.close();
    await testDb?.drop();
  });

  it("creates one account per person and finds it again, even after the email changed", async () => {
    const id = await signIn({ googleId: "g-new", email: "New@Example.test", name: " Nia " });
    expect(await account(id)).toMatchObject({
      email: "new@example.test",
      role: "learner",
      googleId: "g-new",
    });
    expect(await learnerName(id)).toBe("Nia");
    expect(await signIn({ googleId: "g-new", email: "renamed@example.test", name: "Nia" })).toBe(id);
    // There is no password to guess.
    for (const password of ["", "none", "google"])
      expect(await verifyCredentials(db, "new@example.test", password)).toBeNull();
  });

  it("falls back to the email when Google sends no name", async () => {
    expect(await learnerName(await signIn({ googleId: "g-x", email: "budi@example.test", name: "" }))).toBe(
      "budi",
    );
  });

  it("takes over the account with the same email and shuts out whoever set its password", async () => {
    const { accountId } = await createAccount(db, {
      email: "ani@example.test",
      password: PASSWORD,
      displayName: "Ani",
    });
    await db.update(db.t.accounts).set({ role: "admin" }).where(eq(db.t.accounts.id, accountId));
    const { token } = await createSession(db, accountId);
    const ani = { googleId: "g-ani", email: "ANI@example.test", name: "Ani" };
    expect(await signIn(ani)).toBe(accountId);
    expect(await account(accountId)).toMatchObject({ role: "admin", googleId: "g-ani" });
    expect(await verifyCredentials(db, "ani@example.test", PASSWORD)).toBeNull();
    expect(await accountForSession(db, token)).toBeNull();

    // Later sign-ins leave other devices alone.
    const later = await createSession(db, accountId);
    await signIn(ani);
    expect((await accountForSession(db, later.token))?.accountId).toBe(accountId);
  });

  it("turns a guest into the new account, with its progress", async () => {
    const guest = await createGuest(db, "Guest");
    const id = await signIn(
      { googleId: "g-guest", email: "tamu@example.test", name: "Tamu" },
      { guestId: guest.accountId, keepGuest: true },
    );
    expect(id).toBe(guest.accountId);
    expect(await account(id)).toMatchObject({
      learnerId: guest.learnerId,
      role: "learner",
      email: "tamu@example.test",
    });
  });

  it("does not leave a guest's progress behind without asking", async () => {
    const guest = await createGuest(db, "Guest");
    const person = { googleId: "g-guest", email: "tamu@example.test", name: "Tamu" };
    expect(await signInWithGoogle(db, person, { guestId: guest.accountId, keepGuest: true })).toBe(
      "existing",
    );
    expect((await account(guest.accountId)).role).toBe("guest");
    expect(await signIn(person, { guestId: guest.accountId })).not.toBe(guest.accountId);
  });
});
