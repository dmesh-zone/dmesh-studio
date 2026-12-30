# 📓 Release Notes

All notable changes to **DMesh Studio** will be documented in this file.

---

## 🚀 [v0.9.0] - 2026-12-30

### ✨ New Features & Performance
- **Env-Scoped Loading:** Added `dataMeshOperationalDataEnvQueryParam` support in `Flow.tsx` to fetch only the active environment when configured.
- **In-Flight Request Deduplication:** Added promise deduplication in `OperationalData.ts` for `getConfig()` and `getDataMeshOperations()` to prevent duplicate fetches on React StrictMode / concurrent mounts.
- **Data Contract Search & Pagination:** Added `filterContractSchema` (`contractSchemaSearch.ts`) and a contract-level search box in `Flow.tsx` that filters columns in `DataContractNode.tsx` (hiding non-matching columns and highlighting matches), plus 10-property pagination (`Show N more...` / `Show less`) and `/schema/{schema.name}` URL support.
- **Data Product Table Filter & Pagination:** Added a table filter in `/dataproduct` view (`Flow.tsx` + `DataProductDetailNode.tsx`) that hides non-matching tables, highlights matches in light yellow, and paginates output-port tables at 10 items (`Show N more...` / `Show less`).

### 🐛 Bug Fixes
- **Data Mesh Lineage:** Fixed `DataProductVisual.tsx` reading consumer tier from `consumerNode.type` instead of `consumerProps.type`.
- **Data Product Detail:** Wrapped `description.purpose` text inside `DataProductDetailNode.tsx` (`maxWidth: 380px`) to prevent overlapping neighboring nodes.

---

## 🚀 [v0.8.0] - 2026-12-22

### ✨ New Features & Performance
- **Performance:** Added Web Worker parsing (`dataParser.worker.ts`) with a `JSON.parse` fast-path, IndexedDB dataset caching (`operationalDataCache.ts`) keyed by `ETag`/`Last-Modified`/`Content-Length`, and `O(1)` `Map` lookups in `Flow.tsx`.
- **Data Product & Contract Views:** Auto-sized `DataProductDetailNode` horizontally, replaced the `"Data Contract"` pill with a compact document icon, moved the `DataContractNode` document icon to the top right, filtered `/contract` view to the selected output port's table, and hid the **Examples** pill when no examples exist.

---

## 🚀 [v0.7.0] - 2026-12-13

### ✨ New Features & Testing
- **Playwright E2E Suite:** Added end-to-end browser tests (`default-view.spec.ts`, `data-product-detail.spec.ts`, `data-contract-navigation.spec.ts`, `navigation-pages.spec.ts`) and GitHub Actions workflow (`.github/workflows/playwright.yml`).
- **Test Mode Override:** Added `#test` mode and `localStorage` override for `defaultDataMeshOperationalDataUrl` with a bottom-center React Flow warning banner.

### 🔒 Security & Code Quality
- **Dependencies:** Resolved 12 `npm audit` vulnerabilities via `npm audit fix` (0 vulnerabilities remaining).
- **Linting:** Fixed all ESLint errors across `App.tsx`, `Flow.tsx`, `SettingsView.tsx`, `ArchitectureFitnessDashboard.tsx`, `DataProductTabular.tsx`, and `EnvironmentSelectorWidget.tsx`.

---

## 🚀 [v0.6.2] - 2026-12-05

### 🔒 Security
- **Dependencies:** Upgraded `react-router-dom` from `7.18.3` to `7.18.5` to address Snyk security vulnerabilities (`SNYK-JS-REACTROUTER-23184458` and `SNYK-JS-REACTROUTER-23184471`).

---

## 🚀 [v0.6.1] - 2026-10-06

### 🐛 Bug Fixes & Improvements
- **Data Products:** Fixed an issue where the data products tabular view failed to toggle between ascending and descending sort orders when clicking on a column header.

---

## 🚀 [v0.6.0] - 2026-10-04

### ✨ New Features
- **Navigation Customization:** Added a new "Pages" section in Settings allowing users to show or hide pages in the navigation menu. 
- **Configuration:** Introduced `showByDefault` property in `config.yaml` to govern initial page visibility.
- **Icons:** Added Atlassian Confluence SVG icon support.

### 🐛 Bug Fixes & Improvements
- **UI/UX:** Redesigned the settings toggle switch to conform with Material Design 3 specifications.
- **UI/UX:** Fixed an issue where the Environment Selector widget was not rendering correctly in dark theme.
- **Storage:** Standardized all local storage keys across the platform to follow the `dmesh-*` naming convention.
- **Architecture Fitness:** Improved validation logic for `dataUsageAgreements` to only trigger errors if the array is present but its child elements are non-conformant.

---

## 🚀 [v0.5.1] - 2026-09-30

### 🐛 Bug Fixes & Improvements
- **Architecture Fitness Dashboard:** Fixed an issue where the dashboard was improperly validating Data Contracts against dynamically inherited properties (like `domain`) instead of their raw, underlying YAML specification.
- **Architecture Fitness Dashboard:** Fixed a bug in the summary page logic where domain failing rules were not being counted and aggregated correctly.
---

