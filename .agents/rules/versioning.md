# Versioning & Release Rules

- **Semantic Versioning (SemVer)**: All releases follow `MAJOR.MINOR.PATCH` versioning:
  - **MAJOR**: Breaking changes to schemas, configuration, or core behavior.
  - **MINOR**: New features or non-breaking enhancements.
  - **PATCH**: Bug fixes, dependency/security updates, and minor improvements.
- **Package Version**: `frontend/package.json` (`"version"`) is the single source of truth for the application version and is dynamically displayed at the bottom-left of the Data Mesh view.
- **Release Notes**: Every version bump must be accompanied by a corresponding entry at the top of `RELEASE_NOTES.md` (`## 🚀 [vX.Y.Z] - YYYY-MM-DD`).
- **Pre-Release Verification**: Use the `prepare-release` skill before bumping/releasing to run `npm run build`, `npm run test:e2e -- --project=chromium`, and `npm audit --audit-level=high` locally.
