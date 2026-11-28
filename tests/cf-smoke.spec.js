const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const shotDir = path.join(__dirname, "..", "COLLAB", "qa");
fs.mkdirSync(shotDir, { recursive: true });

async function openShell(page) {
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = request.url();
    const externalImage = request.resourceType() === "image" && !url.startsWith("http://127.0.0.1");
    if (externalImage) return route.abort();
    return route.continue();
  });
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("MenuGraph");
  await expect(page.locator("#viz")).toBeVisible();
  await expect(page.locator("#record-count")).toContainText(/menu|NYPL|CIA/i);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(overflow).toBeTruthy();
}

test.describe("390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("worker shell, snapshot, and ask gate", async ({ page, request }) => {
    await openShell(page);
    await page.screenshot({ path: path.join(shotDir, "wrangler-home-390.png"), fullPage: true });

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(robots.headers()["x-robots-tag"]).toContain("noindex");
    expect(await robots.text()).toContain("Disallow: /");

    const snapshot = await request.get("/data/menus.json");
    expect(snapshot.ok()).toBeTruthy();
    expect(snapshot.headers()["x-menugraph-data"]).toBe("asset-fallback");
    const payload = await snapshot.json();
    expect(Array.isArray(payload.menus)).toBeTruthy();

    const locked = await request.post("/api/chat", { data: { question: "oysters" } });
    expect(locked.status()).toBe(401);
    expect(await locked.json()).toEqual({ error: "Ask secret required" });

    await page.goto("/chat/");
    await expect(page).toHaveURL(/askMenuGraph=1/);
    await expect(page.getByRole("region", { name: "Ask MenuGraph" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Enter" })).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, "wrangler-chat-390.png"), fullPage: true });
  });
});

test.describe("1280 px", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("worker shell has no horizontal overflow", async ({ page }) => {
    await openShell(page);
    await page.screenshot({ path: path.join(shotDir, "wrangler-home-1280.png"), fullPage: true });
  });
});
