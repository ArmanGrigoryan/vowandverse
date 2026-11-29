import { expect, test, type Browser, type Page } from "@playwright/test";
import { cleanup, seededBookedDay } from "./db";

const stamp = String(Date.now()).slice(-6);
const COUPLE = `E2E Couple ${stamp}`;
const ALBUM = `E2E Album ${stamp}`;

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  BOOKED_SEED = await seededBookedDay();
});
test.afterAll(async () => {
  await cleanup();
});

const login = async (page: Page, who: string) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(`${who}@vowandverse.demo`);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/admin$/);
};
const newPage = async (browser: Browser) => (await browser.newContext()).newPage();
/** A calendar day n days from today in Brussels, as YYYY-MM-DD. */
const plus = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
const DAY = plus(500);
let BOOKED_SEED = ""; // a day booked in the seed, read from the database
const BLOCK = plus(700);
const fillInquiry = async (page: Page, day: string, name = COUPLE) => {
  await page.goto(`/en/contact?m=${day.slice(0, 7)}`);
  await page.getByLabel("Your names").fill(name);
  await page.getByLabel("Email").fill(`e2e.${stamp}@example.com`);
  await page.getByLabel("Wedding date").fill(day);
  await page.getByLabel("Venue or town").fill("Test Barn, Ghent");
  await page.getByLabel("Tell us about your day").fill("We would love to talk about our wedding day");
};

