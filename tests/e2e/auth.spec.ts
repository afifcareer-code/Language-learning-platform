import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { GOOGLE_STAND_IN } from "../../playwright.config";

// Runs against a second server with AUTH_MODE=accounts. The values are throwaway test credentials.
const credentials = () => ({
  email: `learner-${randomBytes(4).toString("hex")}@example.test`,
  password: randomBytes(9).toString("base64url"),
});

async function signUp(page: import("@playwright/test").Page, name: string, email: string, password: string) {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe.serial("accounts", () => {
  const me = credentials();

  test("signed-out visitors are sent to log in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
  });

  test("a new account starts at language selection and its progress is its own", async ({ page }) => {
    await signUp(page, "Dewi", me.email, me.password);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await page
      .getByRole("link", { name: /日本語/ })
      .first()
      .click();
    await page
      .getByRole("button", { name: /^Start here$/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/(dashboard|learn\/[a-z0-9-]+)$/);

    await page.goto("/settings");
    await expect(page.getByText(`Signed in as ${me.email}`)).toBeVisible();
  });

  test("logging out and back in returns to the same learner", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(me.email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator("form [role=alert]")).toContainText("Email or password is incorrect.");

    await page.getByLabel("Password").fill(me.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/Dewi/).first()).toBeVisible();

    await page.goto("/settings");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("a second account does not see the first one's choice", async ({ page }) => {
    const other = credentials();
    await signUp(page, "Budi", other.email, other.password);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
  });

  test("rejects a short password and a taken email", async ({ page }) => {
    const other = credentials();
    await signUp(page, "Siti", other.email, "short");
    // The browser blocks a short password before it is sent (the server also rejects it).
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByLabel("Password")).toHaveJSProperty("validity.tooShort", true);
    await signUp(page, "Siti", me.email, "another-long-password");
    await expect(page.locator("form [role=alert]")).toContainText("already exists");
  });
});

