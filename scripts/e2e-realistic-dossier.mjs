#!/usr/bin/env node
/**
 * End-to-end test using realistic multi-page SOP + dossier fixtures.
 * Requires a running server: npm run dev
 *
 * Usage: node scripts/e2e-realistic-dossier.mjs [baseUrl]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2] || "http://localhost:3000";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(ROOT, "fixtures", "e2e");
const manifest = JSON.parse(
  fs.readFileSync(path.join(FIX, "manifest.json"), "utf8")
);

let passed = 0;
let failed = 0;

async function req(method, pathname, body) {
  const res = await fetch(`${BASE}${pathname}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const buf = Buffer.from(await res.arrayBuffer());
  const text = buf.toString("utf8");
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, buf, headers: res.headers };
}

function assert(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function readFixture(rel) {
  return fs.readFileSync(path.join(FIX, rel), "utf8");
}

function blobFromBlocks(blocks) {
  return (blocks || []).map((b) => b.content || "").join("\n");
}

async function main() {
  console.log(`\nAether realistic-document E2E against ${BASE}\n`);
  console.log("0. Reset");
  const reset = await req("POST", "/api/system/reset");
  assert("reset ok", reset.status === 200 && reset.json.ok);

  console.log("1. Ingest company SOPs (file bodies)");
  const sopIds = {};
  for (const sop of manifest.sops) {
    const body = readFixture(sop.file);
    const up = await req("POST", "/api/sops", {
      code: sop.code,
      title: sop.title,
      version: sop.version,
      ownerFunction: sop.ownerFunction,
      body,
      ctdSections: sop.ctdSections,
      fileName: path.basename(sop.file),
      actor: "Elena Voss",
    });
    assert(
      `upload ${sop.code}`,
      up.status === 200 && up.json.sop?.id,
      up.json.error
    );
    if (up.json.sop?.id) {
      sopIds[sop.code] = up.json.sop.id;
      const eff = await req("POST", "/api/sops", {
        action: "status",
        sopId: up.json.sop.id,
        status: "effective",
        actor: "Arjun Mehta",
      });
      assert(
        `effective ${sop.code}`,
        eff.status === 200 && eff.json.sop?.status === "effective"
      );
    }
  }

  const fetchPubs = await req("POST", "/api/sops", {
    action: "fetch",
    actor: "Elena Voss",
  });
  assert(
    "official publication fetch",
    fetchPubs.status === 200 && (fetchPubs.json.checked?.length ?? 0) >= 6
  );

  console.log("2. Create NX-402 dossier");
  const p = manifest.program;
  const created = await req("POST", "/api/programs", {
    ...p,
    actor: p.owner,
  });
  assert("create NX-402", created.status === 200 && created.json.program?.id);
  const pid = created.json.program?.id;
  assert(
    "study + focus module stored",
    created.json.program?.studyId === "NX-402-301" &&
      created.json.program?.focusModule === 3
  );

  console.log("3. Upload dossier-specific sources");
  const docIds = {};
  for (const doc of manifest.documents) {
    const excerpt = readFixture(doc.file);
    const up = await req("POST", `/api/programs/${pid}/documents`, {
      title: doc.title,
      type: doc.type,
      version: doc.version,
      excerpt,
      ctdSections: doc.ctdSections,
      fileName: path.basename(doc.file),
      actor: "Daniel Okonkwo",
    });
    assert(
      `data room ${doc.title}`,
      up.status === 200 && up.json.document?.id,
      up.json.error
    );
    if (up.json.document?.id) docIds[doc.title] = up.json.document.id;
  }
  const listed = await req("GET", `/api/programs/${pid}/documents`);
  assert(
    "seven dossier files bound to NX-402",
    listed.status === 200 && (listed.json.documents?.length ?? 0) === 7
  );

  console.log("4. Retrieval isolation + paging");
  const stabDraft = await req(
    "GET",
    `/api/drafts/${encodeURIComponent("3.2.P.8")}?programId=${pid}`
  );
  const stabSources = stabDraft.json.sources || [];
  const stabTitles = stabSources.map((s) => s.title).join(" | ");
  assert(
    "3.2.P.8 sees R-4401",
    stabTitles.includes("R-4401"),
    stabTitles
  );
  assert(
    "3.2.P.8 sees STP-DP-028",
    stabTitles.includes("STP-DP-028"),
    stabTitles
  );
  assert(
    "3.2.P.8 sees SOP-QA-330 or SOP-REG-044",
    stabSources.some((s) => /SOP-QA-330|SOP-REG-044/.test(s.title + s.id))
  );
  const r4401 = stabSources.find((s) => /R-4401/.test(s.title));
  assert(
    "R-4401 is multi-page",
    (r4401?.pages ?? r4401?.pagesContent?.length ?? 0) >= 3,
    JSON.stringify({ pages: r4401?.pages, n: r4401?.pagesContent?.length })
  );

  const csrDraft = await req(
    "GET",
    `/api/drafts/${encodeURIComponent("2.5")}?programId=${pid}`
  );
  assert(
    "2.5 sees CSR NX-402-301",
    (csrDraft.json.sources || []).some((s) => /NX-402-301/.test(s.title)),
    (csrDraft.json.sources || []).map((s) => s.title).join(" | ")
  );

  const seedStab = await req(
    "GET",
    `/api/drafts/${encodeURIComponent("3.2.P.8")}?programId=prg-nx-401`
  );
  assert(
    "NX-401 does not see R-4401",
    !(seedStab.json.sources || []).some((s) => /R-4401/.test(s.title || ""))
  );

  console.log("5. Generate grounded leaves");
  const genStab = await req("POST", `/api/drafts/${encodeURIComponent("3.2.P.8")}/generate`, {
    programId: pid,
    instruction: "Use only the NX-402 data-room stability snapshot.",
  });
  assert("generate 3.2.P.8", genStab.status === 200 && genStab.json.blocks?.length > 0);
  const stabText = blobFromBlocks(genStab.json.blocks);
  assert(
    "3.2.P.8 draft cites fixture tokens",
    /R-4401|DP-2401|99\.1|nexoratinib|18.month|STP-DP-028|SPEC-DP-NX402/i.test(
      stabText
    ),
    stabText.slice(0, 280)
  );
  assert(
    "SOP versions pinned on generate",
    (genStab.json.sopVersionsUsed || []).some((s) =>
      /SOP-REG-044|SOP-QA-330/.test(s.code)
    ),
    JSON.stringify(genStab.json.sopVersionsUsed)
  );
  const assigned24 =
    /support a 24-month shelf life/i.test(stabText) &&
    !/not assigned|no assignment|would require|not fully supported/i.test(
      stabText
    );
  assert("does not assign an unsupported 24-month shelf life", !assigned24);

  const genClin = await req("POST", `/api/drafts/${encodeURIComponent("2.5")}/generate`, {
    programId: pid,
  });
  assert("generate 2.5", genClin.status === 200 && genClin.json.blocks?.length > 0);
  const clinText = blobFromBlocks(genClin.json.blocks);
  assert(
    "2.5 draft cites NX-402-301 / PFS",
    /NX-402-301|0\.61|150 mg|PFS|428/i.test(clinText),
    clinText.slice(0, 280)
  );

  const genTox = await req("POST", `/api/drafts/${encodeURIComponent("4.2.3")}/generate`, {
    programId: pid,
  });
  assert("generate 4.2.3", genTox.status === 200 && genTox.json.blocks?.length > 0);
  assert(
    "4.2.3 cites TOX-RPT-19 or NOAEL",
    /TOX-RPT-19|NOAEL|30 mg\/kg|TOX-2024-19/i.test(
      blobFromBlocks(genTox.json.blocks)
    )
  );

  const genAdm = await req("POST", `/api/drafts/${encodeURIComponent("1.2")}/generate`, {
    programId: pid,
  });
  assert("generate 1.2", genAdm.status === 200 && genAdm.json.blocks?.length > 0);

  console.log("6. Human edit + multi-tier review");
  const edit = await req("PUT", `/api/drafts/${encodeURIComponent("3.2.P.8")}`, {
    actor: "Daniel Okonkwo",
    programId: pid,
    blocks: [
      {
        id: "b-human-1",
        type: "narrative",
        content:
          "Human-edited NX-402 stability narrative: 18-month long-term assay for DP-2401/2402/2403 remains within SPEC-DP-NX402. No 24-month shelf life is assigned.",
        isAi: false,
        confidence: "high",
      },
    ],
  });
  assert("human edit saved", edit.status === 200);
  const afterEdit = await req(
    "GET",
    `/api/governance?events=1&sectionId=${encodeURIComponent("3.2.P.8")}`
  );
  assert(
    "human edit delta recorded (GAP-28)",
    afterEdit.status === 200 &&
      afterEdit.json.events.some((e) => typeof e.humanEditDeltaPct === "number")
  );
  const sub = await req("POST", `/api/drafts/${encodeURIComponent("3.2.P.8")}/submit-review`, {
    actor: "Priya Shah",
    programId: pid,
  });
  assert("submit review", sub.status === 200 && sub.json.review?.id, sub.json.error);

  let reviewId = sub.json.review?.id;
  for (let i = 0; i < 10 && reviewId; i++) {
    const r = await req("POST", "/api/review", {
      reviewId,
      action: "approve",
      actor: "Reviewer",
    });
    if (r.status !== 200) break;
    if (r.json.nextReview) {
      reviewId = r.json.nextReview.id;
      if (r.json.nextReview.tier === "signatory") break;
    } else break;
  }
  const queue = await req("GET", "/api/review");
  const signatory = (queue.json.reviews || []).find(
    (x) =>
      x.section === "3.2.P.8" &&
      x.programId === pid &&
      x.tier === "signatory" &&
      (x.status === "pending" || x.status === "in_progress")
  );
  assert("reached signatory", !!signatory);
  if (signatory) {
    const esign = await req("POST", "/api/review", {
      reviewId: signatory.id,
      action: "esign",
      actor: "Arjun Mehta",
      signatureMeaning:
        "I am the final signatory authorizing inclusion in the eCTD sequence",
    });
    assert("esign NX-402 3.2.P.8", esign.status === 200, esign.json.error);
    const after = await req(
      "GET",
      `/api/drafts/${encodeURIComponent("3.2.P.8")}?programId=${pid}`
    );
    assert("section final", after.json.status === "final");
  }

  console.log("7. Validate, wire, TOC PDF, eCTD ZIP");
  const val = await req("POST", `/api/validation/${pid}`, { action: "validate" });
  assert("validate", val.status === 200 && val.json.summary);

  const kw = await req("POST", `/api/validation/${pid}`, {
    action: "assign-all-keywords",
    actor: "Mei Okada",
  });
  assert("assign keywords", kw.status === 200 && kw.json.ok);

  const wire = await req("POST", `/api/validation/${pid}`, {
    action: "wire-hyperlinks",
    actor: "Mei Okada",
  });
  assert("wire hyperlinks", wire.status === 200 && wire.json.ok);

  const assembled = await req("POST", `/api/validation/${pid}`, {
    action: "assemble",
  });
  assert(
    "assemble backbone",
    assembled.status === 200 &&
      typeof assembled.json.backboneXml === "string" &&
      /<submissionUnit|<ectd:ectd/.test(assembled.json.backboneXml)
  );

  const toc = await fetch(`${BASE}/api/export/dossier-toc/${pid}`);
  const tocBuf = Buffer.from(await toc.arrayBuffer());
  assert(
    "dossier TOC is PDF",
    toc.status === 200 && tocBuf.subarray(0, 4).toString() === "%PDF"
  );

  const leaf = await fetch(
    `${BASE}/api/export/section/${encodeURIComponent("3.2.P.8")}?format=pdf&programId=${pid}`
  );
  const leafBuf = Buffer.from(await leaf.arrayBuffer());
  assert(
    "leaf PDF",
    leaf.status === 200 && leafBuf.subarray(0, 4).toString() === "%PDF"
  );

  const zip = await fetch(`${BASE}/api/export/package/${pid}`);
  const zipBuf = Buffer.from(await zip.arrayBuffer());
  assert(
    "eCTD ZIP magic",
    zip.status === 200 && zipBuf.subarray(0, 2).toString() === "PK"
  );
  assert(
    "ZIP has leaf count header",
    Number(zip.headers.get("x-leaf-count") || 0) > 0
  );

  console.log("8. Audit + persistence snapshot");
  const pack = await req("GET", `/api/audit?pack=1&entityId=3.2.P.8`);
  assert("inspection pack", pack.status === 200 && pack.json.eventCount >= 1);

  const gov = await req("GET", `/api/governance`);
  assert(
    "governance credibility block",
    gov.status === 200 &&
      gov.json.credibility?.stepsTotal === gov.json.models.length * 7 &&
      gov.json.credibility.emaPrinciples.length >= 5
  );
  assert(
    "retrieval allow-list (GAP-29)",
    Array.isArray(gov.json.retrievalAllowlist?.allowlist) &&
      gov.json.retrievalAllowlist.allowlist.includes("SOP") &&
      gov.json.retrievalAllowlist.blocked.includes("open-web")
  );
  const credPack = await req("GET", `/api/governance?credibilityPack=1`);
  assert(
    "credibility pack (FDA 7-step)",
    credPack.status === 200 &&
      Array.isArray(credPack.json.contextsOfUse) &&
      credPack.json.contextsOfUse.every(
        (c) => Array.isArray(c.credibilityPlan) && c.credibilityPlan.length === 7
      )
  );
  const govEvents = await req(
    "GET",
    `/api/governance?events=1&sectionId=3.2.P.8`
  );
  assert(
    "generation event carries credibility snapshot",
    govEvents.status === 200 &&
      govEvents.json.events.some(
        (e) => e.credibilitySnapshot?.derivedRisk
      )
  );

  const summary = await req("GET", "/api/programs?summary=1");
  assert(
    "regulatory clocks in portfolio (GAP-09)",
    summary.status === 200 &&
      Array.isArray(summary.json.clocks) &&
      summary.json.clocks.length > 0 &&
      summary.json.clocks.every(
        (c) => typeof c.daysRemaining === "number" && c.heat
      )
  );

  const corr = await req("GET", `/api/programs/prg-nx-401`);
  assert(
    "HA correspondence linked to commitment (GAP-10)",
    corr.status === 200 &&
      Array.isArray(corr.json.correspondence) &&
      corr.json.correspondence.some((c) => c.linkedCommitmentId)
  );

  const storeFile = path.join(ROOT, ".data", "store.json");
  if (fs.existsSync(storeFile)) {
    const snap = fs.readFileSync(storeFile, "utf8");
    assert("store.json contains SOP-REG-044", snap.includes("SOP-REG-044"));
    assert("store.json contains R-4401", snap.includes("R-4401"));
    assert("store.json contains NX-402", snap.includes("NX-402"));
  } else {
    assert("store.json present (optional durability)", false, "file missing");
  }

  console.log("9. Pages");
  for (const route of ["/", "/sops", "/programs/new", `/programs/${pid}`, "/guidelines"]) {
    const res = await fetch(`${BASE}${route}`);
    assert(`page ${route}`, res.status === 200);
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
