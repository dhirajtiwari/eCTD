/**
 * Authored schemas used to validate generated backbones with libxml2 (WASM).
 *
 * These are ICH-compatible schemas whose content model matches the backbones
 * this platform emits. They are NOT the agency-issued schema packages — a real
 * gateway submission must validate against the official ICH/FDA/EU schema set.
 */

/** XSD for the eCTD v4.0 (HL7 RPS-style) submission.xml this platform generates. */
export const RPS_SUBMISSIONUNIT_XSD = `<?xml version="1.0" encoding="UTF-8"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"
           xmlns="urn:hl7-org:v3"
           targetNamespace="urn:hl7-org:v3"
           elementFormDefault="qualified">

  <xs:element name="id">
    <xs:complexType>
      <xs:attribute name="root" type="xs:string" use="required"/>
      <xs:attribute name="extension" type="xs:string"/>
    </xs:complexType>
  </xs:element>

  <xs:element name="code">
    <xs:complexType>
      <xs:attribute name="code" type="xs:string" use="required"/>
      <xs:attribute name="codeSystem" type="xs:string"/>
      <xs:attribute name="displayName" type="xs:string"/>
    </xs:complexType>
  </xs:element>

  <xs:element name="statusCode">
    <xs:complexType>
      <xs:attribute name="code" type="xs:string" use="required"/>
    </xs:complexType>
  </xs:element>

  <xs:element name="submissionUnit">
    <xs:complexType>
      <xs:sequence>
        <xs:element ref="id"/>
        <xs:element ref="code"/>
        <xs:element name="title" type="xs:string"/>
        <xs:element ref="statusCode"/>
        <xs:element name="effectiveTime" minOccurs="0">
          <xs:complexType>
            <xs:attribute name="value" type="xs:string" use="required"/>
          </xs:complexType>
        </xs:element>
        <xs:element name="componentOf">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="submission">
                <xs:complexType>
                  <xs:sequence>
                    <xs:element ref="id"/>
                    <xs:element ref="code"/>
                    <xs:element name="sequenceNumber">
                      <xs:complexType>
                        <xs:attribute name="value" type="xs:string" use="required"/>
                      </xs:complexType>
                    </xs:element>
                  </xs:sequence>
                </xs:complexType>
              </xs:element>
            </xs:sequence>
          </xs:complexType>
        </xs:element>
        <xs:element name="component" maxOccurs="unbounded">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="priorityNumber" minOccurs="0">
                <xs:complexType>
                  <xs:attribute name="value" type="xs:string" use="required"/>
                </xs:complexType>
              </xs:element>
              <xs:element name="contextOfUse" minOccurs="0">
                <xs:complexType>
                  <xs:sequence>
                    <xs:element ref="id"/>
                    <xs:element ref="code"/>
                    <xs:element ref="statusCode"/>
                    <xs:element name="derivedFrom" minOccurs="0">
                      <xs:complexType>
                        <xs:sequence>
                          <xs:element name="documentReference">
                            <xs:complexType>
                              <xs:sequence>
                                <xs:element ref="id"/>
                              </xs:sequence>
                            </xs:complexType>
                          </xs:element>
                        </xs:sequence>
                        <xs:attribute name="typeCode" type="xs:string"/>
                      </xs:complexType>
                    </xs:element>
                  </xs:sequence>
                </xs:complexType>
              </xs:element>
              <xs:element name="document" minOccurs="0">
                <xs:complexType>
                  <xs:sequence>
                    <xs:element ref="id"/>
                    <xs:element name="title" type="xs:string"/>
                    <xs:element name="text">
                      <xs:complexType>
                        <xs:sequence>
                          <xs:element name="reference">
                            <xs:complexType>
                              <xs:attribute name="value" type="xs:string" use="required"/>
                            </xs:complexType>
                          </xs:element>
                          <xs:element name="integrityCheck" type="xs:string"/>
                        </xs:sequence>
                        <xs:attribute name="integrityCheckAlgorithm" type="xs:string" use="required"/>
                        <xs:attribute name="mediaType" type="xs:string"/>
                      </xs:complexType>
                    </xs:element>
                  </xs:sequence>
                </xs:complexType>
              </xs:element>
            </xs:sequence>
          </xs:complexType>
        </xs:element>
      </xs:sequence>
    </xs:complexType>
  </xs:element>
</xs:schema>
`;

/**
 * RelaxNG grammar for the eCTD v3.2.2 index.xml this platform generates.
 * RelaxNG (not XSD) is used because the ICH backbone mixes a namespaced root
 * with no-namespace module/leaf elements, which RelaxNG models cleanly.
 * Enforces module containers, required leaf attributes, the operation enum,
 * and md5 checksum-type.
 */
export const ECTD_V322_RNG = `<?xml version="1.0" encoding="UTF-8"?>
<grammar xmlns="http://relaxng.org/ns/structure/1.0"
         xmlns:ectd="http://www.ich.org/ectd"
         xmlns:xlink="http://www.w3.org/1999/xlink">
  <start>
    <element name="ectd:ectd">
      <optional><attribute name="dtd-version"/></optional>
      <zeroOrMore><ref name="anyModule"/></zeroOrMore>
    </element>
  </start>
  <define name="anyModule">
    <choice>
      <element name="m1-administrative-information-and-prescribing-information"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m2-common-technical-document-summaries"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m3-quality"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m4-nonclinical-study-reports"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m5-clinical-study-reports"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
    </choice>
  </define>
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
  </define>
</grammar>
`;

/**
 * RelaxNG grammar for the FDA regional Module 1 backbone (us-regional.xml).
 * Enforces the fda-regional root, admin application/submission block, and
 * M1 heading containers with md5 leaves.
 */
export const US_REGIONAL_RNG = `<?xml version="1.0" encoding="UTF-8"?>
<grammar xmlns="http://relaxng.org/ns/structure/1.0"
         xmlns:fda-regional="http://www.fda.gov/eCTD"
         xmlns:xlink="http://www.w3.org/1999/xlink">
  <start>
    <element name="fda-regional:fda-regional">
      <optional><attribute name="dtd-version"/></optional>
      <optional><ref name="admin"/></optional>
      <element name="m1-regional">
        <zeroOrMore><ref name="m1heading"/></zeroOrMore>
      </element>
    </element>
  </start>
  <define name="admin">
    <element name="admin">
      <element name="application-set">
        <element name="application">
          <element name="application-information">
            <element name="application-number"><text/></element>
          </element>
          <element name="submission-set">
            <element name="submission">
              <element name="submission-information">
                <element name="submission-type"><text/></element>
                <optional><element name="sequence-number"><text/></element></optional>
              </element>
            </element>
          </element>
        </element>
      </element>
    </element>
  </define>
  <define name="m1heading">
    <choice>
      <element name="m1-1-forms"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m1-2-cover-letters"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m1-3-administrative-information"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m1-4-references"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m1-14-labeling"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
      <element name="m1-regional-other"><zeroOrMore><ref name="leaf"/></zeroOrMore></element>
    </choice>
  </define>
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
  </define>
</grammar>
`;
