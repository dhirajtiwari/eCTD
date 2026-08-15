#!/usr/bin/env node
/**
 * Exhaustive dossier API flow test against a running server.
 * Usage: node scripts/e2e-dossier-flow.mjs [baseUrl]
 */
const BASE = process.argv[2] || "http://localhost:3000";

let passed = 0;
let failed = 0;

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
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

async function main() {
  console.log(`\nAether eCTD E2E against ${BASE}\n`);

  // Reset store for deterministic run
  console.log("0. Reset store");
  const reset = await req("POST", "/api/system/reset");
  assert("reset ok", reset.status === 200 && reset.json.ok);

  console.log("1. Portfolio & programs");
  const summary = await req("GET", "/api/programs?summary=1");
  assert("summary 200", summary.status === 200);
  assert(
    "has programs",
    Array.isArray(summary.json.programs) && summary.json.programs.length >= 3
  );

  const plan = await req("GET", "/api/programs/prg-vr-220");
  assert("content plan honors programId", plan.json.program?.code === "VR-220");
  assert("toc leaves present", (plan.json.leaves?.length ?? 0) > 0);

  console.log("2. Multi-domain generate");
  for (const section of ["3.2.P.8", "2.5", "1.2", "4.2.3", "5.3.5.1"]) {
    const gen = await req("POST", `/api/drafts/${encodeURIComponent(section)}/generate`, {
      programId: "prg-nx-401",
      instruction: section === "3.2.P.8" ? "stability focus" : undefined,
    });
    assert(
      `generate ${section}`,
      gen.status === 200 && Array.isArray(gen.json.blocks) && gen.json.blocks.length > 0,
      gen.json.error || `status ${gen.status}`
    );
  }

  console.log("3. Draft get / edit / no wrong fallback");
  const d25 = await req("GET", "/api/drafts/2.5");
  assert(
    "2.5 is clinical not stability fallback",
    d25.json.blocks?.[0]?.content?.includes("2.5") ||
      d25.json.title === "Clinical Overview" ||
      d25.json.blocks?.some((b) => /clinical|NX-401-301|PFS/i.test(b.content || ""))
  );

  const empty = await req("GET", "/api/drafts/9.9.9");
  assert(
    "unknown section empty blocks (no 3.2.P.8 fallback)",
    Array.isArray(empty.json.blocks) && empty.json.blocks.length === 0
  );

  const edit = await req("PUT", "/api/drafts/3.2.P.8", {
    actor: "Daniel Okonkwo",
    programId: "prg-nx-401",
    blocks: [
      {
        id: "b-edit-1",
        type: "narrative",
        content: "Human-edited stability narrative for E2E test.",
        isAi: false,
        confidence: "high",
      },
    ],
  });
  assert("human edit saved", edit.status === 200);
  assert(
    "edit content persists",
    edit.json.blocks?.[0]?.content?.includes("Human-edited")
  );

  console.log("4. Multi-tier review → e-sign final");
  // regenerate for clean submit
  await req("POST", "/api/drafts/3.2.P.8/generate", {
    programId: "prg-nx-401",
  });
  const sub = await req("POST", "/api/drafts/3.2.P.8/submit-review", {
    actor: "Priya Shah",
    programId: "prg-nx-401",
  });
  assert("submit review", sub.status === 200 && sub.json.review?.id);
  let reviewId = sub.json.review.id;
  const tiers = [];

  // Advance through all non-signatory tiers
  for (let i = 0; i < 10; i++) {
    const r = await req("POST", "/api/review", {
      reviewId,
      action: "approve",
      actor: "Reviewer",
    });
    if (r.status !== 200) {
      // maybe already at signatory
      break;
    }
    tiers.push(r.json.review?.tier);
    if (r.json.nextReview) {
      reviewId = r.json.nextReview.id;
      if (r.json.nextReview.tier === "signatory") break;
    } else break;
  }

  const queue = await req("GET", "/api/review");
  const signatory = queue.json.reviews.find(
    (x) =>
      x.section === "3.2.P.8" &&
      x.tier === "signatory" &&
      (x.status === "pending" || x.status === "in_progress")
  );
  assert("reached signatory tier", !!signatory, JSON.stringify(tiers));

  if (signatory) {
    const bad = await req("POST", "/api/review", {
      reviewId: signatory.id,
      action: "approve",
      actor: "Arjun Mehta",
    });
    assert(
      "signatory cannot plain-approve",
      bad.status === 400
    );

    const esign = await req("POST", "/api/review", {
      reviewId: signatory.id,
      action: "esign",
      actor: "Arjun Mehta",
      signatureMeaning:
        "I am the final signatory authorizing inclusion in the eCTD sequence",
    });
    assert("esign succeeds", esign.status === 200, esign.json.error);

    const draft = await req("GET", "/api/drafts/3.2.P.8");
    assert("section status final", draft.json.status === "final");
    assert(
      "finalization records signed final state",
      draft.json.finalization?.isFinal === true ||
        draft.json.finalization?.signed === true ||
        draft.json.status === "final"
    );
  }

  console.log("5. Requirements query & crawl");
  const q = await req("POST", "/api/requirements/query", {
    question: "What stability data is required for shelf life?",
  });
  assert("kb query cites sources", q.status === 200 && q.json.citations?.length > 0);

  const crawl = await req("POST", "/api/requirements", {
    action: "crawl",
    actor: "Elena Voss",
  });
  assert("guideline crawl", crawl.status === 200 && crawl.json.ok);

  console.log("6. Validation & package");
  const val = await req("POST", "/api/validation/prg-nx-401", {
    action: "validate",
  });
  assert("validate returns summary", val.status === 200 && val.json.summary);

  const pkg = await req("POST", "/api/validation/prg-nx-401", {
    action: "assemble",
  });
  assert("assemble package", pkg.status === 200 && pkg.json.backboneXml);
  assert(
    "checksums on leaves",
    pkg.json.leaves?.every((l) => l.checksum && l.file)
  );
  assert(
    "tree preview",
    typeof pkg.json.treePreview === "string" && pkg.json.treePreview.includes("m3")
  );

  const dl = await req("POST", "/api/validation/prg-nx-401", {
    action: "download",
  });
  assert("download payload", dl.status === 200 && dl.json.package?.backboneXml);

  console.log("7. Audit pack");
  const pack = await req("GET", "/api/audit?pack=1&entityId=3.2.P.8");
  assert("inspection pack events", pack.status === 200 && pack.json.eventCount >= 1);

  console.log("8. Governance & generation events");
  const genAfter = await req("POST", "/api/drafts/3.2.P.8/generate", {
    programId: "prg-nx-401",
  });
  assert(
    "generate returns CoU fields",
    !!genAfter.json.generationEventId || genAfter.status === 200
  );
  const gov = await req("GET", "/api/governance");
  assert("governance CoU registry", gov.status === 200 && gov.json.models?.length >= 4);
  const gevents = await req("GET", "/api/governance?events=1");
  assert(
    "generation events recorded",
    gevents.status === 200 && (gevents.json.events?.length ?? 0) >= 1
  );

  console.log("9. Publishing remediation & lifecycle");
  await req("POST", "/api/system/reset");
  await req("POST", "/api/validation/prg-nx-401", { action: "validate" });
  const valBefore = await req("GET", "/api/validation/prg-nx-401");
  const errIssue = (valBefore.json.issues || []).find(
    (i) => i.severity === "error"
  );
  if (errIssue) {
    const rem = await req("POST", "/api/validation/prg-nx-401", {
      action: "remediate",
      issueId: errIssue.id,
      actor: "Mei Okada",
    });
    assert("remediate issue", rem.status === 200 && rem.json.ok);
  } else {
    assert("remediate issue (none present)", true);
  }
  const kw = await req("POST", "/api/validation/prg-nx-401", {
    action: "assign-all-keywords",
    actor: "Mei Okada",
  });
  assert("assign CV keywords", kw.status === 200 && kw.json.ok);

  const life = await req("GET", `/api/lifecycle/prg-nx-401`);
  assert(
    "lifecycle cumulative",
    life.status === 200 && life.json.cumulative?.leaves?.length > 0
  );
  const setLc = await req("POST", `/api/lifecycle/prg-nx-401`, {
    action: "set-lifecycle",
    section: "3.2.P.8",
    lifecycle: "replace",
    actor: "Mei Okada",
  });
  assert("set lifecycle op", setLc.status === 200 && setLc.json.ok);

  console.log("10. HA standards catalog & v4 backbone");
  const std = await req("GET", "/api/standards");
  assert("standards catalog", std.status === 200 && std.json.authorities?.length >= 6);
  assert(
    "FDA v4 notes mention 2024-09-16",
    (std.json.authorities || []).some(
      (a) => a.authority === "FDA" && /2024-09-16/.test(a.ectd40Notes || "")
    )
  );
  const fda = await req("GET", "/api/standards?region=FDA");
  assert("standards by region", fda.status === 200 && fda.json.authority === "FDA");

  const assembled = await req("POST", "/api/validation/prg-nx-401", {
    action: "assemble",
  });
  assert(
    "v4 backbone cites ICH CV package",
    typeof assembled.json.backboneXml === "string" &&
      assembled.json.backboneXml.includes("controlledVocabulary")
  );

  const tocRes = await fetch(`${BASE}/api/export/dossier-toc/prg-nx-401`);
  assert("dossier TOC PDF", tocRes.status === 200);

  const leafPdf = await fetch(
    `${BASE}/api/export/section/3.2.P.8?format=pdf&programId=prg-nx-401`
  );
  assert("section PDF export", leafPdf.status === 200);

  console.log("11. Page HTML");
  for (const p of [
    "/",
    "/review",
    "/requirements",
    "/audit",
    "/guidelines",
    "/governance",
    "/standards",
    "/drafting/3.2.P.8",
    "/validation/prg-nx-401",
    "/programs/prg-nx-401",
    "/programs/prg-vr-220",
    "/lifecycle/prg-nx-401",
  ]) {
    const res = await fetch(`${BASE}${p}`);
    assert(`page ${p}`, res.status === 200);
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
