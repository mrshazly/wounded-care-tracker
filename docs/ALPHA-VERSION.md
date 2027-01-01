# Alpha version rollback

Mostafa named the live version before the 2027-01-01 mockup port the **Alpha version**.
When he says "alpha version", roll back to it.

- Alpha live commit: 607d0d3b77d47ab87e81248859e9978e38806ae2
- Alpha live index sha256: a77a2ed3b8e78f3eae04f646fdb35012d43584198b90d806c554326bed4b177f
- Rollback branch: `alpha-version` (hosting + firestore.rules = Alpha; created at cb0b1fa, whose live files are unchanged from Alpha)
- Private data backup: mrshazly/wfh-wounds-backup `alpha-version-2027-01-01/` (29 files, checksums verified, 6 patients / 1 doctor / 1 center, commit 955cf37)
- Rollback: deploy hosting + firestore.rules from `alpha-version` branch / backup config. Restore Firestore/Auth data from the private backup only if Mostafa asks.
