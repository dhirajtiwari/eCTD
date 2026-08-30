# Official eCTD schema drop-in

If these files exist, schema validation uses them instead of the demo RelaxNG/XSD bundled in `src/lib/data/ectd-schemas.ts`.

```
data/schemas/v4/rps-submissionunit.xsd     # ICH eCTD v4.0 / HL7 RPS message schema
data/schemas/v322/ectd.rng                 # ICH eCTD v3.2.2 backbone (RelaxNG or convert from DTD)
data/schemas/regional/us-regional.rng      # FDA regional Module 1
```

Obtain the packages from:

- ICH eCTD v4.0 Step 4: https://www.ich.org/page/ich-electronic-common-technical-document-ectd-v40
- FDA Submission Standards (v4.0 + Regional M1): https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v40-and-regional-m1

Do not commit licensed ICH schema zips unless your org permits it. The demo schemas remain the fallback so CI still runs.
