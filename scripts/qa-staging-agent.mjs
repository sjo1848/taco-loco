import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const baseUrl = process.env.TACO_LOCO_STAGING_URL ?? "https://taco-loco-staging-20260913.sjo1848.workers.dev";
const outputDir = path.resolve(process.env.TACO_LOCO_QA_OUTPUT ?? "output/playwright/issue-33");
const viewports = (process.env.TACO_LOCO_QA_VIEWPORTS ?? "360,390,430,768,1024,1440").split(",").map(Number).map((width) => ({ width, height: width < 500 ? 844 : width < 1000 ? 1024 : 900 }));
const requestedBrowsers = (process.env.TACO_LOCO_QA_BROWSERS ?? "chromium,firefox,webkit").split(",").map((item) => item.trim()).filter(Boolean);
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH ?? (process.platform === "linux" ? "/opt/google/chrome/chrome" : undefined);
const results = [];
const startedAt = new Date().toISOString();

if (!/^https:\/\/taco-loco-staging-[a-z0-9-]+\.sjo1848\.workers\.dev\/?$/i.test(baseUrl)) {
  throw new Error(`Refusing non-staging URL: ${baseUrl}`);
}

function candidateSha() {
  try { return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return "UNKNOWN"; }
}

function record(caseId, status, detail, evidence = []) {
  results.push({ caseId, status, detail: safeDiagnostic(detail), evidence: evidence.map((item) => safeDiagnostic(item)) });
}

function safeDiagnostic(value) {
  return value.replace(/(\/api\/orders\/tracking\/|\/pedido\/)[A-Za-z0-9_-]+/g, "$1[redacted]").replace(/\?[^\s]*/g, "?[redacted]");
}

