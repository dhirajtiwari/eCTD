id: gdn-fda-tcg-v40
title: FDA eCTD v4.0 Technical Conformance Guide
authority: FDA
version: "1.5"
effectiveDate: 2026-06-01
ctdSections: All, 1.2, 1.14.1, 2.5, 3.2.P.8, 5.3.5.1
sourceUrl: https://www.fda.gov/media/179700/download
kind: official-extract

===PAGE 1===
Electronic Common Technical Document (eCTD) v4.0 Technical Conformance Guide, June 2026, version 1.5. Technical specifications document incorporated by reference into Guidance for Industry Providing Regulatory Submissions in Electronic Format — Certain Human Pharmaceutical Product Applications and Related Submissions Using the eCTD Specifications. CDER and CBER.

===PAGE 6===
1.1 Background. This Guide provides specifications, recommendations, and general considerations on how to submit eCTD-based electronic submissions to CDER or CBER. It supplements the eCTD Guidance, which implements the electronic submission requirements of Section 745A(a) of the FD&C Act for certain INDs, NDAs, ANDAs, certain BLAs, and master files. eCTD v4.0 submissions meet the eCTD requirements defined in the eCTD guidance.

1.2 Purpose. Technical recommendations for the standardized electronic submission format of INDs, NDAs, ANDAs, BLAs, and master files. Contact CDER esub@fda.hhs.gov or CBER esubprep@fda.hhs.gov before submission for implementation questions.

1.4 Relationship to other documents. Companion to: ICH eCTD v4.0 Implementation Guide; ICH eCTD v4.0 Controlled Vocabulary Package; ICH Specification for Submission Format for eCTD; FDA eCTD v4.0 Module 1 Implementation Guide; FDA eCTD v4.0 Module 1 Controlled Vocabulary Package; FDA Study Data Technical Conformance Guide; Specifications for eCTD v4.0 Validation Criteria; eCTD v4.0 Comprehensive Table of Contents Headings and Hierarchy; Portable Document Format (PDF) Specifications.

===PAGE 7===
1.5.1 Single submission unit message. The eCTD v4.0 message, submissionunit.xml and submission content, contains all information necessary to submit a complete sequence to the FDA. The submissionunit.xml organizes both the ICH and Regional sequence content, including the study data that was previously submitted in a separate Study Tagging File xml. The previous eCTD backbone is replaced by a more dynamic message structure that relies heavily on code lists. Only the headings relevant to the sequence need to be submitted with submission contents.

===PAGE 8===
1.5.2 Context of Use. The Context of Use places documents under a CTD heading and associated keywords. The combination of the context of use and keywords create a context group under which one or more documents may be placed per ICH M4 Organization of the Common Technical Document.

1.5.3 Keywords. Keywords further define submission content under an eCTD section. They replace eCTD 3.2.2 attributes and valid values. Only one keyword of each keyword type should be provided on a heading (context of use). Display names greater than 512 characters will be truncated when displayed to reviewers. Sender-defined keywords should only be sent once for any application.

===PAGE 19===
3.1 Module 1. The subject matter for each document should be assigned to the lowest level of the hierarchy outlined in the FDA Comprehensive Table of Contents Headings and Hierarchy.

3.1.1 Cover letter and reviewer's guide. Cover letters should include: regulatory description of the submission including appropriate regulatory information and desired hyperlinks; technical description including approximate size; statement that the submission is virus free with software name, version, and company; a regulatory and technical point of contact including email. A reviewer's guide is beneficial with an original NDA, BLA, or combination product application. The reviewer's guide should be a high-level overview with hyperlinks, not a copy of the eCTD table of contents, preferring outline format, tables or lists, avoiding continuous narrative. Provide the reviewer's guide as a document separate from the cover letter in Section 1.2 with a descriptive document title.

===PAGE 20===
3.1.4 Labeling. Provide labeling history as a single PDF file summarizing labeling changes: complete list of labeling changes in the current submission and explanation; date of last approved labeling; history of all changes since last approved labeling; list of supplements pending approval that may affect labeling review. Each labeling sample (carton, container, package insert) should be an individual PDF file, include all panels if applicable, be provided in actual size, and reflect the actual color proposed for use.

===PAGE 24===
3.2 Module 2 — Summaries. For ANDAs, Bioequivalence Summary Tables should be provided in Section 2.7.1.

3.3 Module 3 — Quality. Lot distribution data for BLAs per Electronic Submission of Lot Distribution Reports. Key literature references should be individual PDF files in Section 3.3 with short meaningful document titles.

===PAGE 25===
3.3.3 Structured-Data Files. Include chemical structures of drug substances, drug products, impurities, starting materials, intermediates, metabolites, and leachables in Module 3 as Structure-Data Files (.sdf) using the v2000 connection table format when needed for the submission.

3.4 Module 4 — Nonclinical. Documents for Module 4 should be placed in the m4 folder. The subject matter for each document should be specific for the lowest level of the hierarchy in the Comprehensive Table of Contents Headings and Hierarchy. Typically a single document should be provided for each study report. If a document has been provided in a previous submission, provide only an eCTD document reference, do not resubmit. Additional information (audit information or a publication based on the study) should be a separate file rather than replacing the entire study report.

===PAGE 26===
3.5 Module 5 — Clinical. Documents for Module 5 should be placed in the m5 folder. Subject matter for each document should be specific for the lowest level of the hierarchy. Each document should be an individual PDF file (or appropriate file format for study data). Module 5 includes document type keywords from the eCTD v4.0 code lists required by the eCTD guidance.

===PAGE 27===
3.5.1 Tabular listing of all clinical studies should be a single PDF file in Section 5.2 with hyperlinks to referenced studies in m5.

3.5.2 Study reports. Typically a single document per study report. If multiple documents, confine each to a single item from the Comprehensive Table of Contents Headings and Hierarchy. Do not resubmit previously provided protocols; reference them. Additional information should be a separate file. Typically study reports should be provided according to FDA guidance for industry ICH E3 Structure and Content of Clinical Study Reports. Legacy reports already prepared as a single electronic document may use document type "legacy clinical study report" excluding CRFs and individual data listings.

===PAGE 28===
3.5.3 Case Report Forms. An individual subject's complete CRF should be a single PDF file. The subject's unique identifier should be used as the title of the document and the file name. Each CRF must have bookmarks as part of the comprehensive table of contents required under 21 CFR 314.50(b). Each CRF domain and study visit should be bookmarked. FDA does not use eCTD heading 5.3.7 for CRFs; documents should not be placed under this heading.
