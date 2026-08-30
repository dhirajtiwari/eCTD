id: gdn-fda-745a-r8
title: FDA 745A(a) eCTD guidance — Providing Regulatory Submissions in Electronic Format (Revision 8)
authority: FDA
version: "Revision 8"
effectiveDate: 2024-09-01
ctdSections: 1.2
sourceUrl: https://www.fda.gov/media/135373/download
kind: official-extract

===PAGE 1===
WORKING EXTRACT of FDA Guidance for Industry, September 2024, Revision 8. Official PDF: data/guidance/fda-745a-ectd-specifications-r8.pdf. This guidance implements 21 U.S.C. 379k-1 / FD&C Act 745A(a) for NDAs, ANDAs, certain BLAs, and commercial INDs to CDER/CBER. Insofar as it specifies electronic format, it has binding effect. Technical specifications are separate documents and are updated periodically — use the current list on the FDA eCTD web page, not a frozen copy of this PDF.

As of 5 May 2017, NDA/ANDA/BLA content specified here must be submitted electronically in eCTD format unless exempted or waived. Commercial INDs and master files other than Type III DMFs: 5 May 2018. Subsequent amendments, supplements, and reports to those applications must also be eCTD even if the original was paper. Submissions not in a format FDA can process, review, and archive will not be filed or received.

===PAGE 2===
III.F / III.I File formats. Files must adhere to Specifications for File Format Types Using eCTD Specifications. PDFs must adhere to FDA Portable Document Format Specifications. Check the eCTD Submission Standards tables for the version whose Support Begins date covers the sequence.

III.H Structure. Granularity must follow ICH M4 unless ICH M2 Q&A says otherwise. Follow FDA Comprehensive Table of Contents Headings and Hierarchy. Folder/file names: letters, numbers, hyphens, underscores only; path length ≤ 150 characters; no empty folders. v3.2.2 sequence folders are 4-digit zero-padded; v4.0 uses whole numbers without leading zeros. v3.2.2 backbone is index.xml with MD5; v4.0 backbone is submissionunit.xml with SHA-256.

III.J Document life cycle. If a document replaces one previously submitted in the same application, use replace (v3.2.2) or replacementOf (v4.0). Do not mark a replacement as new. To remove a file use delete (v3.2.2) or suspended status (v4.0).

III.L Datasets only in modules 3–5. v3.2.2 study information requires an STF; v4.0 requires Study Id / Study Title keywords.

III.M Transmissions ≤ 10 GB must use FDA ESG. III.N Use fillable FDA forms with electronic signatures — scanned Form 356h/1571 images are not accepted. III.P Receipt date is assigned only after technical validation.