## 🚀 [v0.5.0] - 2026-09-29

### 📝 Schema & Validation Standards
- **API Version Upgrades:** Bumped standard version requirements across the platform. Data Products are now validated against `apiVersion: v1.1.0` (ODPS) and Data Contracts against `apiVersion: v3.2.0` (ODCS).
- **Schema Migration:** Replaced the deprecated `dataProductTier` property with the standard `type` property globally across all YAML specifications and Mermaid architectural diagrams.
- **Field Deprecation:** Removed the deprecated `.dataProduct` property from all Data Contract schemas.
- **Architecture Fitness Tests:** Introduced the Architecture Fitness dashboard and associated rules to strictly Data Product and Data Contract architecture expectations.

---

## 🚀 [v0.4.0] - 2026-09-19

### ✨ Highlights
- **Responsive Layout Engine Upgrade:** The Data Mesh top-bar layout has been entirely refactored to implement a fully fluid, flexbox-based wrapping system. Selectors, search widgets, and observability controls now elegantly and intelligently wrap to a new line on smaller screens without abruptly breaking the layout structure. 
- **Typography Engine Enhancements:** Added robust support for fully isolated font configurations. Administrators can now map completely distinct font-families (or specific custom `.otf`/`.woff` weights) exclusively for headings via the `--font-family-heading` CSS variable, entirely decoupled from the application's base text font.
- **Stateful URL Navigation:** Selectors and filters (like domain, environment, and search queries) are now intelligently tracked as URL query/option parameters (`?env=X&search=Y`) rather than rigid path parameters. These parameters are dynamically scoped and will only appear on pages where those specific selectors actually apply.
- **Component Standardization:** Formally migrated hardcoded filtering logic inside the Data Mesh view to reuse the standardized `EnvironmentSelectorWidget`, `DomainSelectorWidget`, and `DataProductSearchWidget` components, ensuring absolute visual and behavioral parity across the whole application.
- **Performance Optimizations:** Overhauled graph processing and layout updates using `React.startTransition` and debounced state management to ensure buttery-smooth UI performance and zero browser freezes when loading and filtering hundreds of data products.


### 🐛 Bug Fixes & Improvements
- **Customization FOUC Prevention:** Resolved a UI glitch where default base styling and layout artifacts would momentarily flash on the screen for a split second upon page refresh before the active custom configuration initialized.
- **UI Spacing Polishes:** Remedied excessive vertical "dead space" padding around the top controls in the Data Mesh canvas for a tighter viewport, aligning the visual density strictly with the Data Products dashboard page. 
- **Settings Layout Homogenization:** Polished the typography sizing (h5) and breadcrumb margins inside the Settings page to conform perfectly with identical headers found across other platform views.

---

## 🚀 [v0.3.1] - 2026-09-16

### ✨ Highlights
- **Dynamic Multi-Environment Discovery:** The `multi-environment` configuration array in `config.yaml` is now fully optional. The application dynamically infers available environments—and their correct order—directly from the DMesh API payload. UI components like the environment selector will automatically populate, and the default environment natively falls back to the last environment returned by the API.

### 🐛 Bug Fixes & Improvements
- **SPA Client-Side Routing:** Resolved a 404 error when reloading deep-linked URLs (like `/env/Prod/products`) on GitHub Pages deployments by injecting a `postbuild` step to generate a `404.html` fallback.
- **Absolute URL Normalization:** Fixed a bug in `OperationalData.ts` where absolute API URLs were incorrectly prefixed with the `BASE_URL`, which caused the Data Products page to silently fail and appear empty while the Data Mesh page succeeded.
- **Sorting Crash Fix:** Fixed an `Uncaught TypeError` crash on the Data Products tabular view when sorting columns while relying on default column definitions.
- **TypeScript Configuration:** Removed the deprecated `baseUrl` property from the custom sample repository's `tsconfig.json` to eliminate IDE warnings and adhere to modern `bundler` module resolution in TypeScript 5.0+.

---

## 🚀 [v0.3.0] - 2026-09-12

### ✨ Highlights
- **TypeScript Migration:** The entire core application, as well as the `dmesh-studio-custom-sample` repository, has been fully migrated from JavaScript (`.jsx`) to TypeScript (`.tsx`). This introduces robust type safety, better developer tooling, and easier long-term maintenance.
- **Modern ESLint:** Fully updated the linting infrastructure to use the modern `eslint.config.js` (flat config) tailored for TypeScript and React.
- **Frontend & Backend Separation:** Reorganized the project layout by splitting the application into distinct `frontend/` (React/Vite) and `backend/` (FastAPI) directories to improve organization and maintainability. Added robust support for overriding and injecting custom backend logic via the peer custom repository mechanism.
- **Frontend State Management:** Unified state, configuration, and authentication under a robust `AppContext`, providing a predictable, centralized store. Added feature flags and custom attributes to user profiles, unlocking dynamically customizable UI flows.
- **Custom Scripts & Plugins:** Introduced a robust headless plugin architecture for lifecycle hooks, as well as support for injecting custom utility scripts.

