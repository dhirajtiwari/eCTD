/**
 * Official eCTD schema drop-in.
 * If files exist under data/schemas/, schema validation uses them.
 * Otherwise the demo RelaxNG/XSD in ectd-schemas.ts remains the fallback.
 *
 * This is not agency certification — official packages still have to match
 * the backbone this app emits, and ICH schema zips are not bundled here.
 */
import fs from "fs";
import path from "path";
import type { Region } from "@/lib/types";
import { ECTD_V322_RNG, RPS_SUBMISSIONUNIT_XSD } from "@/lib/data/ectd-schemas";

export type SchemaOrigin = "official-dropin" | "demo-bundled";

export interface LoadedSchema {
  fileName: string;
  contents: string;
  origin: SchemaOrigin;
  kind: "xsd" | "relaxng";
  preload: { fileName: string; contents: string }[];
}

const REGIONAL_FILES: Record<Region, string> = {
  FDA: "us-regional.rng",
  EMA: "eu-regional.rng",
  PMDA: "jp-regional.rng",
  MHRA: "gb-regional.rng",
  HC: "ca-regional.rng",
  TGA: "au-regional.rng",
  Swissmedic: "ch-regional.rng",
};

function schemasRoot(): string {
  return path.join(process.cwd(), "data", "schemas");
}

function readIfExists(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath, "utf8");
    }
  } catch {
    // unreadable — treat as missing
  }
  return null;
}

function siblingsAsPreload(
  filePath: string,
  primaryName: string
): { fileName: string; contents: string }[] {
  const dir = path.dirname(filePath);
  const out: { fileName: string; contents: string }[] = [];
  try {
    for (const name of fs.readdirSync(dir)) {
      if (name === primaryName) continue;
      const full = path.join(dir, name);
      if (!fs.statSync(full).isFile()) continue;
      if (!/\.(xsd|rng|dtd|xml|xsl|sch)$/i.test(name)) continue;
      out.push({ fileName: name, contents: fs.readFileSync(full, "utf8") });
    }
  } catch {
    // directory listing is optional
  }
  return out;
}

function fromDisk(
  relativePath: string,
  kind: LoadedSchema["kind"]
): LoadedSchema | null {
  const filePath = path.join(schemasRoot(), relativePath);
  const contents = readIfExists(filePath);
  if (!contents) return null;
  const fileName = path.basename(filePath);
  return {
    fileName,
    contents,
    origin: "official-dropin",
    kind,
    preload: siblingsAsPreload(filePath, fileName),
  };
}

export function loadBackboneSchema(ectdVersion: string): LoadedSchema {
  if (ectdVersion === "4.0") {
    return (
      fromDisk("v4/rps-submissionunit.xsd", "xsd") ?? {
        fileName: "rps.xsd",
        contents: RPS_SUBMISSIONUNIT_XSD,
        origin: "demo-bundled",
        kind: "xsd",
        preload: [],
      }
    );
  }
  return (
    fromDisk("v322/ectd.rng", "relaxng") ?? {
      fileName: "ectd.rng",
      contents: ECTD_V322_RNG,
      origin: "demo-bundled",
      kind: "relaxng",
      preload: [],
    }
  );
}

/** Overlay for regional Module 1. Returns null when neither drop-in nor a bundled RNG is given. */
export function loadRegionalSchema(
  region: Region,
  bundledRng?: string,
  bundledFileName?: string
): LoadedSchema | null {
  const file = REGIONAL_FILES[region];
  const dropin = file ? fromDisk(path.join("regional", file), "relaxng") : null;
  if (dropin) return dropin;
  if (!bundledRng || !bundledFileName) return null;
  return {
    fileName: bundledFileName,
    contents: bundledRng,
    origin: "demo-bundled",
    kind: "relaxng",
    preload: [],
  };
}

export function schemaOriginLabel(origin: SchemaOrigin): string {
  return origin === "official-dropin"
    ? "official schema drop-in under data/schemas/"
    : "bundled ICH-compatible demo schema (not the agency package)";
}