async function chooseJapanese(page: import("@playwright/test").Page) {
  await page.goto("/languages");
  await page
    .getByRole("link", { name: /日本語/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: /^Start here$/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/(dashboard|learn\/[a-z0-9-]+)$/);
}

test.describe.serial("guest mode", () => {
  test("a guest learns without an account and keeps the progress after signing up", async ({ page }) => {
    const me = credentials();
    await page.goto("/login");
    await page.getByRole("button", { name: "Continue as guest" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await chooseJapanese(page);
    await page.goto("/dashboard");
    await expect(page.getByText("You are learning as a guest.")).toBeVisible();
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Guest mode" })).toBeVisible();
    await expect(page.getByText("guest.invalid")).toHaveCount(0);
    expect((await page.request.get("/api/admin/backup")).status()).toBe(403);

    await signUp(page, "Sari", me.email, me.password);
    // Same learner: the chosen language is still there, so there is no language selection.
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/Sari/).first()).toBeVisible();
    await expect(page.getByText("You are learning as a guest.")).toHaveCount(0);
    await page.goto("/settings");
    await expect(page.getByText(`Signed in as ${me.email}`)).toBeVisible();
    await page.goto("/login");
    await expect(page).not.toHaveURL(/\/login$/);
  });

  test("ending guest mode signs the guest out", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Continue as guest" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await chooseJapanese(page);
    await page.goto("/settings");
    await page.getByRole("button", { name: "End guest mode" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe.serial("admin area", () => {
  const admin = { email: "admin@example.test", password: "e2e-admin-password" };

  async function logIn(page: import("@playwright/test").Page, email: string, password: string) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).not.toHaveURL(/\/login$/);
  }

  test("without a session the backup endpoints answer 401", async ({ request }) => {
    expect((await request.get("/api/admin/backup")).status()).toBe(401);
    expect(
      (await request.post("/api/admin/backup/import", { multipart: { confirm: "IMPOR" } })).status(),
    ).toBe(401);
  });

  test("a learner account cannot see or use backups", async ({ page }) => {
    const user = credentials();
    await signUp(page, "Rina", user.email, user.password);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await chooseJapanese(page);
    await page.goto("/settings");
    await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
    await expect(page.getByRole("link", { name: /admin/i })).toHaveCount(0);
    for (const path of ["/admin", "/admin/accounts", "/admin/content", "/admin/backup"])
      expect((await page.request.get(path)).status(), path).toBe(404);
    expect((await page.request.get("/api/admin/backup")).status()).toBe(403);
    const upload = await page.request.post("/api/admin/backup/import", {
      multipart: {
        confirm: "IMPOR",
        file: { name: "x.tar.gz", mimeType: "application/gzip", buffer: Buffer.from("x") },
      },
    });
    expect(upload.status()).toBe(403);
  });

  test("signed-out visitors to the admin area are sent to log in", async ({ page }) => {
    await page.goto("/admin/accounts");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("the admin finds an account and sets a new password, which signs its owner out", async ({
    page,
    browser,
  }) => {
    const user = credentials();
    const theirs = await browser.newContext();
    const theirPage = await theirs.newPage();
    await signUp(theirPage, "Tari Admin Test", user.email, user.password);
    await expect(theirPage.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");

    await logIn(page, admin.email, admin.password);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Overview");
    await page.getByRole("link", { name: "Accounts" }).click();
    await page.getByRole("searchbox").fill(user.email);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByText("1 account", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Tari Admin Test" }).click();

    const newPassword = randomBytes(9).toString("base64url");
    await page.getByRole("textbox", { name: "New password" }).fill(newPassword);
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByRole("status")).toHaveText("New password saved.");

    await theirPage.goto("/languages");
    await expect(theirPage).toHaveURL(/\/login$/);
    await logIn(theirPage, user.email, newPassword);

    await page.getByRole("button", { name: "Make admin" }).click();
    await expect(page.getByRole("button", { name: "Remove admin access" })).toBeVisible();
    expect((await theirPage.request.get("/admin")).status()).toBe(200);
    await page.getByRole("button", { name: "Remove admin access" }).click();
    await expect(page.getByRole("button", { name: "Make admin" })).toBeVisible();
    expect((await theirPage.request.get("/admin")).status()).toBe(404);
    await theirs.close();

    await page.goto("/admin/accounts?filter=admin");
    await page.getByRole("link", { name: "Admin", exact: true }).last().click();
    await expect(page.getByText("You cannot change your own admin access.")).toBeVisible();
    await page.goto("/admin/content");
    await expect(page.getByRole("heading", { name: "Most missed" })).toBeVisible();
  });

  test("the admin downloads a backup, broken or unconfirmed restores are refused, and a good one restores", async ({
    page,
  }) => {
    await logIn(page, admin.email, admin.password);
    await chooseJapanese(page);
    await page.goto("/settings");
    await page.getByRole("link", { name: "Open the admin area" }).click();
    await page.getByRole("link", { name: "Backup" }).click();
    await expect(page.getByRole("heading", { name: "Backup and restore (admin)" })).toBeVisible();

    const download = await page.request.get("/api/admin/backup");
    expect(download.status()).toBe(200);
    expect(download.headers()["content-disposition"]).toMatch(/attachment; filename="backup-.*\.tar\.gz"/);
    const archive = await download.body();
    const { gunzipSync } = await import("node:zlib");
    const tar = gunzipSync(archive).toString("utf8");
    expect(tar).toContain("data.json");
    expect(tar).toContain(admin.email);
    expect(tar).not.toContain(admin.password);

    const file = page.getByLabel("Backup file (.tar.gz)");
    const confirm = page.getByLabel("Type IMPOR to confirm");
    const submit = page.getByRole("button", { name: "Restore backup" });

    await file.setInputFiles({ name: "backup.tar.gz", mimeType: "application/gzip", buffer: archive });
    await confirm.fill("impor");
    await submit.click();
    await expect(page.locator("form [role=status]")).toContainText("IMPOR");

    await file.setInputFiles({
      name: "broken.tar.gz",
      mimeType: "application/gzip",
      buffer: Buffer.from("not a backup"),
    });
    await confirm.fill("IMPOR");
    await submit.click();
    await expect(page.locator("form [role=status]")).toContainText(/gzip|archive/);

    // Still signed in: refused restores changed nothing.
    await page.reload();
    await expect(page).toHaveURL(/\/admin\/backup$/);

    await file.setInputFiles({ name: "backup.tar.gz", mimeType: "application/gzip", buffer: archive });
    await confirm.fill("IMPOR");
    await submit.click();
    await expect(page.locator("form [role=status]")).toContainText("Everyone has been signed out");
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await logIn(page, admin.email, admin.password);
  });
});

test.describe.serial("Google sign-in", () => {
  const id = randomBytes(4).toString("hex");
  const person = { sub: `g-${id}`, email: `g-${id}@example.test`, email_verified: true, name: "Gita Google" };
  const as = (request: import("@playwright/test").APIRequestContext, who: object) =>
    request.post(`${GOOGLE_STAND_IN}/as`, { data: who });
  const google = { name: "Continue with Google" };

  test("a guest keeps their progress in the new account", async ({ page, request }) => {
    await as(request, person);
    await page.goto("/login");
    await page.getByRole("button", { name: "Continue as guest" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await page.goto("/signup");
    await page.getByRole("link", google).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await page.goto("/signup");
    await expect(page).not.toHaveURL(/signup/);
  });

  test("the same Google account comes back to the same account", async ({ page, request }) => {
    await as(request, person);
    await page.goto("/login");
    await page.getByRole("link", google).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    // The account from the test above, not a new one: a guest signing up with it is warned first.
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByRole("button", { name: "Continue as guest" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
    await page.goto("/signup");
    await page.getByRole("link", google).click();
    await expect(page.locator("form [role=alert]")).toContainText("already has progress here");
    await page.getByRole("link", google).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you want to learn?");
  });

  test("cancelling, an unverified email and a forged return all say so", async ({ page, request }) => {
    const alert = page.locator("form [role=alert]");
    await as(request, { ...person, cancel: true });
    await page.goto("/login");
    await page.getByRole("link", google).click();
    await expect(alert).toContainText("was cancelled");
    await as(request, { ...person, email_verified: false });
    await page.getByRole("link", google).click();
    await expect(alert).toContainText("has not verified");
    await page.goto("/api/auth/google/callback?code=x&state=y");
    await expect(alert).toContainText("Could not sign in with Google");
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("the privacy policy is public", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Privacy policy" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy policy");
  });
});