### 🎨 UI & Dashboard Improvements
- **Component Abstraction:** Introduced highly reusable generic widgets for common UI elements: `DataProductSearchWidget`, `EnvironmentSelectorWidget`, `DomainSelectorWidget`, and `DataProductTypeSelectorWidget`.
- **Layout Consistency:** Unified the layout width and typography (e.g., `<Typography variant="h5">`) of the custom Cost Management Dashboard to perfectly match the core Data Products view.
- **KPI Styling:** Refined the Cost Management Dashboard's KPI cards to dynamically utilize Material UI's primary theme color while respecting the standard background paper color in both light and dark modes.

### 🐛 Bug Fixes & Refinements
- **Environment State Syncing:** Fixed a bug where changing the environment on secondary pages (like Data Products or Cost Management) updated local storage but failed to update the URL. Cross-page environment choices now correctly persist and "stick" across the entire navigation sidebar.
- **Business Name Search Resolution:** Repaired the search filter logic on both the Tabular views and the Dashboard so that queries properly evaluate against the friendly `dataProductBusinessName` instead of just raw internal technical IDs.
- **Observe Mode Toggle:** The 'Observe Mode' observability feature is now securely hidden when the application is not operating in `isTestMode`.
- **Custom Components:** Added support for custom components, demonstrated in the sample project's [Cost Management page](https://github.com/dmesh-zone/dmesh-studio-custom-sample/blob/main/pages/CostManagement/index.tsx).

### 🗃️ State Management & User Profiles
- **Custom Attributes:** Refactored `UserProfile.preferences` to `UserProfile.customAttributes` for broader applicability.
- **Feature Flags:** Introduced `customUserFeatureFlag` functionality in `config.yaml` to dynamically toggle custom UI fields during the login flow.
- **State Demo Revamp:** Cleaned up the State Demo page by removing redundant configuration state panels and demonstrating dynamic user profile mutations using the new feature flags.
- **Documentation:** Added `docs/STATE_MANAGEMENT.md` detailing how `AppContext` unifies user state, config, and authentication.

### 🔌 Headless Lifecycle Plugins
- **Plugin Architecture:** Introduced a new headless plugin system (`AppPlugin`) allowing background logic to hook into application lifecycle events (`onReload` and `onTimer`) completely independently of the React UI tree.
- **Global Notifications:** Added a global event listener system (`show-notification`) tied to a new, persistent Material UI `Snackbar` in the core layout, allowing plugins to dispatch UI toast messages natively.
- **Customization Sync:** Updated the `customization.py` script to automatically synchronize custom plugins into the build process.
- **Documentation:** Created a comprehensive guide for plugins in `docs/PLUGINS.md`.

### 🚀 CI/CD & Deployments
- **Custom Sample Deployments:** Added a dedicated GitHub Actions workflow to the `dmesh-studio-custom-sample` repository, enabling seamless, automated static deployments of customized application builds directly to GitHub Pages.

---

## 🚀 [v0.2.0] - 2026-09-11

### 🎨 Customization & Extensibility
- **Custom NPM Dependencies:** Added support for `dependencies.json` in peer custom repositories (see [CUSTOM_DEPENDENCIES.md](docs/CUSTOM_DEPENDENCIES.md)). The `customization.py` script now automatically injects and cleans up third-party libraries during the build process.
- **Custom SVG Icons:** Introduced an icon registry (`src/icons/`) powered by Vite. Custom `.jsx` SVGs can now cleanly override default Material UI navigational icons (see [dmesh-studio-custom-sample/icons/CustomMeshIcon.jsx](https://github.com/dmesh-zone/dmesh-studio-custom-sample/blob/main/icons/CustomMeshIcon.jsx) for an example).


### 📚 Documentation
- Consolidated customization documentation into a new `docs/` directory ([CUSTOM_PAGES.md](docs/CUSTOM_PAGES.md), [CUSTOM_DEPENDENCIES.md](docs/CUSTOM_DEPENDENCIES.md), [DATABRICKS_APP_DEPLOYMENT.md](docs/DATABRICKS_APP_DEPLOYMENT.md)).

---

## 🚀 [v0.1.0] - 2026-09-05

### ✨ Highlights
Initial release of DMesh Studio, which is an evolution from [DMesh Viewer](https://github.com/dmesh-zone/dmesh-viewer)

### 🎨 UI & Theming
- Introduced multi-environment UI customization (see [dmesh-studio-custom-sample](https://github.com/dmesh-zone/dmesh-studio-custom-sample)).
- Implemented declarative tabular views and side panels for Data Products and Data Sources.
- Enhanced global styling via unified ThemeContext.

### ⚙️ Core Logic & Routing
- **Deep Linking & Routing:** Fully migrated application state to URL-based routing using `react-router-dom`, enabling direct deep-linking into specific Data Products, Data Sources, and Environments.
- **Data-Driven Views:** Modularized Operational Data to allow `DataProductTabular` child pages to inherit configurations declaratively (see [CUSTOM_PAGES.md](docs/CUSTOM_PAGES.md) ).
- Dynamic asset loading based on environment configurations.
- Custom node types and edge pathing in React Flow visualization.