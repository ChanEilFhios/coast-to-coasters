# Agent Instructions

## Token Optimization & Ignored Directories
- Never read, search, or index files in `node_modules/`, `dist/`, or other build artifact directories unless explicitly requested by the user.
- Prefer relying on `package.json` and `package-lock.json` when inspecting dependency versions or package configurations.
- When running search commands (e.g., `grep`, `find`), ensure `node_modules` is excluded or that tools respecting `.gitignore` (like `git grep` or `rg`) are used.

