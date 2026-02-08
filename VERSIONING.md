# Versioning Rules (Dev & Release)

This file is intended for any AI/skill that prepares commits.

## Format
- Dev builds: `0.3.X-devMMDD`
- Release builds: `0.3.X-releaseMMDD`
- Display in UI as `v{version}` (prefix `v` is display-only, **not** stored in `package.json`).

## Increment Rules
- Start current line at `0.3.0-dev0207` (Feb 7, 2026).
- Each **dev** commit increments patch by 1:
  - `0.3.0-dev0207` → `0.3.1-dev0207` → `0.3.2-dev.0207` … `0.3.9-dev0207`
- After `.9`, bump minor and reset patch:
  - `0.3.9-dev0207` → `0.4.0-dev0207`
- **Release** tags follow the same numeric version, but replace `dev` with `release`:
  - Example: `0.3.0-release0207`

## Where To Update
Every commit that changes version must update:
1. `package.json`
2. `package-lock.json` (top-level `version` and `packages[""].version`)
3. `RELEASES.json` (add or update the latest entry at the top)

## Date Tag (MMDD)
- Use current date in **MMDD** (e.g., Feb 7 → `0207`).
- If commit happens on a new day, update the date segment.

## Notes (RELEASES.json)
- Keep summary concise (1 sentence).
- Add 1–3 bullet notes only for meaningful changes.
