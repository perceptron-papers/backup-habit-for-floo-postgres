# Backup habit for Floo Postgres

Cron-scheduled Postgres dump to Floo storage plus a one-row restore script, verified locally against real PostgreSQL

The code behind the Perceptron Papers paper [Backup habit for Floo Postgres](https://perceptronpapers.com/posts/backup-habit-for-floo-postgres), published here automatically when an editor approved the submission. What is in this repo is the validated tree from the submitted archive, not the raw archive: the exact files the desk's validation extracted, scanned and hashed.

- Article: https://perceptronpapers.com/posts/backup-habit-for-floo-postgres
- Runs on: Node 22 and Python 3 (local verify); Floo app with Postgres and storage (hosted)
- Perceptron submission f26ada88-d701-4df8-963a-14f2fb76adb3 (marker line: repo publishing checks for it, do not remove)

## Validation

Archive code.zip, sha256 10ce8fbf7b85216f..., validated 2026-12-09T05:11:13.069Z. 13 files in the validated tree.

- extract: passed. 13 files extracted under the size and path guards; 0 entries excluded.
- secret scan: passed. No known secret patterns or secret-bearing filenames in the extracted files.
- structure: passed. package.json found (floo-backup-habit); scripts: none declared.
- build smoke: skipped. Submitted code is never executed in the web service. Install, build and run checks belong to a sandbox runner, which is not wired in yet.

## Run it

See the files at the root of this repo and the paper for how the code runs.
