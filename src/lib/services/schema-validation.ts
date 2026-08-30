/**
 * Schema validation of generated backbones using libxml2 (WASM).
 * - v4.0 (RPS submission.xml) -> XSD
 * - v3.2.2 (index.xml)        -> RelaxNG (namespace-loose ICH structure)
 * - regional Module 1 XML     -> per-region RelaxNG (v3.2.2 only)
 *
 * Grammar validation via libxml2 (WASM). Official ICH/FDA packages are used
 * when dropped in data/schemas/; otherwise the bundled demo schemas apply.
 * Neither path is agency certification. Async, layered on runValidationSuite.
 */
import { validateXML } from "xmllint-wasm";
import { store } from "@/lib/store/memory-store";
import type { Region, ValidationIssue } from "@/lib/types";
import { recordAudit } from "./audit";
import { buildBackboneXml, toPackageLeaves } from "./validation";
import { regionalPayloads, type RegionalPayload } from "./regional-xml";
import {
  loadBackboneSchema,
  loadRegionalSchema,
  schemaOriginLabel,
  type LoadedSchema,
} from "@/lib/data/schema-packages";

let counter = 0;
function issueId(code: string): string {
  counter += 1;
  return `val-schema-${code}-${counter}`;
}

function stripProlog(xml: string): string {
  return xml
    .replace(/<!DOCTYPE[^>]*>\n?/, "")
    .replace(/<\?xml-stylesheet[^>]*\?>\n?/, "");
}

function schemaOpts(schema: LoadedSchema) {
  return {
    schema: [{ fileName: schema.fileName, contents: schema.contents }],
    preload: schema.preload.length ? schema.preload : undefined,
    ...(schema.kind === "relaxng" ? { extension: "relaxng" as const } : {}),
  };
}

/** Validate a backbone string against its schema; returns coded findings. */
export async function validateBackboneSchema(
  xml: string,
  ectdVersion: string,
  agency: Region
): Promise<ValidationIssue[]> {
  const isV4 = ectdVersion === "4.0";
  const code = isV4 ? "SCHEMA-XSD-01" : "SCHEMA-RNG-01";
  const label = isV4 ? "RPS submission.xml (XSD)" : "index.xml (RelaxNG)";
  const schema = loadBackboneSchema(ectdVersion);
  const origin = schemaOriginLabel(schema.origin);

  try {
    const result = await validateXML({
      xml: [
        {
          fileName: isV4 ? "submission.xml" : "index.xml",
          contents: isV4 ? xml : stripProlog(xml),
        },
      ],
      ...schemaOpts(schema),
    });

    if (result.valid) {
      return [
        {
          id: issueId(`${code}-ok`),
          severity: "info",
          code: isV4 ? "SCHEMA-XSD-00" : "SCHEMA-RNG-00",
          message: `${label} conforms to the ${origin}.`,
          agency,
          category: "xml",
        },
      ];
    }
    const first = result.errors.slice(0, 3).map((e) => e.message).join("; ");
    return [
      {
        id: issueId(code),
        severity: "error",
        code,
        message: `${label} failed schema validation against the ${origin} (${result.errors.length}): ${first}`,
        agency,
        category: "xml",
      },
    ];
  } catch (err) {
    return [
      {
        id: issueId("SCHEMA-ERR"),
        severity: "warning",
        code: "SCHEMA-99",
        message: `Schema validation could not run: ${
          err instanceof Error ? err.message : String(err)
        }`,
        agency,
        category: "xml",
      },
    ];
  }
}

async function validateRegionalSchema(
  payload: RegionalPayload
): Promise<ValidationIssue[]> {
  const schema = loadRegionalSchema(
    payload.region,
    payload.rng,
    payload.schemaFile
  );
  if (!payload.validate || !schema) return [];
  const origin = schemaOriginLabel(schema.origin);
  try {
    const result = await validateXML({
      xml: [
        {
          fileName: payload.xmlPath.split("/").pop() ?? "regional.xml",
          contents: stripProlog(payload.xml),
        },
      ],
      ...schemaOpts(schema),
    });
    if (result.valid) {
      return [
        {
          id: issueId(`${payload.okCode}-ok`),
          severity: "info",
          code: payload.okCode,
          message: `${payload.region} ${payload.xmlPath} conforms to the ${origin}.`,
          agency: payload.region,
          category: "xml",
        },
      ];
    }
    const first = result.errors.slice(0, 3).map((e) => e.message).join("; ");
    return [
      {
        id: issueId(payload.failCode),
        severity: "error",
        code: payload.failCode,
        message: `${payload.region} ${payload.xmlPath} failed schema validation against the ${origin} (${result.errors.length}): ${first}`,
        agency: payload.region,
        category: "xml",
      },
    ];
  } catch (err) {
    return [
      {
        id: issueId("SCHEMA-REG-ERR"),
        severity: "warning",
        code: "SCHEMA-99",
        message: `${payload.region} regional schema validation could not run: ${
          err instanceof Error ? err.message : String(err)
        }`,
        agency: payload.region,
        category: "xml",
      },
    ];
  }
}

/** Build the current backbone, schema-validate it, and merge findings into the store. */
export async function runSchemaValidation(programId: string): Promise<{
  issues: ValidationIssue[];
  blocked: boolean;
  summary: { errors: number; warnings: number; info: number };
}> {
  const program = store.programs.find((p) => p.id === programId);
  const agency: Region = program?.regions[0] ?? "FDA";
  const existing = (store.validationIssues[programId] ?? []).filter(
    (i) => !i.code.startsWith("SCHEMA-")
  );

  const schemaIssues: ValidationIssue[] = [];
  if (program) {
    const leaves = toPackageLeaves(program);
    const backboneXml = buildBackboneXml(program, leaves);
    schemaIssues.push(
      ...(await validateBackboneSchema(
        backboneXml,
        program.ectdVersion,
        agency
      ))
    );

    const m1Leaves = leaves.filter((l) => l.module === 1);
    for (const payload of regionalPayloads(program, m1Leaves)) {
      schemaIssues.push(...(await validateRegionalSchema(payload)));
    }
  }

  const merged = [...existing, ...schemaIssues];
  store.validationIssues[programId] = merged;

  const summary = {
    errors: merged.filter((i) => i.severity === "error").length,
    warnings: merged.filter((i) => i.severity === "warning").length,
    info: merged.filter((i) => i.severity === "info").length,
  };

  recordAudit({
    actor: "Publishing Agent",
    actorType: "agent",
    action: "VERIFY",
    entity: "Package",
    entityId: programId,
    detail: `Schema validation: ${schemaIssues
      .map((i) => i.code)
      .join(", ")} (libxml2/WASM)`,
    modelVersion: "schema-validation@2026.08",
    programId,
  });
  store.persist();

  return { issues: merged, blocked: summary.errors > 0, summary };
}
