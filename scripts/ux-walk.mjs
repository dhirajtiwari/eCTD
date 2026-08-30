#!/usr/bin/env node
/**
 * Capture every primary route at desktop + mobile for a visual UX walk.
 */
import { chromium } from "playwright";
import { mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const BASE = process.argv[2] || "http://localhost:3000";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", ".ux-walk");
mkdirSync(OUT, { recursive: true });

const routes = [
  { id: "home", path: "/", role: "u-sarah" },
  { id: "new-dossier", path: "/programs/new", role: "u-sarah" },
  { id: "plan", path: "/programs/prg-nx-401", role: "u-mei" },
  { id: "draft", path: "/drafting/3.2.P.8?programId=prg-nx-401", role: "u-priya" },
  { id: "review", path: "/review", role: "u-arjun" },
  { id: "validation", path: "/validation/prg-nx-401", role: "u-mei" },
  { id: "lifecycle", path: "/lifecycle/prg-nx-401", role: "u-mei" },
  { id: "requirements", path: "/requirements", role: "u-elena" },
  { id: "guidelines", path: "/guidelines", role: "u-elena" },
  { id: "audit", path: "/audit", role: "u-arjun" },
  { id: "governance", path: "/governance", role: "u-arjun" },
  { id: "standards", path: "/standards", role: "u-sarah" },
  { id: "sops", path: "/sops", role: "u-elena" },
];

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  });

  for (const r of routes) {
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.getByLabel("Switch active user role").selectOption(r.role);
    await page.goto(`${BASE}${r.path}`, { waitUntil: "networkidle" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: join(OUT, `${r.id}-desktop.png`),
      fullPage: false,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: join(OUT, `${r.id}-mobile.png`),
      fullPage: false,
    });
    console.log("captured", r.id);
  }
  await browser.close();
  console.log("wrote", OUT);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
