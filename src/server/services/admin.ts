import { and, count, countDistinct, desc, eq, gte, inArray, max, ne, or, sql, type SQL } from "drizzle-orm";
import { MASTERY_STATES, type MasteryState } from "@/core/mastery";
import { pickTranslation, type Locale } from "@/localization/config";
import type { AccountRole } from "../auth/accounts";
import type { Database } from "../db/client";
import { getLearnerProgress } from "../repositories/progress";

/**
 * Read models for the admin area. They count and list; changes to accounts live in
 * ../auth/accounts.ts. Every query is dialect-neutral (SQLite, MySQL and PostgreSQL).
 */

const DAY_MS = 86_400_000;
export const ACTIVE_DAYS = 7;
export const ACCOUNTS_PER_PAGE = 25;
/** An item needs this many answers before its accuracy says anything. */
const MIN_ANSWERS = 5;

function correctCount(db: Database) {
  return sql<number>`sum(case when ${db.t.learningAttempts.correct} then 1 else 0 end)`.mapWith(Number);
}

async function activitySince(db: Database, since: Date, until: Date) {
  const attempts = db.t.learningAttempts;
  const [row] = await db
    .select({
      learners: countDistinct(attempts.learnerId),
      answers: count(),
      correct: correctCount(db),
    })
    .from(attempts)
    .where(
      and(
        gte(attempts.createdAt, since),
        sql`${attempts.createdAt} < ${sql.param(until, attempts.createdAt)}`,
      ),
    );
  const answers = row?.answers ?? 0;
  return { learners: row?.learners ?? 0, answers, accuracy: answers ? (row!.correct ?? 0) / answers : null };
}

export async function getAdminOverview(db: Database, now = new Date()) {
  const { accounts } = db.t;
  const since = new Date(now.getTime() - ACTIVE_DAYS * DAY_MS);
  const before = new Date(since.getTime() - ACTIVE_DAYS * DAY_MS);
  const [roles, [recent], current, previous] = await Promise.all([
    db.select({ role: accounts.role, n: count() }).from(accounts).groupBy(accounts.role),
    db
      .select({ n: count() })
      .from(accounts)
      .where(and(ne(accounts.role, "guest"), gte(accounts.createdAt, since))),
    activitySince(db, since, now),
    activitySince(db, before, since),
  ]);
  const byRole = new Map(roles.map((r) => [r.role, r.n]));
  const guests = byRole.get("guest") ?? 0;
  const total = roles.reduce((sum, r) => sum + r.n, 0);
  return {
    accounts: total - guests,
    admins: byRole.get("admin") ?? 0,
    guests,
    newAccounts: recent?.n ?? 0,
    current,
    previous,
  };
}

/** Localized titles of every level, keyed by level id. */
async function levelTitles(db: Database, locale: Locale): Promise<Map<string, string>> {
  const { levels, levelTranslations } = db.t;
  const [rows, translations] = await Promise.all([
    db.select({ id: levels.id, slug: levels.slug }).from(levels),
    db
      .select({
        levelId: levelTranslations.levelId,
        locale: levelTranslations.locale,
        title: levelTranslations.title,
      })
      .from(levelTranslations),
  ]);
  return new Map(
    rows.map((level) => [
      level.id,
      pickTranslation(
        translations.filter((t) => t.levelId === level.id),
        locale,
      )?.title ?? level.slug,
    ]),
  );
}

export interface AdminAccount {
  id: string;
  learnerId: string;
  name: string;
  /** Null for guests, whose stored address is only a placeholder. */
  email: string | null;
  role: AccountRole;
  createdAt: Date;
  level: string | null;
  answers: number;
  lastActiveAt: Date | null;
}

export const ACCOUNT_FILTERS = ["registered", "admin", "guest"] as const;
export type AccountFilter = (typeof ACCOUNT_FILTERS)[number];

export async function listAccounts(
  db: Database,
  locale: Locale,
  options: { filter?: AccountFilter; search?: string; page?: number; accountId?: string } = {},
): Promise<{ accounts: AdminAccount[]; total: number; page: number; pages: number }> {
  const { accounts, learners, learnerLanguages, learningAttempts } = db.t;
  const conditions: (SQL | undefined)[] = [];
  if (options.accountId) conditions.push(eq(accounts.id, options.accountId));
  else if (options.filter === "admin" || options.filter === "guest")
    conditions.push(eq(accounts.role, options.filter));
  else conditions.push(ne(accounts.role, "guest"));
  const search = options.search
    ?.trim()
    .toLowerCase()
    .replace(/[%_\\]/g, "");
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(sql`lower(${accounts.email}) like ${pattern}`, sql`lower(${learners.displayName}) like ${pattern}`),
    );
  }
  const where = and(...conditions);

  const [totals] = await db
    .select({ n: count() })
    .from(accounts)
    .innerJoin(learners, eq(learners.id, accounts.learnerId))
    .where(where);
  const total = totals?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / ACCOUNTS_PER_PAGE));
  const page = Math.min(Math.max(1, options.page ?? 1), pages);

  const rows = await db
    .select({
      id: accounts.id,
      learnerId: accounts.learnerId,
      email: accounts.email,
      role: accounts.role,
      createdAt: accounts.createdAt,
      name: learners.displayName,
      levelId: learnerLanguages.currentLevelId,
    })
    .from(accounts)
    .innerJoin(learners, eq(learners.id, accounts.learnerId))
    .leftJoin(
      learnerLanguages,
      and(
        eq(learnerLanguages.learnerId, learners.id),
        eq(learnerLanguages.languageCode, learners.targetLanguage),
      ),
    )
    .where(where)
    .orderBy(desc(accounts.createdAt), accounts.id)
    .limit(ACCOUNTS_PER_PAGE)
    .offset((page - 1) * ACCOUNTS_PER_PAGE);
  if (rows.length === 0) return { accounts: [], total, page, pages };

  const [activity, titles] = await Promise.all([
    db
      .select({
        learnerId: learningAttempts.learnerId,
        answers: count(),
        lastActiveAt: max(learningAttempts.createdAt),
      })
      .from(learningAttempts)
      .where(
        inArray(
          learningAttempts.learnerId,
          rows.map((r) => r.learnerId),
        ),
      )
      .groupBy(learningAttempts.learnerId),
    levelTitles(db, locale),
  ]);
  const activityOf = new Map(activity.map((a) => [a.learnerId, a]));
  return {
    accounts: rows.map(({ levelId, email, role, ...row }) => ({
      ...row,
      role: role as AccountRole,
      email: role === "guest" ? null : email,
      level: levelId ? (titles.get(levelId) ?? null) : null,
      answers: activityOf.get(row.learnerId)?.answers ?? 0,
      lastActiveAt: activityOf.get(row.learnerId)?.lastActiveAt ?? null,
    })),
    total,
    page,
    pages,
  };
}

