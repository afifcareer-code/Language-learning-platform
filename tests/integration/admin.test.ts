import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  accountForSession,
  createAccount,
  createGuest,
  createSession,
  endAccountSessions,
  ensureAdminAccount,
  resetAccountPassword,
  setAccountRole,
  verifyCredentials,
} from "@/server/auth/accounts";
import { prepareDatabase } from "@/server/db/bootstrap";
import { createDatabase, type Database } from "@/server/db/client";
import { getAccountDetail, getAdminOverview, getContentReport, listAccounts } from "@/server/services/admin";
import { createTestDatabase, TEST_DIALECTS, type TestDatabase } from "./databases";

const DAY = 86_400_000;
const now = new Date("2026-12-26T00:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * DAY);

describe.each(TEST_DIALECTS)("admin area on $dialect", (dialect) => {
  let testDb: TestDatabase;
  let db: Database;
  let adminId: string;
  let ani: { accountId: string; learnerId: string };
  let guest: { accountId: string; learnerId: string };
  let items: { id: string; key: string }[];

  async function answer(learnerId: string, itemId: string, correct: boolean, createdAt: Date) {
    await db.insert(db.t.learningAttempts).values({
      id: crypto.randomUUID(),
      learnerId,
      contentItemId: itemId,
      skill: "ja.kana.reading",
      mode: "practice",
      correct,
      score: correct ? 1 : 0,
      createdAt,
    });
  }

  beforeAll(async () => {
    testDb = await createTestDatabase(dialect.dialect, dialect.serverUrl);
    db = createDatabase(testDb.config);
    await prepareDatabase(db, { migrate: true, seed: true, log: () => {} });
    await ensureAdminAccount(db, "boss@example.test", "admin-password-1");
    adminId = (await verifyCredentials(db, "boss@example.test", "admin-password-1"))!;
    ani = await createAccount(db, {
      email: "ani@example.test",
      password: "ani-password-1",
      displayName: "Ani 100%",
    });
    guest = await createGuest(db, "Guest");
    await db
      .update(db.t.accounts)
      .set({ createdAt: ago(30) })
      .where(eq(db.t.accounts.id, adminId));
    await db
      .update(db.t.accounts)
      .set({ createdAt: ago(1) })
      .where(eq(db.t.accounts.id, ani.accountId));
    await db.insert(db.t.learnerLanguages).values({
      learnerId: ani.learnerId,
      languageCode: "ja",
      currentLevelId: "ja.level.n5",
    });
    items = await db
      .select({ id: db.t.contentItems.id, key: db.t.contentItems.key })
      .from(db.t.contentItems)
      .where(eq(db.t.contentItems.type, "ja.kana"))
      .orderBy(db.t.contentItems.sortOrder)
      .limit(3);
    // First item: 1 of 5 correct. Second: 4 of 5. Third: always wrong, but answered only twice.
    for (let i = 0; i < 5; i++) await answer(ani.learnerId, items[0]!.id, i === 0, ago(2));
    for (let i = 0; i < 5; i++) await answer(guest.learnerId, items[1]!.id, i > 0, ago(3));
    for (let i = 0; i < 2; i++) await answer(ani.learnerId, items[2]!.id, false, ago(10));
  }, 240_000);
  afterAll(async () => {
    await db?.close();
    await testDb?.drop();
  });

  it("counts accounts, guests and the last two weeks", async () => {
    expect(await getAdminOverview(db, now)).toEqual({
      accounts: 2,
      admins: 1,
      guests: 1,
      newAccounts: 1,
      current: { learners: 2, answers: 10, accuracy: 0.5 },
      previous: { learners: 1, answers: 2, accuracy: 0 },
    });
  });

  it("lists, filters and searches accounts, and never shows a guest's placeholder address", async () => {
    const all = await listAccounts(db, "id");
    expect(all.accounts.map((a) => a.email)).toEqual(["ani@example.test", "boss@example.test"]);
    expect(all.accounts[0]).toMatchObject({ name: "Ani 100%", answers: 7, level: "N5" });
    expect(all.accounts[0]!.lastActiveAt).toEqual(ago(2));
    expect(all.accounts[1]).toMatchObject({ role: "admin", answers: 0, level: null, lastActiveAt: null });

    expect((await listAccounts(db, "id", { search: "ANI@" })).total).toBe(1);
    expect((await listAccounts(db, "id", { search: "boss" })).accounts[0]!.id).toBe(adminId);
    expect((await listAccounts(db, "id", { search: "nobody' or 1=1 --" })).total).toBe(0);
    expect((await listAccounts(db, "id", { page: 99 })).page).toBe(1);
    const guests = await listAccounts(db, "id", { filter: "guest" });
    expect(guests.accounts).toMatchObject([{ id: guest.accountId, email: null, answers: 5 }]);
  });

  it("shows one account in detail", async () => {
    await createSession(db, ani.accountId, now);
    expect(await getAccountDetail(db, ani.accountId, "id", now)).toMatchObject({
      accuracy: 1 / 7,
      activeSessions: 1,
      mastery: [],
    });
    expect(await getAccountDetail(db, "no-such-account", "id")).toBeNull();
  });

  it("reports content per level and the most missed items", async () => {
    const report = await getContentReport(db, "id");
    expect(report.levels.find((l) => l.id === "ja.level.n5")).toMatchObject({ lessons: 34, learners: 1 });
    expect(report.levels.find((l) => l.id === "ja.level.n3")).toMatchObject({ lessons: 0, learners: 0 });
    expect(report.hardest.map((h) => [h.itemId, h.answers, h.accuracy])).toEqual([
      [items[0]!.id, 5, 0.2],
      [items[1]!.id, 5, 0.8],
    ]);
    expect(report.hardest[0]!.label).toBe(items[0]!.key.split(":")[1]);
  });

  it("changes roles, but never the admin's own or a guest's", async () => {
    const { token } = await createSession(db, ani.accountId);
    await setAccountRole(db, adminId, ani.accountId, "admin");
    expect((await accountForSession(db, token))?.role).toBe("admin");
    await setAccountRole(db, adminId, ani.accountId, "learner");
    expect((await accountForSession(db, token))?.role).toBe("learner");
    await expect(setAccountRole(db, adminId, adminId, "learner")).rejects.toMatchObject({ code: "self" });
    await expect(setAccountRole(db, adminId, guest.accountId, "admin")).rejects.toMatchObject({
      code: "guest",
    });
    await expect(setAccountRole(db, adminId, "nope", "admin")).rejects.toMatchObject({ code: "not_found" });
  });

  it("sets a new password and signs the account out, keeping its progress", async () => {
    const { token } = await createSession(db, ani.accountId);
    await expect(resetAccountPassword(db, ani.accountId, "short")).rejects.toMatchObject({
      code: "weak_password",
    });
    expect(await accountForSession(db, token)).not.toBeNull();
    await resetAccountPassword(db, ani.accountId, "a-brand-new-password");
    expect(await accountForSession(db, token)).toBeNull();
    expect(await verifyCredentials(db, "ani@example.test", "ani-password-1")).toBeNull();
    expect(await verifyCredentials(db, "ani@example.test", "a-brand-new-password")).toBe(ani.accountId);
    await expect(resetAccountPassword(db, guest.accountId, "a-brand-new-password")).rejects.toMatchObject({
      code: "guest",
    });

    const again = await createSession(db, ani.accountId);
    await endAccountSessions(db, ani.accountId);
    expect(await accountForSession(db, again.token)).toBeNull();
    expect((await listAccounts(db, "id", { search: "ani@" })).accounts[0]!.answers).toBe(7);
  });
});
