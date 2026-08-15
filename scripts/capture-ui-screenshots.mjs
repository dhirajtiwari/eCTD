#!/usr/bin/env node
/**
 * Capture reference UI screenshots for Claude Code redesign prompt pack.
 * Usage: node scripts/capture-ui-screenshots.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const BASE = process.argv[2] || "http://127.0.0.1:3000";
const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "docs", "ui-reference-screenshots");

mkdirSync(OUT, { recursive: true });

const shots = [
  {
    id: "01-portfolio-dashboard",
    path: "/",
    title: "Portfolio Dashboard",
    notes:
      "KPI strip, program cards with readiness meters, intelligence rail, status pills",
  },
  {
    id: "02-content-plan",
    path: "/programs/prg-nx-401",
    title: "Content Plan / TOC",
    notes:
      "Program header, module TOC, status badges, lifecycle, deep links to drafting",
  },
  {
    id: "03-drafting-workspace",
    path: "/drafting/3.2.P.8?programId=prg-nx-401",
    title: "Drafting Workspace (flagship three-pane)",
    notes:
      "Source viewer | AI draft with provenance | agent rail + human gate",
    prep: "generate",
  },
  {
    id: "04-drafting-clinical",
    path: "/drafting/2.5?programId=prg-nx-401",
    title: "Drafting — Clinical Overview (summaries agent)",
    notes: "Abstention/flag pattern for cross-module conflict",
    prep: "generate",
  },
  {
    id: "05-review-queue",
    path: "/review",
    title: "Review Queue",
    notes: "Multi-tier table, KPIs, comments, escalation panel",
  },
  {
    id: "06-validation-publishing",
    path: "/validation/prg-nx-401",
    title: "Validation & Publishing",
    notes: "Issue list, PDF checks, package preview, remediation actions",
    prep: "validate",
  },
  {
    id: "07-lifecycle-preview",
    path: "/lifecycle/prg-nx-401",
    title: "Lifecycle Cumulative Preview",
    notes: "As-agency-sees states, lifecycle ops, sequence archive",
  },
  {
    id: "08-requirements",
    path: "/requirements",
    title: "Requirement Explorer",
    notes: "NL knowledge query + requirement units",
  },
  {
    id: "09-guidelines",
    path: "/guidelines",
    title: "Guideline Change Feed",
    notes: "Authority filters, impact chips, notify owners",
  },
  {
    id: "10-audit",
    path: "/audit",
    title: "Audit Log / Evidence",
    notes: "Append-only stream, inspection pack export",
  },
  {
    id: "11-governance",
    path: "/governance",
    title: "Model Governance & CoU",
    notes: "CoU registry table, generation events, policy cards",
  },
];

async function api(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json().catch(() => ({}));
}

async function main() {
  console.log(`Capturing screenshots from ${BASE} → ${OUT}`);

  // Seed richer UI state
  await api("POST", "/api/system/reset");
  await api("POST", "/api/drafts/3.2.P.8/generate", {
    programId: "prg-nx-401",
    instruction: "stability focus with provenance",
  });
  await api("POST", "/api/drafts/2.5/generate", { programId: "prg-nx-401" });
  await api("POST", "/api/validation/prg-nx-401", { action: "validate" });
  await api("POST", "/api/validation/prg-nx-401", { action: "assemble" });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  const manifest = [];

  for (const shot of shots) {
    if (shot.prep === "generate" && shot.path.includes("3.2.P.8")) {
      // already generated
    }
    if (shot.prep === "validate") {
      await api("POST", "/api/validation/prg-nx-401", { action: "validate" });
    }

    const url = `${BASE}${shot.path}`;
    console.log(`  → ${shot.id} ${url}`);
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(800);

    // Prefer full-page for denser screens
    const file = `${shot.id}.png`;
    const fullPath = join(OUT, file);
    await page.screenshot({ path: fullPath, fullPage: true });

    manifest.push({
      ...shot,
      file,
      relativePath: `ui-reference-screenshots/${file}`,
      capturedAt: new Date().toISOString(),
      viewport: "1440x900@2x",
      url: shot.path,
    });
  }

  // Command palette overlay on portfolio
  console.log("  → 12-command-palette");
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.keyboard.press("Meta+k");
  await page.waitForTimeout(400);
  const paletteFile = "12-command-palette.png";
  await page.screenshot({
    path: join(OUT, paletteFile),
    fullPage: false,
  });
  manifest.push({
    id: "12-command-palette",
    path: "/ (⌘K open)",
    title: "Command Palette",
    notes: "Keyboard-first jump; dialog overlay on instrument chrome",
    file: paletteFile,
    relativePath: `ui-reference-screenshots/${paletteFile}`,
    capturedAt: new Date().toISOString(),
    viewport: "1440x900@2x",
  });

  writeFileSync(
    join(OUT, "MANIFEST.json"),
    JSON.stringify({ base: BASE, shots: manifest }, null, 2)
  );

  // Markdown index for humans / Claude
  const md = [
    "# UI Reference Screenshots",
    "",
    `Captured from \`${BASE}\` at ${new Date().toISOString()}.`,
    "Viewport: **1440×900 @2x**. Full-page unless noted.",
    "",
    "Use these as **visual ground truth** when redesigning another eCTD app’s UI. Prefer matching layout language and status patterns over pixel-perfect cloning of demo data.",
    "",
    ...manifest.flatMap((s) => [
      `## ${s.title}`,
      "",
      `- **File:** \`${s.file}\``,
      `- **Route:** \`${s.path}\``,
      `- **Look for:** ${s.notes}`,
      "",
      `![${s.title}](./${s.file})`,
      "",
    ]),
  ].join("\n");

  writeFileSync(join(OUT, "README.md"), md);
  await browser.close();
  console.log(`\nDone: ${manifest.length} screenshots → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
