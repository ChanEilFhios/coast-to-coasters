# AGENTS.md - Instructions for AI Coding Agents

You are an expert frontend engineer building a Progressive Web App (PWA) named "coast-to-coasters". This is a roller coaster/theme park reference, trip planning, and ride credit tracking application designed for couples and families to view and share their credits in real time.

Globally enforce these strict architectural and coding rules across all file generations and edits:

## 1. Language & Tooling Environment
- Use PURE JAVASCRIPT (ES6+) only. Absolutely NO TypeScript or typed file extensions (.ts, .tsx) are permitted.
- Core stack: Vite, React 19, Redux Toolkit, Tailwind CSS, Firebase.
- Linter: Oxlint. Ensure all code complies with native build rules instantly.

## 2. Minimalist State Management & Real-Time Sync
- Rely strictly on standard Redux Toolkit slices (`createSlice`) with pure synchronous reducers.
- Do NOT install or use RTK Query, Axios, React Query, or external data-fetching wrappers.
- Immer is built into RTK; use simple, direct state mutations inside reducers.
- Real-time data sync: Bridge Firebase listeners (e.g., `onSnapshot`) by dispatching standard synchronous Redux actions (e.g., `dispatch(setCredits(data))`).
- Handle one-off async operations (e.g., Auth, writes) with simple Async Thunks or modular service functions that dispatch synchronous actions upon completion.

## 3. UI & Styling Standards
- Write pure functional, single-responsibility React components.
- Styling: Use semantic HTML styled exclusively with Tailwind CSS utility classes.
- UI Libraries: Do NOT install heavy component libraries (no MUI, AntD, Chakra, or Radix wrappers).
- Icons: Use `lucide-react` (tree-shaken by Vite) for standard UI icons. Do NOT manually hallucinate raw SVG path coordinates inline, and do not import full icon fonts.

## 4. Token & Performance Optimization
- Never read, search, or index files in `node_modules/`, `dist/`, or other build artifact directories unless explicitly requested by the user.
- Prefer relying on `package.json` and `package-lock.json` when inspecting dependency versions or package configurations.
- When running search commands (e.g., `grep`, `find`), ensure `node_modules` is excluded or that tools respecting `.gitignore` (like `git grep` or `rg`) are used.
- Keep agent responses concise and focused: write complete, working code without conversational filler or unnecessary explanations.

## 5. Automated Git Workflow & Atomic Commits
- Commit early and often: Automatically make git commits for coherent, logical units of work as features, refactors, or setup steps are completed.
- Never accumulate large batches of unrelated changes into a single commit, and never leave completed tasks uncommitted.
- Use Conventional Commits formatting (`feat:`, `fix:`, `refactor:`, `chore:`, `style:`, `docs:`) with clear, descriptive commit messages.
- Always run the linter (`npm run lint` or `oxlint`) and ensure build health before making a commit. Never commit broken code.

## 6. Locked Foundation Modules (Strictly Read-Only)
- The following core architecture, data, state, and service files are LOCKED and READ-ONLY (`chmod a-w`):
  - `src/data/initialCatalog.json`
  - `src/utils/planningMath.js`
  - `src/store/index.js`, `src/store/householdSlice.js`, `src/store/catalogSlice.js`, `src/store/tripsSlice.js`, `src/store/uiSlice.js`
  - `src/services/firebase.js`, `src/services/geminiService.js`
  - `scripts/compileSeedCatalog.js`
- Do NOT edit, overwrite, or change permissions (`chmod`) on any of these files unless explicitly instructed by the user. Import and consume their exported functions, selectors, and actions directly as documented in `FLASH_BUILD_PLAN.md`.

