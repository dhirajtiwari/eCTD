/**
 * Regional Module 1 backbones (v3.2.2) + v4.0 wrappers.
 * Demo-compatible with this platform's leaf model — not agency-certified.
 */
import type { PackageLeafFile, Program, Region } from "@/lib/types";
import { US_REGIONAL_DTD } from "@/lib/data/ectd-util-assets";
import { US_REGIONAL_RNG } from "@/lib/data/ectd-schemas";

export const REGIONAL_FOLDER: Record<Region, string> = {
  FDA: "us",
  EMA: "eu",
  PMDA: "jp",
  MHRA: "gb",
  HC: "ca",
  TGA: "au",
  Swissmedic: "ch",
};

export interface RegionalPayload {
  region: Region;
  folder: string;
  xmlPath: string;
  xml: string;
  dtdPath?: string;
  dtd?: string;
  rng?: string;
  schemaFile?: string;
  okCode: string;
  failCode: string;
  validate: boolean;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function m1Prefix(section: string): string {
  const parts = section.split(".");
  return parts.length >= 2 ? `${parts[0]}.${parts[1]}` : parts[0];
}

function leafXml(l: PackageLeafFile): string {
  return `      <leaf ID="leaf-${l.section.replace(/\./g, "-")}" operation="${l.lifecycle}" xlink:type="simple" xlink:href="../${l.file}" checksum-type="md5" checksum="${l.checksum}">
        <title>${escapeXml(l.title)}</title>
      </leaf>`;
}

function groupedHeadings(
  m1Leaves: PackageLeafFile[],
  map: Record<string, string>,
  fallback: string,
  order: string[]
): string {
  const grouped = new Map<string, PackageLeafFile[]>();
  for (const l of m1Leaves) {
    const el = map[m1Prefix(l.section)] ?? fallback;
    const arr = grouped.get(el) ?? [];
    arr.push(l);
    grouped.set(el, arr);
  }
  return order
    .filter((el) => grouped.has(el))
    .map((el) => {
      const inner = grouped.get(el)!.map(leafXml).join("\n");
      return `    <${el}>\n${inner}\n    </${el}>`;
    })
    .join("\n");
}

const LEAF_RNG = `
  <define name="leaf">
    <element name="leaf">
      <attribute name="ID"/>
      <attribute name="operation">
        <choice><value>new</value><value>replace</value><value>append</value><value>delete</value></choice>
      </attribute>
      <optional><attribute name="xlink:type"/></optional>
      <attribute name="xlink:href"/>
      <attribute name="checksum-type"><value>md5</value></attribute>
      <attribute name="checksum"/>
      <element name="title"><text/></element>
    </element>
  </define>`;

function headingChoice(names: string[]): string {
  return names
    .map(
      (n) =>
        `      <element name="${n}"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>`
    )
    .join("\n");
}

function regionalRng(opts: {
  prefix: string;
  ns: string;
  root: string;
  body: string;
}): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<grammar xmlns="http://relaxng.org/ns/structure/1.0"
         xmlns:${opts.prefix}="${opts.ns}"
         xmlns:xlink="http://www.w3.org/1999/xlink">
  <start>
    <element name="${opts.prefix}:${opts.root}">
      <optional><attribute name="dtd-version"/></optional>
${opts.body}
    </element>
  </start>
${LEAF_RNG}
</grammar>
`;
}

function regionalDtd(opts: {
  prefix: string;
  ns: string;
  root: string;
  children: string;
  extra: string;
}): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo ${opts.prefix} regional Module 1 DTD — not the agency master file. -->
<!ELEMENT ${opts.prefix}:${opts.root} (${opts.children})>
<!ATTLIST ${opts.prefix}:${opts.root}
    xmlns:${opts.prefix} CDATA #FIXED "${opts.ns}"
    xmlns:xlink        CDATA #FIXED "http://www.w3.org/1999/xlink"
    dtd-version        CDATA #IMPLIED>
${opts.extra}
<!ELEMENT leaf (title)>
<!ATTLIST leaf
    ID            ID    #REQUIRED
    operation     (new|append|replace|delete) #REQUIRED
    checksum      CDATA #REQUIRED
    checksum-type CDATA #REQUIRED
    xmlns:xlink   CDATA #FIXED "http://www.w3.org/1999/xlink"
    xlink:type    CDATA #FIXED "simple"
    xlink:href    CDATA #REQUIRED>
<!ELEMENT title (#PCDATA)>
`;
}