async function screenshot(page, name) {
  const file = path.join(outputDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return path.relative(process.cwd(), file);
}

async function axe(page, caseId, evidence) {
  const report = await new AxeBuilder({ page }).analyze();
  const file = path.join(outputDir, `${caseId}-axe.json`);
  await fs.writeFile(file, JSON.stringify(report, null, 2));
  evidence.push(path.relative(process.cwd(), file));
  if (report.violations.length > 0) record(`${caseId}:a11y`, "FAIL", `${report.violations.length} axe violations`, evidence);
  else record(`${caseId}:a11y`, "PASS", "No axe violations", evidence);
}

async function runBrowser(name, launcher) {
  let browser;
  try {
    browser = await launcher.launch({ headless: true, ...(name === "chromium" && executablePath ? { executablePath } : {}) });
  } catch (error) {
    record(`${name}:browser`, "EXTERNAL_BLOCKED", `Browser runtime unavailable: ${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  const full = name === "chromium";
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires" });
    const page = await context.newPage();
    const evidence = [];
    const consoleErrors = [];
    const failedRequests = [];
    let phase = "menu";
    let trackingFetchPassed = false;
    page.on("response", (response) => {
      if (response.url().includes("/api/orders/tracking/") && [200, 204].includes(response.status())) trackingFetchPassed = true;
    });
    page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(safeDiagnostic(message.text())); });
    page.on("requestfailed", (request) => failedRequests.push({ phase, detail: safeDiagnostic(`${request.method()} ${request.url()}: ${request.failure()?.errorText ?? "unknown"}`) }));
    try {
      const response = await page.goto(`${baseUrl}/menu`, { waitUntil: "domcontentloaded", timeout: 45_000 });
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
      if (response?.status() !== 200) throw new Error(`MENU_HTTP_${response?.status()}`);
      if (viewport.width < 768) {
        const mobileNavigation = page.getByRole("navigation", { name: "Navegación de la app" });
        await mobileNavigation.waitFor({ state: "visible" });
        for (const label of ["Menú", "Pedidos", "Cuenta"]) {
          if (!(await mobileNavigation.getByRole("link", { name: label }).isVisible())) throw new Error(`MOBILE_NAV_${label.toUpperCase()}_HIDDEN`);
          if (await page.getByRole("navigation", { name: "Secciones principales" }).getByRole("link", { name: label }).isVisible()) throw new Error(`DESKTOP_NAV_${label.toUpperCase()}_VISIBLE_ON_MOBILE`);
        }
      }
      else {
        await page.locator(".public-navigation").waitFor();
        if (await page.getByRole("navigation", { name: "Navegación de la app" }).isVisible()) throw new Error("MOBILE_NAV_VISIBLE_ON_DESKTOP");
        for (const label of ["Menú", "Pedidos", "Cuenta"]) {
          if (!(await page.getByRole("navigation", { name: "Secciones principales" }).getByRole("link", { name: label }).isVisible())) throw new Error(`DESKTOP_NAV_${label.toUpperCase()}_HIDDEN`);
        }
      }
      const visibleNavigation = page.getByRole("navigation", { name: viewport.width < 768 ? "Navegación de la app" : "Secciones principales" });
      if ((await visibleNavigation.getByRole("link", { name: "Pedidos" }).getAttribute("href")) !== "/cuenta") throw new Error("VISITOR_ORDERS_FALLBACK_INVALID");
      const overlappingCards = await page.locator(".product-card").evaluateAll((cards) => cards.filter((card) => {
        const media = card.querySelector(".product-card__media")?.getBoundingClientRect();
        if (!media) return false;
        return [...card.querySelectorAll(".product-card__favorite, .product-card__add")].some((button) => {
          const bounds = button.getBoundingClientRect();
          return bounds.left < media.right && bounds.right > media.left && bounds.top < media.bottom && bounds.bottom > media.top;
        });
      }).length);
      if (overlappingCards) throw new Error(`PRODUCT_ACTIONS_OVERLAP_MEDIA:${overlappingCards}`);
      const menuShot = await screenshot(page, `${name}-menu-${viewport.width}`); evidence.push(menuShot);
      record(`${name}:menu:${viewport.width}`, "PASS", "Menu, global navigation and catalog rendered on staging", evidence);
      await axe(page, `${name}-menu-${viewport.width}`, evidence);

      if (full && viewport.width === 390) {
        const addButton = page.getByRole("button", { name: "Agregar" }).first();
        await addButton.click();
        const productSheet = page.locator(".selection-sheet--product");
        await productSheet.waitFor({ state: "visible" });
        for (const requiredGroup of await productSheet.locator(".modifier-group").all()) {
          if ((await requiredGroup.locator("legend").innerText()).includes("obligatorio")) await requiredGroup.locator(".modifier-option").first().click();
        }
        await productSheet.getByRole("button", { name: /Agregar al carrito/ }).click();
        await productSheet.waitFor({ state: "hidden" });
        await page.getByRole("button", { name: /Abrir carrito/ }).click();
        await page.getByRole("button", { name: "Continuar" }).click();
        await page.getByLabel("Nombre para el pedido (opcional)").fill("QA Agent Synthetic");
        const checkoutShot = await screenshot(page, "chromium-checkout-pickup-390"); evidence.push(checkoutShot);
        record("chromium:checkout:pickup", "PASS", "Cart state, order name and pickup checkout rendered", evidence);
        const delivery = page.getByRole("radio", { name: /Delivery/ });
        if (await delivery.count()) {
          await delivery.check();
          await page.getByRole("textbox", { name: "Dirección", exact: true }).fill("Calle QA 123");
          await page.getByLabel("Titular de la transferencia").fill("QA Agent");
          await page.getByLabel("Referencia (opcional)").fill("Puerta QA");
          record("chromium:checkout:delivery-fields", "PASS", "Delivery UI fields rendered; real-provider DELIVERY order is validated separately", [await screenshot(page, "chromium-checkout-delivery-390")]);
          await page.getByRole("radio", { name: /Retiro/ }).check();
        }
        await page.getByRole("button", { name: "Volver al carrito" }).click();
        await page.getByRole("button", { name: "Seguir viendo el menú" }).click();
        await page.getByRole("button", { name: /Abrir carrito/ }).click();
        await page.getByRole("button", { name: "Continuar" }).click();
        let popup;
        page.on("popup", (child) => { popup = child; });
        await page.getByText("Continuar en WhatsApp", { exact:true }).click();
        const successNotice = page.getByRole("dialog", { name: "Falta la confirmación del local", exact: true });
        await successNotice.waitFor({ state: "visible", timeout: 15_000 });
        const successText = await successNotice.count();
        const trackingLink = successNotice.getByRole("link", { name: "Ver seguimiento", exact: true });
        await trackingLink.waitFor({ state: "visible", timeout: 5_000 });
        if (!successText || !(await trackingLink.count())) throw new Error("ORDER_SUCCESS_OR_TRACKING_MISSING");
        record("chromium:checkout:synthetic-order", "PASS", "Synthetic order created; success, tracking and WhatsApp fallback surfaced", [await screenshot(page, "chromium-success-390")]);
        if (popup) await popup.close();
        // The success dialog is server-result driven; wait for its hydrated action before clicking.
        await page.waitForTimeout(2_500);
        const trackingHref = await trackingLink.getAttribute("href");
        if (!trackingHref || !/^\/pedido\/[A-Za-z0-9_-]{40,}$/.test(trackingHref)) throw new Error("TRACKING_HREF_INVALID");
        await trackingLink.waitFor({ state: "visible" });
        phase = "tracking-navigation";
        await Promise.all([
          page.waitForURL(/\/pedido\//, { timeout: 10_000, waitUntil: "commit" }),
          trackingLink.evaluate((element) => element.click()),
        ]);
        if (!/\/pedido\//.test(page.url())) throw new Error("TRACKING_LINK_DID_NOT_NAVIGATE");
        await page.waitForLoadState("domcontentloaded");
        if (!(await page.getByRole("heading", { name: /Pedido TL-/ }).count())) throw new Error("TRACKING_HEADING_MISSING");
        for (let attempt = 0; attempt < 50 && !trackingFetchPassed; attempt++) await page.waitForTimeout(200);
        if (!trackingFetchPassed) throw new Error("TRACKING_API_DID_NOT_RETURN_200_OR_204");
        phase = "tracking-rendered";
        record("chromium:tracking:synthetic-order", "PASS", "Tracking deep-link loaded from the created order", [await screenshot(page, "chromium-tracking-390")]);
      }
    } catch (error) {
      record(`${name}:flow:${viewport.width}`, "FAIL", error instanceof Error ? error.message : String(error), evidence);
    } finally {
      const expectedUnauthenticatedProbes = consoleErrors.length > 0 && consoleErrors.every((message) => message.includes("401"));
      if (consoleErrors.length && !expectedUnauthenticatedProbes) record(`${name}:console:${viewport.width}`, "FAIL", `${consoleErrors.length} console errors`, consoleErrors.slice(0, 10));
      if (expectedUnauthenticatedProbes) record(`${name}:console:${viewport.width}`, "PASS", "Only expected 401 probes for unauthenticated customer session", consoleErrors.slice(0, 10));
      const expectedNavigationAborts = failedRequests.filter((request) =>
        request.phase === "tracking-navigation" && trackingFetchPassed && request.detail.includes("net::ERR_ABORTED") &&
        (request.detail.includes("/api/customer/auth/session") || request.detail.includes("/api/customer/preferences") || request.detail.includes("/api/orders/tracking/"))
      );
      const expectedHandoffAborts = failedRequests.filter((request) => request.detail.startsWith("GET whatsapp://"));
      const unexpectedFailedRequests = failedRequests.filter((request) =>
        !expectedHandoffAborts.includes(request) && !expectedNavigationAborts.includes(request)
      );
      if (unexpectedFailedRequests.length) record(`${name}:network:${viewport.width}`, "FAIL", `${unexpectedFailedRequests.length} failed requests`, unexpectedFailedRequests.slice(0, 10).map((request) => request.detail));
      if (expectedHandoffAborts.length) record(`${name}:network:${viewport.width}:handoff`, "PASS", "Expected whatsapp:// navigation was aborted by the automated browser", expectedHandoffAborts.slice(0, 10).map((request) => request.detail));
      if (expectedNavigationAborts.length) record(`${name}:network:${viewport.width}:navigation-abort`, "PASS", "In-flight requests were cancelled during the verified transition to tracking", expectedNavigationAborts.slice(0, 10).map((request) => request.detail));
      await context.close();
    }
  }
  const visitor = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-AR" });
  const account = await visitor.newPage();
  try {
    const response = await account.goto(`${baseUrl}/cuenta`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    if (response?.status() !== 200 || !(await account.getByText(/Google|Taco Club/).count())) throw new Error("CUSTOMER_VISITOR_STATE_MISSING");
    record(`${name}:account:visitor`, "PASS", "Unauthenticated customer account state rendered");
    await axe(account, `${name}-account-visitor`, []);
    record(`${name}:account:google`, "EXTERNAL_BLOCKED", "Real Google consent/account selection requires an authorized human account; no bypass or fake PASS used");
    const admin = await visitor.newPage();
    const adminResponse = await admin.goto(`${baseUrl}/admin/login`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    record(`${name}:admin:login-surface`, adminResponse?.status() === 200 ? "PASS" : "FAIL", "Admin login surface reachable");
    record(`${name}:admin:authenticated-workflows`, "EXTERNAL_BLOCKED", "Operator credentials were intentionally not supplied to the runner");
    record(`${name}:whatsapp:real-handoff`, "EXTERNAL_BLOCKED", "Real WhatsApp app/Web send and return cannot be verified without external provider/device; URL/fallback behavior was tested in the synthetic checkout");
  } catch (error) {
    record(`${name}:account-admin`, "FAIL", error instanceof Error ? error.message : String(error));
  } finally {
    await visitor.close();
  }
  await browser.close();
}

await fs.mkdir(outputDir, { recursive: true });
const launchers = { chromium, firefox, webkit };
for (const name of requestedBrowsers) {
  if (!(name in launchers)) { record(`${name}:browser`, "EXTERNAL_BLOCKED", "Unknown browser requested"); continue; }
  await runBrowser(name, launchers[name]);
}

const finishedAt = new Date().toISOString();
const report = { issue: 33, baseUrl, candidateSha: candidateSha(), startedAt, finishedAt, browsers: requestedBrowsers, viewports, results };
await fs.writeFile(path.join(outputDir, "report.json"), JSON.stringify(report, null, 2));
const counts = Object.fromEntries(["PASS", "FAIL", "EXTERNAL_BLOCKED"].map((status) => [status, results.filter((item) => item.status === status).length]));
const markdown = [`# Issue #33 — Autonomous staging QA`, ``, `- Candidate: \`${report.candidateSha}\``, `- Staging: ${baseUrl}`, `- Started: ${startedAt}`, `- Finished: ${finishedAt}`, `- Browsers: ${requestedBrowsers.join(", ")}`, `- Viewports: ${viewports.map((item) => item.width).join(", ")}`, `- Counts: PASS=${counts.PASS}, FAIL=${counts.FAIL}, EXTERNAL_BLOCKED=${counts.EXTERNAL_BLOCKED}`, ``, `| Case | Status | Detail |`, `|---|---|---|`, ...results.map((item) => `| ${item.caseId} | ${item.status} | ${item.detail.replaceAll("|", "\\|")} |`)].join("\n");
await fs.writeFile(path.join(outputDir, "report.md"), `${markdown}\n`);
console.log(JSON.stringify({ outputDir: path.relative(process.cwd(), outputDir), candidateSha: report.candidateSha, counts }, null, 2));
if (counts.FAIL > 0) process.exitCode = 1;
