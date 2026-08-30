#!/usr/bin/env node
/**
 * UI smoke: appearance toggle + breadcrumbs + a few P1 affordances.
 * Requires: npm run dev
 */
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://localhost:3000";
let failed = 0;
let passed = 0;

function assert(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function actAs(page, name) {
  await page.getByRole("button", { name: /Demo user/i }).click();
  await page.getByRole("menuitemradio", { name: new RegExp(name, "i") }).click();
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  });
  console.log(`\nTheme / UX smoke against ${BASE}\n`);

  await page.goto(BASE, { waitUntil: "networkidle" });
  assert("home 200", page.url().startsWith(BASE));
  assert(
    "appearance control present",
    await page.getByRole("button", { name: /appearance/i }).count()
  );
  assert(
    "search stays in top bar",
    (await page.getByRole("button", { name: "Open command palette" }).count()) > 0
  );
  assert(
    "ask-requirement not a top-bar CTA",
    (await page.getByRole("button", { name: /Ask a requirement/i }).count()) === 0
  );
  assert(
    "sidebar collapse control",
    (await page.getByRole("button", { name: /sidebar/i }).count()) > 0
  );
  assert(
    "clocks rail",
    (await page.getByText("Upcoming clocks").count()) > 0
  );

  await page.getByRole("button", { name: /appearance/i }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click({ timeout: 5000 });
  const theme = await page.evaluate(() =>
    document.documentElement.getAttribute("data-theme")
  );
  assert("dark theme applied", theme === "dark", `got ${theme}`);

  await page.getByRole("button", { name: /appearance/i }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  const light = await page.evaluate(() =>
    document.documentElement.getAttribute("data-theme")
  );
  assert("light theme applied", light === "light", `got ${light}`);

  await page.goto(`${BASE}/review`, { waitUntil: "networkidle" });
  assert(
    "review breadcrumb",
    (await page.getByRole("navigation", { name: "Breadcrumb" }).count()) > 0
  );

  await page.goto(BASE, { waitUntil: "networkidle" });
  await actAs(page, "Mei Okada");
  await page.goto(`${BASE}/validation/prg-nx-401`, { waitUntil: "networkidle" });
  assert(
    "validation 1-2-3 sequence",
    (await page.getByRole("button", { name: /1\. Run validation suite/i }).count()) > 0 &&
      (await page.getByRole("button", { name: /3\. Download eCTD ZIP/i }).count()) > 0
  );

  await page.goto(`${BASE}/drafting/3.2.P.8?programId=prg-nx-401`, {
    waitUntil: "networkidle",
  });
  assert(
    "back to data room",
    (await page.getByRole("button", { name: /back to data room/i }).count()) > 0
  );

  await page.goto(BASE, { waitUntil: "networkidle" });
  await actAs(page, "Arjun Mehta");
  await page.goto(`${BASE}/governance`, { waitUntil: "networkidle" });
  assert(
    "retrieval allow-list card",
    (await page.getByText(/Retrieval allow-list/i).count()) > 0
  );

  await page.goto(`${BASE}/sops`, { waitUntil: "networkidle" });
  assert("sops page", (await page.getByText("Company SOPs").count()) > 0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: "networkidle" });
  assert(
    "home still renders on mobile",
    (await page.getByText("workspace").count()) > 0
  );
  assert(
    "mobile menu button",
    (await page.getByRole("button", { name: "Open navigation" }).count()) > 0
  );
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.locator(".app-nav-drawer[data-open=true]").waitFor({ state: "attached" });
  assert(
    "mobile nav drawer opens",
    (await page.locator(".app-nav-drawer").getAttribute("data-open")) === "true"
  );
  await page
    .locator(".app-nav-drawer")
    .getByRole("button", { name: "Close navigation" })
    .click();

  await page.goto(`${BASE}/drafting/3.2.P.8?programId=prg-nx-401`, {
    waitUntil: "networkidle",
  });
  assert(
    "drafting pane tabs on mobile",
    (await page.getByRole("button", { name: "Sources" }).count()) > 0 &&
      (await page.getByRole("button", { name: "Draft" }).count()) > 0
  );

  await browser.close();
  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