const FDA_HEADING_MAP: Record<string, string> = {
  "1.1": "m1-1-forms",
  "1.2": "m1-2-cover-letters",
  "1.3": "m1-3-administrative-information",
  "1.4": "m1-4-references",
  "1.14": "m1-14-labeling",
};
const FDA_ORDER = [
  "m1-1-forms",
  "m1-2-cover-letters",
  "m1-3-administrative-information",
  "m1-4-references",
  "m1-14-labeling",
  "m1-regional-other",
];

/** FDA regional Module 1 backbone (us-regional.xml). */
export function buildUsRegionalXml(
  program: Program,
  m1Leaves: PackageLeafFile[]
): string {
  const headingBlocks = groupedHeadings(
    m1Leaves,
    FDA_HEADING_MAP,
    "m1-regional-other",
    FDA_ORDER
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo FDA regional Module 1 backbone (not agency-certified) -->
<!DOCTYPE fda-regional:fda-regional SYSTEM "../util/dtd/us-regional.dtd">
<fda-regional:fda-regional xmlns:fda-regional="http://www.fda.gov/eCTD" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="3.3">
  <admin>
    <application-set>
      <application>
        <application-information>
          <application-number>${escapeXml(program.code)}</application-number>
        </application-information>
        <submission-set>
          <submission>
            <submission-information>
              <submission-type>original</submission-type>
              <sequence-number>${program.sequence}</sequence-number>
            </submission-information>
          </submission>
        </submission-set>
      </application>
    </application-set>
  </admin>
  <m1-regional>
${headingBlocks}
  </m1-regional>
</fda-regional:fda-regional>
`;
}

function euSubmissionType(program: Program): string {
  if (/variation/i.test(program.submissionType)) return "variation";
  if (/ind/i.test(program.submissionType)) return "ind";
  return "maa";
}

function buildEuRegionalXml(program: Program, m1Leaves: PackageLeafFile[]): string {
  const map: Record<string, string> = {
    "1.1": "m1-2-application-form",
    "1.2": "m1-0-cover",
    "1.14": "m1-3-product-info",
  };
  const headings = groupedHeadings(m1Leaves, map, "m1-eu-other", [
    "m1-0-cover",
    "m1-2-application-form",
    "m1-3-product-info",
    "m1-eu-other",
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo EU regional Module 1 backbone (not agency-certified) -->
<!DOCTYPE eu:eu-backbone SYSTEM "../util/dtd/eu-regional.dtd">
<eu:eu-backbone xmlns:eu="http://esubmission.ema.europa.eu/eCTD" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="3.0">
  <eu-envelope>
    <envelope country="emea">
      <identifier>${escapeXml(program.code)}-${escapeXml(program.sequence)}</identifier>
      <applicant>${escapeXml(program.owner)}</applicant>
      <submission-type>${euSubmissionType(program)}</submission-type>
      <submission>original</submission>
      <procedure-type>centralised</procedure-type>
    </envelope>
  </eu-envelope>
  <m1-eu>
${headings}
  </m1-eu>
</eu:eu-backbone>
`;
}

function buildJpRegionalXml(program: Program, m1Leaves: PackageLeafFile[]): string {
  const map: Record<string, string> = {
    "1.1": "m1-jp-forms",
    "1.2": "m1-jp-cover",
    "1.14": "m1-jp-labeling",
  };
  const headings = groupedHeadings(m1Leaves, map, "m1-jp-other", [
    "m1-jp-forms",
    "m1-jp-cover",
    "m1-jp-labeling",
    "m1-jp-other",
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo PMDA / Japan regional Module 1 backbone (not agency-certified) -->
<!DOCTYPE jp-regional:jp-regional SYSTEM "../util/dtd/jp-regional.dtd">
<jp-regional:jp-regional xmlns:jp-regional="http://www.pmda.go.jp/eCTD" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="1.0">
  <admin>
    <application-number>${escapeXml(program.code)}</application-number>
    <sequence-number>${escapeXml(program.sequence)}</sequence-number>
    <submission-type>${escapeXml(program.submissionType)}</submission-type>
  </admin>
  <m1-jp>
${headings}
  </m1-jp>
</jp-regional:jp-regional>
`;
}

function buildGbRegionalXml(program: Program, m1Leaves: PackageLeafFile[]): string {
  const map: Record<string, string> = {
    "1.1": "m1-gb-forms",
    "1.2": "m1-gb-cover",
    "1.14": "m1-gb-labeling",
  };
  const headings = groupedHeadings(m1Leaves, map, "m1-gb-other", [
    "m1-gb-forms",
    "m1-gb-cover",
    "m1-gb-labeling",
    "m1-gb-other",
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo MHRA UK Module 1 backbone (not EMA-equivalent; not agency-certified) -->
<!DOCTYPE gb:gb-backbone SYSTEM "../util/dtd/gb-regional.dtd">
<gb:gb-backbone xmlns:gb="http://www.gov.uk/mhra/eCTD" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="1.0">
  <uk-envelope>
    <identifier>${escapeXml(program.code)}-${escapeXml(program.sequence)}</identifier>
    <applicant>${escapeXml(program.owner)}</applicant>
    <submission-type>${/variation/i.test(program.submissionType) ? "variation" : "maa"}</submission-type>
  </uk-envelope>
  <m1-gb>
${headings}
  </m1-gb>
</gb:gb-backbone>
`;
}

function buildCaRegionalXml(program: Program, m1Leaves: PackageLeafFile[]): string {
  const map: Record<string, string> = {
    "1.1": "m1-ca-forms",
    "1.2": "m1-ca-cover",
    "1.14": "m1-ca-labeling",
  };
  const headings = groupedHeadings(m1Leaves, map, "m1-ca-other", [
    "m1-ca-forms",
    "m1-ca-cover",
    "m1-ca-labeling",
    "m1-ca-other",
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo Health Canada Module 1 backbone (not agency-certified) -->
<!DOCTYPE ca:ca-regional SYSTEM "../util/dtd/ca-regional.dtd">
<ca:ca-regional xmlns:ca="http://www.hc-sc.gc.ca/eCTD" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="1.0">
  <admin>
    <dossier-identifier>${escapeXml(program.code)}</dossier-identifier>
    <sequence-number>${escapeXml(program.sequence)}</sequence-number>
  </admin>
  <m1-ca>
${headings}
  </m1-ca>
</ca:ca-regional>
`;
}

function buildGenericRegionalXml(
  program: Program,
  m1Leaves: PackageLeafFile[],
  region: "TGA" | "Swissmedic"
): string {
  const prefix = region === "TGA" ? "au" : "ch";
  const ns =
    region === "TGA"
      ? "http://www.tga.gov.au/eCTD"
      : "http://www.swissmedic.ch/eCTD";
  const root = `${prefix}-regional`;
  const other = `m1-${prefix}-other`;
  const headings = groupedHeadings(m1Leaves, {}, other, [other]);
  const qname = `${prefix}:${root}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo ${region} Module 1 backbone (not agency-certified) -->
<!DOCTYPE ${qname} SYSTEM "../util/dtd/${prefix}-regional.dtd">
<${qname} xmlns:${prefix}="${ns}" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="1.0">
  <admin>
    <application-number>${escapeXml(program.code)}</application-number>
    <sequence-number>${escapeXml(program.sequence)}</sequence-number>
  </admin>
  <m1-regional>
${headings}
  </m1-regional>
</${qname}>
`;
}

function v4Wrapper(program: Program, region: Region): string {
  const folder = REGIONAL_FOLDER[region];
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Regional Module 1 for ${region} is carried in the RPS submission unit for eCTD v4.0 -->
<regional-m1-wrapper region="${region}" folder="${folder}" application="${escapeXml(program.code)}" sequence="${escapeXml(program.sequence)}"/>
`;
}

function euRng(): string {
  return regionalRng({
    prefix: "eu",
    ns: "http://esubmission.ema.europa.eu/eCTD",
    root: "eu-backbone",
    body: `      <element name="eu-envelope">
        <element name="envelope">
          <attribute name="country"/>
          <element name="identifier"><text/></element>
          <element name="applicant"><text/></element>
          <element name="submission-type"><text/></element>
          <element name="submission"><text/></element>
          <element name="procedure-type"><text/></element>
        </element>
      </element>
      <element name="m1-eu">
        <zeroOrMore>
          <choice>
${headingChoice(["m1-0-cover", "m1-2-application-form", "m1-3-product-info", "m1-eu-other"])}
          </choice>
        </zeroOrMore>
      </element>`,
  });
}

function jpRng(): string {
  return regionalRng({
    prefix: "jp-regional",
    ns: "http://www.pmda.go.jp/eCTD",
    root: "jp-regional",
    body: `      <element name="admin">
        <element name="application-number"><text/></element>
        <element name="sequence-number"><text/></element>
        <element name="submission-type"><text/></element>
      </element>
      <element name="m1-jp">
        <zeroOrMore>
          <choice>
${headingChoice(["m1-jp-forms", "m1-jp-cover", "m1-jp-labeling", "m1-jp-other"])}
          </choice>
        </zeroOrMore>
      </element>`,
  });
}

function gbRng(): string {
  return regionalRng({
    prefix: "gb",
    ns: "http://www.gov.uk/mhra/eCTD",
    root: "gb-backbone",
    body: `      <element name="uk-envelope">
        <element name="identifier"><text/></element>
        <element name="applicant"><text/></element>
        <element name="submission-type"><text/></element>
      </element>
      <element name="m1-gb">
        <zeroOrMore>
          <choice>
${headingChoice(["m1-gb-forms", "m1-gb-cover", "m1-gb-labeling", "m1-gb-other"])}
          </choice>
        </zeroOrMore>
      </element>`,
  });
}

function caRng(): string {
  return regionalRng({
    prefix: "ca",
    ns: "http://www.hc-sc.gc.ca/eCTD",
    root: "ca-regional",
    body: `      <element name="admin">
        <element name="dossier-identifier"><text/></element>
        <element name="sequence-number"><text/></element>
      </element>
      <element name="m1-ca">
        <zeroOrMore>
          <choice>
${headingChoice(["m1-ca-forms", "m1-ca-cover", "m1-ca-labeling", "m1-ca-other"])}
          </choice>
        </zeroOrMore>
      </element>`,
  });
}

function genericRng(prefix: string, ns: string, root: string, other: string): string {
  return regionalRng({
    prefix,
    ns,
    root,
    body: `      <element name="admin">
        <element name="application-number"><text/></element>
        <element name="sequence-number"><text/></element>
      </element>
      <element name="m1-regional">
        <zeroOrMore>
          <choice>
${headingChoice([other])}
          </choice>
        </zeroOrMore>
      </element>`,
  });
}

const EU_DTD = regionalDtd({
  prefix: "eu",
  ns: "http://esubmission.ema.europa.eu/eCTD",
  root: "eu-backbone",
  children: "eu-envelope, m1-eu",
  extra: `<!ELEMENT eu-envelope (envelope)>
<!ELEMENT envelope (identifier, applicant, submission-type, submission, procedure-type)>
<!ATTLIST envelope country CDATA #REQUIRED>
<!ELEMENT identifier (#PCDATA)>
<!ELEMENT applicant (#PCDATA)>
<!ELEMENT submission-type (#PCDATA)>
<!ELEMENT submission (#PCDATA)>
<!ELEMENT procedure-type (#PCDATA)>
<!ELEMENT m1-eu (m1-0-cover | m1-2-application-form | m1-3-product-info | m1-eu-other)*>
<!ELEMENT m1-0-cover (leaf)*>
<!ELEMENT m1-2-application-form (leaf)*>
<!ELEMENT m1-3-product-info (leaf)*>
<!ELEMENT m1-eu-other (leaf)*>
`,
});

const JP_DTD = regionalDtd({
  prefix: "jp-regional",
  ns: "http://www.pmda.go.jp/eCTD",
  root: "jp-regional",
  children: "admin, m1-jp",
  extra: `<!ELEMENT admin (application-number, sequence-number, submission-type)>
<!ELEMENT application-number (#PCDATA)>
<!ELEMENT sequence-number (#PCDATA)>
<!ELEMENT submission-type (#PCDATA)>
<!ELEMENT m1-jp (m1-jp-forms | m1-jp-cover | m1-jp-labeling | m1-jp-other)*>
<!ELEMENT m1-jp-forms (leaf)*>
<!ELEMENT m1-jp-cover (leaf)*>
<!ELEMENT m1-jp-labeling (leaf)*>
<!ELEMENT m1-jp-other (leaf)*>
`,
});

const GB_DTD = regionalDtd({
  prefix: "gb",
  ns: "http://www.gov.uk/mhra/eCTD",
  root: "gb-backbone",
  children: "uk-envelope, m1-gb",
  extra: `<!ELEMENT uk-envelope (identifier, applicant, submission-type)>
<!ELEMENT identifier (#PCDATA)>
<!ELEMENT applicant (#PCDATA)>
<!ELEMENT submission-type (#PCDATA)>
<!ELEMENT m1-gb (m1-gb-forms | m1-gb-cover | m1-gb-labeling | m1-gb-other)*>
<!ELEMENT m1-gb-forms (leaf)*>
<!ELEMENT m1-gb-cover (leaf)*>
<!ELEMENT m1-gb-labeling (leaf)*>
<!ELEMENT m1-gb-other (leaf)*>
`,
});

const CA_DTD = regionalDtd({
  prefix: "ca",
  ns: "http://www.hc-sc.gc.ca/eCTD",
  root: "ca-regional",
  children: "admin, m1-ca",
  extra: `<!ELEMENT admin (dossier-identifier, sequence-number)>
<!ELEMENT dossier-identifier (#PCDATA)>
<!ELEMENT sequence-number (#PCDATA)>
<!ELEMENT m1-ca (m1-ca-forms | m1-ca-cover | m1-ca-labeling | m1-ca-other)*>
<!ELEMENT m1-ca-forms (leaf)*>
<!ELEMENT m1-ca-cover (leaf)*>
<!ELEMENT m1-ca-labeling (leaf)*>
<!ELEMENT m1-ca-other (leaf)*>
`,
});

function genericDtd(prefix: string, ns: string, root: string, other: string): string {
  return regionalDtd({
    prefix,
    ns,
    root,
    children: "admin, m1-regional",
    extra: `<!ELEMENT admin (application-number, sequence-number)>
<!ELEMENT application-number (#PCDATA)>
<!ELEMENT sequence-number (#PCDATA)>
<!ELEMENT m1-regional (${other})*>
<!ELEMENT ${other} (leaf)*>
`,
  });
}

function xmlFileName(region: Region): string {
  switch (region) {
    case "FDA":
      return "us-regional.xml";
    case "EMA":
      return "eu-regional.xml";
    case "PMDA":
      return "jp-regional.xml";
    case "MHRA":
      return "gb-regional.xml";
    case "HC":
      return "ca-regional.xml";
    case "TGA":
      return "au-regional.xml";
    case "Swissmedic":
      return "ch-regional.xml";
  }
}

function v322Payload(
  region: Region,
  program: Program,
  m1Leaves: PackageLeafFile[]
): RegionalPayload {
  const folder = REGIONAL_FOLDER[region];
  const file = xmlFileName(region);
  const xmlPath = `${folder}/${file}`;
  switch (region) {
    case "FDA":
      return {
        region,
        folder,
        xmlPath,
        xml: buildUsRegionalXml(program, m1Leaves),
        dtdPath: "util/dtd/us-regional.dtd",
        dtd: US_REGIONAL_DTD,
        rng: US_REGIONAL_RNG,
        schemaFile: "us-regional.rng",
        okCode: "SCHEMA-REG-00",
        failCode: "SCHEMA-REG-01",
        validate: true,
      };
    case "EMA":
      return {
        region,
        folder,
        xmlPath,
        xml: buildEuRegionalXml(program, m1Leaves),
        dtdPath: "util/dtd/eu-regional.dtd",
        dtd: EU_DTD,
        rng: euRng(),
        schemaFile: "eu-regional.rng",
        okCode: "SCHEMA-EU-00",
        failCode: "SCHEMA-EU-01",
        validate: true,
      };
    case "PMDA":
      return {
        region,
        folder,
        xmlPath,
        xml: buildJpRegionalXml(program, m1Leaves),
        dtdPath: "util/dtd/jp-regional.dtd",
        dtd: JP_DTD,
        rng: jpRng(),
        schemaFile: "jp-regional.rng",
        okCode: "SCHEMA-JP-00",
        failCode: "SCHEMA-JP-01",
        validate: true,
      };
    case "MHRA":
      return {
        region,
        folder,
        xmlPath,
        xml: buildGbRegionalXml(program, m1Leaves),
        dtdPath: "util/dtd/gb-regional.dtd",
        dtd: GB_DTD,
        rng: gbRng(),
        schemaFile: "gb-regional.rng",
        okCode: "SCHEMA-GB-00",
        failCode: "SCHEMA-GB-01",
        validate: true,
      };
    case "HC":
      return {
        region,
        folder,
        xmlPath,
        xml: buildCaRegionalXml(program, m1Leaves),
        dtdPath: "util/dtd/ca-regional.dtd",
        dtd: CA_DTD,
        rng: caRng(),
        schemaFile: "ca-regional.rng",
        okCode: "SCHEMA-CA-00",
        failCode: "SCHEMA-CA-01",
        validate: true,
      };
    case "TGA":
      return {
        region,
        folder,
        xmlPath,
        xml: buildGenericRegionalXml(program, m1Leaves, "TGA"),
        dtdPath: "util/dtd/au-regional.dtd",
        dtd: genericDtd("au", "http://www.tga.gov.au/eCTD", "au-regional", "m1-au-other"),
        rng: genericRng("au", "http://www.tga.gov.au/eCTD", "au-regional", "m1-au-other"),
        schemaFile: "au-regional.rng",
        okCode: "SCHEMA-AU-00",
        failCode: "SCHEMA-AU-01",
        validate: true,
      };
    case "Swissmedic":
      return {
        region,
        folder,
        xmlPath,
        xml: buildGenericRegionalXml(program, m1Leaves, "Swissmedic"),
        dtdPath: "util/dtd/ch-regional.dtd",
        dtd: genericDtd("ch", "http://www.swissmedic.ch/eCTD", "ch-regional", "m1-ch-other"),
        rng: genericRng("ch", "http://www.swissmedic.ch/eCTD", "ch-regional", "m1-ch-other"),
        schemaFile: "ch-regional.rng",
        okCode: "SCHEMA-CH-00",
        failCode: "SCHEMA-CH-01",
        validate: true,
      };
  }
}

/** Regional Module 1 files to ship for this program. */
export function regionalPayloads(
  program: Program,
  m1Leaves: PackageLeafFile[]
): RegionalPayload[] {
  const unique = [...new Set(program.regions)];
  if (program.ectdVersion === "4.0") {
    return unique.map((region) => {
      const folder = REGIONAL_FOLDER[region];
      return {
        region,
        folder,
        xmlPath: `${folder}/${xmlFileName(region)}`,
        xml: v4Wrapper(program, region),
        okCode: "SCHEMA-REG-00",
        failCode: "SCHEMA-REG-01",
        validate: false,
      };
    });
  }
  return unique.map((region) => v322Payload(region, program, m1Leaves));
}
