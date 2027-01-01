# Linting Rules

- **Command**: Run `cd frontend && npm run lint` (`eslint .`) to verify TypeScript and React code quality.
- **Configuration**: Defined in `frontend/eslint.config.js` extending `@eslint/js` recommended, `typescript-eslint` recommended, and `eslint-plugin-react-hooks` recommended.
- **Key Rules**:
  - `@typescript-eslint/no-unused-vars`: `error` (variables matching `^[A-Z_]` and arguments matching `^_` are ignored).
  - `react-refresh/only-export-components`: `warn` (`allowConstantExport: true`).
  - `@typescript-eslint/no-explicit-any` and `@typescript-eslint/ban-ts-comment`: `off`.
