/**
 * eCTD util/ payload assets bundled into generated packages.
 *
 * The v3.2.2 backbone declares a DOCTYPE (util/dtd/ich-ectd-3-2.dtd) and an
 * xml-stylesheet (util/style/ectd-2-0.xsl). Real eCTD packages must ship those
 * referenced files or validators raise "referenced file not found" findings.
 *
 * These are demo-compatible copies whose content model matches the index.xml
 * this platform generates. They are not the byte-identical ICH master files.
 */

/** ICH eCTD v3.2 backbone DTD (demo-compatible with generated index.xml). */
export const ICH_ECTD_3_2_DTD = `<?xml version="1.0" encoding="UTF-8"?>
<!--
  ICH eCTD Specification v3.2 backbone DTD (ich-ectd-3-2.dtd)
  Demo-compatible copy bundled by Aether eCTD. The content model matches the
  index.xml this platform generates. Not the byte-identical ICH master file.
-->
<!ELEMENT ectd:ectd (m1-administrative-information-and-prescribing-information?,
                     m2-common-technical-document-summaries?,
                     m3-quality?,
                     m4-nonclinical-study-reports?,
                     m5-clinical-study-reports?,
                     leaf*, node-extension*)>
<!ATTLIST ectd:ectd
    xmlns:ectd  CDATA #FIXED "http://www.ich.org/ectd"
    xmlns:xlink CDATA #FIXED "http://www.w3.org/1999/xlink"
    dtd-version CDATA #FIXED "3.2">

<!ELEMENT m1-administrative-information-and-prescribing-information (leaf | node-extension)*>
<!ELEMENT m2-common-technical-document-summaries (leaf | node-extension)*>
<!ELEMENT m3-quality (leaf | node-extension)*>
<!ELEMENT m4-nonclinical-study-reports (leaf | node-extension)*>
<!ELEMENT m5-clinical-study-reports (leaf | node-extension)*>

<!ELEMENT node-extension (title, (leaf | node-extension)*)>
<!ATTLIST node-extension
    ID ID #IMPLIED>

<!ELEMENT leaf (title, link-text?, xref*)>
<!ATTLIST leaf
    ID                  ID    #REQUIRED
    operation           (new|append|replace|delete) #REQUIRED
    application-version CDATA #IMPLIED
    version             CDATA #IMPLIED
    modified-file       CDATA #IMPLIED
    checksum            CDATA #REQUIRED
    checksum-type       CDATA #REQUIRED
    keywords            CDATA #IMPLIED
    font-library        CDATA #IMPLIED
    xml:lang            CDATA #IMPLIED
    xmlns:xlink         CDATA #FIXED "http://www.w3.org/1999/xlink"
    xlink:type          CDATA #FIXED "simple"
    xlink:role          CDATA #IMPLIED
    xlink:href          CDATA #REQUIRED>

<!ELEMENT title (#PCDATA)>
<!ELEMENT link-text (#PCDATA)>
<!ELEMENT xref EMPTY>
<!ATTLIST xref
    xmlns:xlink CDATA #FIXED "http://www.w3.org/1999/xlink"
    xlink:type  CDATA #FIXED "simple"
    xlink:href  CDATA #REQUIRED>
`;

/** Backbone rendering stylesheet referenced by the index.xml processing instruction. */
export const ECTD_2_0_XSL = `<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:ectd="http://www.ich.org/ectd"
    xmlns:xlink="http://www.w3.org/1999/xlink">
  <xsl:output method="html" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/ectd:ectd">
    <html>
      <head><title>eCTD backbone table of contents</title></head>
      <body>
        <h1>eCTD Table of Contents (dtd-version <xsl:value-of select="@dtd-version"/>)</h1>
        <xsl:for-each select="*[starts-with(local-name(), 'm')]">
          <h2><xsl:value-of select="local-name()"/></h2>
          <ul>
            <xsl:for-each select=".//leaf">
              <li>
                <a href="{@xlink:href}"><xsl:value-of select="title"/></a>
                <xsl:text> [</xsl:text><xsl:value-of select="@operation"/><xsl:text>]</xsl:text>
              </li>
            </xsl:for-each>
          </ul>
        </xsl:for-each>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
`;

/** README explaining the util/ payload and its demo status. */
export const UTIL_README = `Aether eCTD util/ payload
=========================

dtd/ich-ectd-3-2.dtd    Backbone DTD referenced by index.xml (v3.2.2).
dtd/us-regional.dtd     FDA regional Module 1 DTD (us/us-regional.xml).
dtd/eu-regional.dtd     EU Module 1 DTD (eu/eu-regional.xml).
dtd/jp-regional.dtd     PMDA Japan Module 1 DTD (jp/jp-regional.xml).
dtd/gb-regional.dtd     MHRA UK Module 1 DTD (gb/gb-regional.xml).
dtd/ca-regional.dtd     Health Canada Module 1 DTD (ca/ca-regional.xml).
dtd/au-regional.dtd     TGA Module 1 DTD (au/au-regional.xml).
dtd/ch-regional.dtd     Swissmedic Module 1 DTD (ch/ch-regional.xml).
style/ectd-2-0.xsl      Stylesheet referenced by the index.xml xml-stylesheet PI.

For eCTD v4.0 (RPS) the submission.xml validates against the ICH eCTD v4.0
message schema package (HL7 RPS R2 + regional). Full XSD schemas are distributed
by ICH/agencies and are not bundled here; submission.xml carries the message
structure and controlled-vocabulary coded elements.

These reference files are demo-compatible with the generated backbone. Replace
with the agency-issued DTD/schema set before a real gateway submission.
`;

/** FDA regional Module 1 DTD (demo-compatible with generated us-regional.xml). */
export const US_REGIONAL_DTD = `<?xml version="1.0" encoding="UTF-8"?>
<!--
  FDA Regional eCTD Module 1 DTD (us-regional.dtd)
  Demo-compatible copy bundled by Aether eCTD. Content model matches the
  us-regional.xml this platform generates. Not the byte-identical FDA master file.
-->
<!ELEMENT fda-regional:fda-regional (admin?, m1-regional)>
<!ATTLIST fda-regional:fda-regional
    xmlns:fda-regional CDATA #FIXED "http://www.fda.gov/eCTD"
    xmlns:xlink        CDATA #FIXED "http://www.w3.org/1999/xlink"
    dtd-version        CDATA #IMPLIED>

<!ELEMENT admin (application-set)>
<!ELEMENT application-set (application)>
<!ELEMENT application (application-information, submission-set)>
<!ELEMENT application-information (application-number)>
<!ELEMENT application-number (#PCDATA)>
<!ELEMENT submission-set (submission)>
<!ELEMENT submission (submission-information)>
<!ELEMENT submission-information (submission-type, sequence-number?)>
<!ELEMENT submission-type (#PCDATA)>
<!ELEMENT sequence-number (#PCDATA)>

<!ELEMENT m1-regional (m1-1-forms | m1-2-cover-letters | m1-3-administrative-information | m1-4-references | m1-14-labeling | m1-regional-other)*>
<!ELEMENT m1-1-forms (leaf | node-extension)*>
<!ELEMENT m1-2-cover-letters (leaf | node-extension)*>
<!ELEMENT m1-3-administrative-information (leaf | node-extension)*>
<!ELEMENT m1-4-references (leaf | node-extension)*>
<!ELEMENT m1-14-labeling (leaf | node-extension)*>
<!ELEMENT m1-regional-other (leaf | node-extension)*>

<!ELEMENT node-extension (title, (leaf | node-extension)*)>
<!ATTLIST node-extension ID ID #IMPLIED>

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