export interface AdminAccountDetail extends AdminAccount {
  accuracy: number | null;
  /** How many item skills are in each mastery state, for states the learner has reached. */
  mastery: { state: MasteryState; items: number }[];
  /** Devices signed in right now. */
  activeSessions: number;
}

export async function getAccountDetail(
  db: Database,
  accountId: string,
  locale: Locale,
  now = new Date(),
): Promise<AdminAccountDetail | null> {
  const {
    accounts: [account],
  } = await listAccounts(db, locale, { accountId });
  if (!account) return null;
  const { learningAttempts, accountSessions } = db.t;
  const [[score], progress, [sessions]] = await Promise.all([
    db
      .select({ correct: correctCount(db) })
      .from(learningAttempts)
      .where(eq(learningAttempts.learnerId, account.learnerId)),
    getLearnerProgress(db, account.learnerId, now),
    db
      .select({ n: count() })
      .from(accountSessions)
      .where(and(eq(accountSessions.accountId, accountId), gte(accountSessions.expiresAt, now))),
  ]);
  const states = [...progress.values()].map((p) => p.state);
  return {
    ...account,
    accuracy: account.answers ? (score?.correct ?? 0) / account.answers : null,
    mastery: MASTERY_STATES.map((state) => ({
      state,
      items: states.filter((s) => s === state).length,
    })).filter((m) => m.items > 0),
    activeSessions: sessions?.n ?? 0,
  };
}

/** What a learner sees for an item: its text, pattern or character, without reading marks. */
function itemLabel(key: string, data: unknown): string {
  const fields = (data ?? {}) as Record<string, unknown>;
  const text = [fields.text, fields.pattern, fields.model].find((v) => typeof v === "string") as
    string | undefined;
  return (text ?? key.slice(key.indexOf(":") + 1)).replace(/《[^》]*》/g, "");
}

export async function getContentReport(db: Database, locale: Locale) {
  const { levels, courses, lessons, contentItems, learnerLanguages, learningAttempts, languages } = db.t;
  const answers = count();
  const correct = correctCount(db);
  const [catalog, levelRows, titles, lessonCounts, itemCounts, learnerCounts, hardest] = await Promise.all([
    db
      .select({ code: languages.code, nativeName: languages.nativeName, status: languages.status })
      .from(languages)
      .orderBy(languages.sortOrder),
    db.select().from(levels).orderBy(levels.sortOrder),
    levelTitles(db, locale),
    db
      .select({ levelId: courses.levelId, n: count() })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .groupBy(courses.levelId),
    db.select({ levelId: contentItems.levelId, n: count() }).from(contentItems).groupBy(contentItems.levelId),
    db
      .select({ levelId: learnerLanguages.currentLevelId, n: count() })
      .from(learnerLanguages)
      .groupBy(learnerLanguages.currentLevelId),
    db
      .select({
        itemId: learningAttempts.contentItemId,
        skill: learningAttempts.skill,
        answers,
        correct,
      })
      .from(learningAttempts)
      .groupBy(learningAttempts.contentItemId, learningAttempts.skill)
      .having(sql`count(*) >= ${MIN_ANSWERS} and ${correct} < count(*)`)
      .orderBy(sql`${correct} * 1.0 / count(*)`, desc(answers))
      .limit(15),
  ]);
  const items = hardest.length
    ? await db
        .select({ id: contentItems.id, key: contentItems.key, data: contentItems.data })
        .from(contentItems)
        .where(inArray(contentItems.id, [...new Set(hardest.map((h) => h.itemId))]))
    : [];
  const labels = new Map(items.map((i) => [i.id, itemLabel(i.key, i.data)]));
  const at = (rows: { levelId: string | null; n: number }[], id: string) =>
    rows.find((r) => r.levelId === id)?.n ?? 0;
  return {
    languages: catalog,
    levels: levelRows.map((level) => ({
      id: level.id,
      languageCode: level.languageCode,
      title: titles.get(level.id) ?? level.slug,
      lessons: at(lessonCounts, level.id),
      items: at(itemCounts, level.id),
      learners: at(learnerCounts, level.id),
    })),
    hardest: hardest.map((h) => ({
      itemId: h.itemId,
      skill: h.skill,
      label: labels.get(h.itemId) ?? h.itemId,
      answers: h.answers,
      accuracy: h.correct / h.answers,
    })),
  };
}
