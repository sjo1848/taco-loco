// Read-only, unauthenticated staging check. Exercise the first click after a fresh load.
import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";

const base = "https://taco-loco-staging-20260913.sjo1848.workers.dev";
const paths = ["/menu", "/cuenta", "/admin/login"];
const report = [];
const assetTypes = new Set(["script", "stylesheet", "font", "image"]);

function assetName(url) {
  const { pathname } = new URL(url);
  return /^\/(?:_next\/static|brand|products)\/[a-z0-9_./~-]+\.(?:js|css|woff2|webp|png|jpe?g|svg|avif)$/i.test(pathname) ? pathname : "other";
}

async function checkStorefront(page) {
  const hero = page.locator(".menu-hero img");
  await hero.waitFor();
  assert(await hero.evaluate(image => image.complete && image.naturalWidth > 0));
  await page.waitForFunction(() => {
    const loaded = [...document.fonts].filter(face => face.status === "loaded");
    const poppins = loaded.filter(face => face.family.includes("Poppins"))
      .map(face => face.weight === "normal" ? "400" : face.weight);
    return loaded.some(face => face.family.includes("Bebas Neue")) &&
      ["400", "600", "700"].every(weight => poppins.includes(weight));
  });
}
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch();
  try {
    for (const path of paths) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "es-AR",
      });
      const result = { engine: engine.name(), path, scripts: 0, styles: 0, failed: [], errors: 0, writes: 0 };
      report.push(result);
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        await context.route("**/*", route => {
          const req = route.request();
          if (new URL(req.url()).origin !== base) return route.abort();
          if (req.method() !== "GET" && req.method() !== "HEAD") {
            result.writes++;
            return route.abort();
          }
          return route.continue();
        });
        const pending = new Set();
        page.on("request", request => {
          if (new URL(request.url()).origin === base && assetTypes.has(request.resourceType())) {
            pending.add(request);
          }
        });
        page.on("requestfinished", request => pending.delete(request));
        page.on("pageerror", () => result.errors++);
        page.on("requestfailed", request => {
          pending.delete(request);
          if (new URL(request.url()).origin === base && assetTypes.has(request.resourceType())) {
            result.failed.push({ name: assetName(request.url()), status: "network" });
          }
        });
        page.on("response", response => {
          if (new URL(response.url()).origin !== base) return;
          const type = response.request().resourceType();
          if (type === "script") result.scripts++;
          if (type === "stylesheet") result.styles++;
          if (response.status() >= 500 || (assetTypes.has(type) && response.status() >= 400)) {
            result.failed.push({ name: assetName(response.url()), status: response.status(), ray: response.headers()["cf-ray"] });
          }
        });
        const response = await page.goto(base + path);
        assert.equal(response.status(), 200);
        assert.equal(new URL(page.url()).pathname, path);
        result.ray = response.headers()["cf-ray"];
        result.cache = response.headers()["cf-cache-status"];
        await page.getByRole("heading").first().waitFor();
        if (path === "/menu") {
          await checkStorefront(page);
          result.brandLoaded = true;
          const cards = page.locator('section[id^="category-"] .product-card');
          await cards.first().waitFor();
          result.products = await cards.count();
          result.categories = await page.locator('section[id^="category-"]').count();
          result.available = await cards.locator(".product-card__add:enabled").count();
          const titles = await cards.locator("h3").allTextContents();
          result.repeatedTitles = [...new Set(titles.filter((title, i) => titles.indexOf(title) !== i))];
          await cards.locator(".product-card__add:enabled").first().click();
          await page.locator(".selection-sheet--product").waitFor();
          result.openedProduct = true;
        }
        // Background requests can keep the page busy after all static assets have loaded.
        const deadline = Date.now() + 15000;
        while (pending.size && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
        result.pendingAssets = [...pending].map(request => assetName(request.url()));
        assert.equal(result.pendingAssets.length, 0);
        assert(result.scripts > 0 && result.styles > 0);
      } catch (error) {
        result.pass = false;
        result.failure = error.name;
        if (path === "/menu" && !result.brandLoaded) result.brandLoaded = false;
        process.exitCode = 1;
      } finally {
        await context.close();
        result.pass = !result.failure && !result.errors && !result.failed.length && !result.writes;
        if (!result.pass) process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
}
console.log(JSON.stringify(report, null, 2));
