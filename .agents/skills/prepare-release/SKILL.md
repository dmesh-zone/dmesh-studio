---
name: prepare-release
description: Prepare a release by running build, Playwright tests, and vulnerability checks locally, then bumping the major, minor, or patch version in frontend/package.json and updating RELEASE_NOTES.md.
---

# Prepare Release

Use this skill when the user asks to **"prepare release"** with a version bump (`major`, `minor`, or `patch`).

## 1. Run Local Verification First

Before bumping the version, run all checks locally so issues are caught before pushing to GitHub:

1. **Lint**:
   ```bash
   cd frontend && npm run lint
   ```
2. **Build**:
   ```bash
   cd frontend && npm run build
   ```
3. **Playwright E2E Tests**:
   ```bash
   cd frontend && npm run test:e2e -- --project=chromium
   ```
4. **Vulnerability Check**:
   ```bash
   cd frontend && npm audit --audit-level=high
   ```
   *(If `snyk` is available locally, also run `snyk test --severity-threshold=high --file=frontend/package.json`.)*

If any test fails or a high/critical vulnerability is found, **stop and report the failures** to the user before bumping the version.

## 2. Bump Version & Update Release Notes

1. Determine the bump type (`major`, `minor`, or `patch`) from the user's prompt. If not specified, ask the user.
2. Update `version` in `frontend/package.json` following Semantic Versioning (`MAJOR.MINOR.PATCH`).
3. Prepend a new release entry to `RELEASE_NOTES.md` matching the existing format:
   ```markdown
   ## 🚀 [vX.Y.Z] - YYYY-MM-DD

   ### ✨ New Features / 🐛 Bug Fixes & Improvements / 🔒 Security
   - ...
   ```
4. Summarize the check results and the new version for the user (do not commit or push unless explicitly asked).