test("public site: languages, SEO files and 404s", async ({ page, request }) => {
  await page.goto("/nl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Jullie dag, verteld zoals hij voelde");
  await page.goto("/fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre journée, racontée comme vous l'avez vécue");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /*/admin");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/en/portfolio/elise-tom");
  expect(sitemap).not.toContain("/thanks");
  expect((await request.get("/en/portfolio/not-a-real-album")).status()).toBe(404);
  await page.goto("/en");
  expect(await page.locator('script[type="application/ld+json"]').first().innerText()).toContain("ProfessionalService");
});

test("portfolio: category filter, pagination and the keyboard-accessible viewer", async ({ page }) => {
  await page.goto("/en/portfolio");
  await expect(page.getByTestId("album-card")).toHaveCount(6);
  await page.getByTestId("pagination").getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  expect(await page.getByTestId("album-card").count()).toBeGreaterThanOrEqual(1);
  await page.getByTestId("filter-ELOPEMENT").click();
  await expect(page).toHaveURL(/category=ELOPEMENT/);
  await expect(page.getByTestId("album-card")).toHaveCount(2);
  const cats = await page.getByTestId("album-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-category")));
  expect(cats.length).toBeGreaterThanOrEqual(2);
  expect(new Set(cats)).toEqual(new Set(["ELOPEMENT"]));

  await page.goto("/en/portfolio/elise-tom");
  await expect(page.getByTestId("photo")).toHaveCount(8);
  const first = page.getByTestId("photo").first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("viewer")).toBeVisible();
  const cap1 = await page.getByTestId("viewer-caption").innerText();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("viewer-caption")).not.toHaveText(cap1);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("viewer")).toBeHidden();
  await expect(first).toBeFocused(); // focus returns to the photo that opened the viewer
});

test("the calendar marks booked and blocked days; a free day fills the form", async ({ page }) => {
  await page.goto(`/en/contact?m=${BOOKED_SEED.slice(0, 7)}`);
  await expect(page.locator(`[data-day="${BOOKED_SEED}"]`)).toHaveAttribute("data-state", "taken");
  await expect(page.locator(`[data-day="${BOOKED_SEED}"]`)).toHaveAccessibleName(/unavailable/);
  await page.goto(`/en/contact?m=${DAY.slice(0, 7)}`);
  await page.locator(`[data-day="${DAY}"]`).click();
  await expect(page).toHaveURL(new RegExp(`d=${DAY}`));
  await expect(page.getByTestId("event-date")).toHaveValue(DAY);
  await page.getByTestId("next-month").click();
  await expect(page.getByTestId("month")).toBeVisible();
});

test("a couple sends an inquiry; spam, taken dates and bad input are refused", async ({ page }) => {
  await fillInquiry(page, DAY);
  await page.getByTestId("inquiry-submit").click();
  await expect(page).toHaveURL(/\/contact\/thanks/);
  await expect(page.getByTestId("thanks-ref")).toContainText(DAY);

  await fillInquiry(page, BOOKED_SEED, `E2E Late ${stamp}`);
  await page.getByTestId("inquiry-submit").click();
  await expect(page.getByTestId("inquiry-error")).toContainText("no longer available");

  await fillInquiry(page, plus(520), `E2E Bot ${stamp}`);
  await page.evaluate(() => ((document.getElementById("website") as HTMLInputElement).value = "http://spam.example"));
  await page.getByTestId("inquiry-submit").click();
  await expect(page.getByTestId("inquiry-error")).toContainText("spam");

  await fillInquiry(page, plus(530), `E2E Short ${stamp}`);
  await page.getByLabel("Tell us about your day").fill("short");
  await page.getByTestId("inquiry-submit").click(); // the browser blocks it: the message is too short
  await expect(page).toHaveURL(/\/contact\?/);
});

test("staff: login guard, role limits, search, booking closes the date for everyone", async ({ page, browser }) => {
  await page.goto("/en/admin/inquiries");
  await expect(page).toHaveURL(/\/en\/login/);
  await login(page, "staff");
  await page.goto("/en/admin/albums");
  await expect(page).toHaveURL(/forbidden=1/);

  await page.goto(`/en/admin/inquiries?q=${encodeURIComponent(COUPLE)}`);
  const row = page.getByTestId("inquiry-row").filter({ hasText: COUPLE });
  await expect(row).toHaveCount(1);
  await row.getByRole("link", { name: "Open" }).click();
  await expect(page.getByTestId("inquiry-status")).toHaveText("New");
  await page.locator("#text").fill("Called them, nice couple");
  await page.getByTestId("add-note").click();
  await expect(page.getByTestId("notes")).toContainText("nice couple");
  await page.getByTestId("to-BOOKED").click();
  await expect(page.getByTestId("inquiry-status")).toHaveText("Booked");
  const url = page.url().split("?")[0];

  // the public calendar now shows the day as taken and a second inquiry for it is refused
  const visitor = await newPage(browser);
  await visitor.goto(`/en/contact?m=${DAY.slice(0, 7)}`);
  await expect(visitor.locator(`[data-day="${DAY}"]`)).toHaveAttribute("data-state", "taken");
  await fillInquiry(visitor, DAY, `E2E Second ${stamp}`);
  await visitor.getByTestId("inquiry-submit").click();
  await expect(visitor.getByTestId("inquiry-error")).toContainText("no longer available");

  // cancelling the booking frees the date
  await page.goto(url);
  await page.getByTestId("to-DECLINED").click();
  await expect(page.getByTestId("inquiry-status")).toHaveText("Declined");
  await visitor.goto(`/en/contact?m=${DAY.slice(0, 7)}`);
  await expect(visitor.locator(`[data-day="${DAY}"]`)).toHaveAttribute("data-state", "free");
});

test("staff block a day on the calendar; the public calendar follows", async ({ page, browser }) => {
  await login(page, "staff");
  await page.goto("/en/admin/calendar");
  await page.locator("#day").fill(BLOCK);
  await page.locator("#reason").fill(`E2E holiday ${stamp}`);
  await page.getByTestId("block").click();
  await expect(page.getByTestId("blocked-row").filter({ hasText: `E2E holiday ${stamp}` })).toBeVisible();
  const visitor = await newPage(browser);
  await visitor.goto(`/en/contact?m=${BLOCK.slice(0, 7)}`);
  await expect(visitor.locator(`[data-day="${BLOCK}"]`)).toHaveAttribute("data-state", "taken");
  await page.getByTestId("blocked-row").filter({ hasText: `E2E holiday ${stamp}` }).getByRole("button", { name: "Unblock" }).click();
  await expect(page.getByTestId("blocked-row").filter({ hasText: `E2E holiday ${stamp}` })).toHaveCount(0);
  await visitor.goto(`/en/contact?m=${BLOCK.slice(0, 7)}`);
  await expect(visitor.locator(`[data-day="${BLOCK}"]`)).toHaveAttribute("data-state", "free");
});

test("the dashboard shows the pipeline", async ({ page }) => {
  await login(page, "staff");
  expect(Number(await page.getByTestId("stat-total").innerText())).toBeGreaterThanOrEqual(9);
  await expect(page.getByTestId("upcoming")).toBeVisible();
});

test("the owner publishes an album with a photo; it appears on the site and disappears when deleted", async ({ page, request }) => {
  await login(page, "owner");
  await page.goto("/en/admin/albums");
  await page.locator("#new-titleEn").fill(ALBUM);
  await page.locator("#new-titleNl").fill("E2E Album NL");
  await page.locator("#new-titleFr").fill("E2E Album FR");
  for (const l of ["En", "Nl", "Fr"]) await page.locator(`#new-story${l}`).fill("A short story about a test day");
  await page.locator("#new-location").fill("Ghent");
  await page.locator("#new-year").fill("2026");
  await page.getByTestId("new-submit").click();
  await expect(page).toHaveURL(/\/admin\/albums\/[a-z0-9]+\?ok=1/);
  const slug = `e2e-album-${stamp}`;
  await page.locator("#capEn").fill("Test moment");
  await page.locator("#capNl").fill("Testmoment");
  await page.locator("#capFr").fill("Moment test");
  await page.getByTestId("add-photo").click();
  await expect(page.getByTestId("admin-photos").locator("li")).toHaveCount(1);
  expect((await request.get(`/en/portfolio/${slug}`)).status()).toBe(200);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(slug);

  // unpublishing hides it from the public site
  await page.getByLabel("Published", { exact: true }).uncheck();
  await page.getByTestId("edit-submit").click();
  await expect.poll(async () => (await request.get(`/en/portfolio/${slug}`)).status()).toBe(404);

  await page.getByTestId("delete-album").click();
  await expect(page).toHaveURL(/\/admin\/albums\?ok=1/);
  await expect(page.getByTestId("album-row").filter({ hasText: ALBUM })).toHaveCount(0);
});

test("the owner manages packages and the FAQ shows on the public page", async ({ page }) => {
  await login(page, "owner");
  await page.goto("/en/admin/content");
  await page.locator("#fqEn").fill(`E2E question ${stamp}?`);
  await page.locator("#fqNl").fill(`E2E vraag ${stamp}?`);
  await page.locator("#fqFr").fill(`E2E question FR ${stamp} ?`);
  for (const l of ["En", "Nl", "Fr"]) await page.locator(`#fa${l}`).fill("A helpful answer for the test");
  await page.getByTestId("add-faq").click();
  await expect(page.getByTestId("faq-row").filter({ hasText: `E2E question ${stamp}?` })).toBeVisible();
  await page.goto("/en/faq");
  await expect(page.getByTestId("faq")).toContainText(`E2E question ${stamp}?`);
  await page.goto("/en/admin/content");
  await page.getByTestId("faq-row").filter({ hasText: `E2E question ${stamp}?` }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("faq-row").filter({ hasText: `E2E question ${stamp}?` })).toHaveCount(0);
  await page.goto("/en/faq");
  await expect(page.getByTestId("faq")).not.toContainText(`E2E question ${stamp}?`);
  await page.goto("/en/packages");
  await expect(page.getByTestId("package")).toHaveCount(3);
  await expect(page.locator('[data-featured="1"]')).toHaveCount(1);
});
