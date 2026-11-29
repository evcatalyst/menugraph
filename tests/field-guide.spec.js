const { test, expect } = require("@playwright/test");

test.describe("field guide experiences", () => {
  test("walks the six screens on the local snapshot", async ({ page }) => {
    test.setTimeout(180000);
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith("http://127.0.0.1:4173") || url.startsWith("http://localhost:4173")) return route.continue();
      return route.abort();
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).toHaveText("MenuGraph");
    await page.getByRole("link", { name: "Field guide" }).click();
    await expect(page).toHaveURL(/\/field-guide\/?/);
    await expect(page.locator("#lead")).not.toContainText("Loading the archive snapshot", { timeout: 120000 });
    await expect(page.locator("#screen-title")).toHaveText("Place and time");
    await expect(page.locator("button.row").first()).toBeVisible();
    await page.locator("button.row").first().click();
    await expect(page.locator("article.card dt").filter({ hasText: "Source" })).toBeVisible();
    await expect(page.locator("article.card")).toContainText(/Open in (NYPL|CIA) Digital Collections/);
    const explorerText = await page.locator("body").innerText();
    expect(explorerText.toLowerCase()).not.toContain("donor");
    expect(explorerText).not.toContain("crowdsourcing");
    expect(await page.locator("img").count()).toBe(0);
    await page.screenshot({ path: "COLLAB/qa/field-guide-explorer-1280.png", fullPage: true });

    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.locator("#ask-gate")).toBeVisible();
    await expect(page.getByRole("button", { name: /oysters and champagne/i })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("estimated 1980s");
    const secret = Buffer.from("bWFjZGFkZHk=", "base64").toString("utf8");
    await page.locator("#ask-gate input").fill(secret);
    await page.locator("#ask-gate button").click();
    await page.getByRole("button", { name: /oysters and champagne in New York before 1920/ }).click();
    await expect(page.locator("#lead")).toContainText(/menu/i);
    await expect(page.locator(".chart")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Adaptive Data Browser");
    await expect(page.locator("body")).toContainText("Open in");
    await page.screenshot({ path: "COLLAB/qa/field-guide-ask-1280.png", fullPage: true });

    await page.getByRole("button", { name: "Prices", exact: true }).click();
    await expect(page.locator("#screen-title")).toHaveText("What it cost");
    await expect(page.locator("#lead")).toContainText("indexed to today");
    await expect(page.locator("body")).toContainText("Boston");
    await expect(page.locator("body")).toContainText("New York");
    await expect(page.locator("body")).toContainText("not safely indexed");
    await expect(page.locator("body")).not.toContainText("Trocadero");
    await page.getByRole("button", { name: "As printed" }).click();
    await expect(page.locator("#lead")).toContainText("as printed");
    await page.getByRole("button", { name: "Show low confidence" }).click();
    await expect(page.locator("body")).toContainText("Trocadero");
    await page.screenshot({ path: "COLLAB/qa/field-guide-prices-1280.png", fullPage: true });

    await page.getByRole("button", { name: "Trail", exact: true }).click();
    await page.locator("#trail-search").fill("Boston");
    await page.getByRole("button", { name: "Search" }).click();
    const before = await page.locator(".trail-card").innerText();
    await page.getByRole("button", { name: "Save this card" }).click();
    await expect(page.locator("#saved")).toContainText(before.split("\n")[0]);
    await page.getByRole("button", { name: "Next card" }).click();
    await expect(page.locator(".trail-card")).not.toHaveText(before);
    const box = await page.locator(".trail-card").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 140, box.y + 40);
    await page.mouse.up();
    await expect(page.locator("#lead")).not.toHaveText("");
    await page.screenshot({ path: "COLLAB/qa/field-guide-trail-1280.png", fullPage: true });

    await page.getByRole("button", { name: "Story", exact: true }).click();
    await expect(page.locator("#lead")).toContainText(/proof chase|candidate/);
    await expect(page.locator("#claim-gate")).toContainText("No formulation claim without manual verification");
    await page.getByRole("button", { name: /^sugar/i }).click();
    await expect(page.getByRole("heading", { name: "1950s-1960s package lead" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "1993 label candidate" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "1912 origin gap" })).toHaveCount(0);
    await expect(page.locator("body")).toContainText("partial label candidate, not a verified formulation claim");
    await expect(page.locator("body")).toContainText("not evidence of absence");
    expect(await page.locator("img").count()).toBe(0);
    const storyText = await page.locator("body").innerText();
    expect(storyText).not.toMatch(/Jason|Gregg|crowdsourcing/);
    await page.screenshot({ path: "COLLAB/qa/field-guide-story-1280.png", fullPage: true });

    await page.getByRole("button", { name: "Proof", exact: true }).click();
    await page.getByRole("button", { name: "1912 Publishable gap" }).click();
    await expect(page.locator("#lead")).toContainText("publishable gap");
    await page.getByRole("button", { name: "1960 Review ready" }).click();
    await expect(page.locator("#lead")).toContainText("cannot support a recipe claim");
    await expect(page.locator("body")).toContainText("does not count as the ingredient panel");
    await expect(page.locator("body")).toContainText("This page does not export them");
    expect(await page.locator("img").count()).toBe(0);
    await page.screenshot({ path: "COLLAB/qa/field-guide-proof-1280.png", fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(fits).toBe(true);
    await page.screenshot({ path: "COLLAB/qa/field-guide-proof-390.png", fullPage: true });
    expect(pageErrors).toEqual([]);
  });
});
