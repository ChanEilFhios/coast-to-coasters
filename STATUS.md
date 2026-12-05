# Project Status Tracker (`STATUS.md`)

**Current Phase**: `Archive removed; v2 architecture approved; executing Slice 0A`  
**Last Updated**: 2026-12-05

---

## Preserved Existing Assets
* **Seed Catalog**: `src/data/initialCatalog.json` (46 parks, 328 embedded coasters — **locked read-only**)
* **Firebase Backend**: Project `coast-to-coaster`, Google Auth enabled, 2-member household security rules deployed in `firestore.rules`, credentials in local `.env.local`
* **CSS Grid Shell Lessons**: Existing `src/components/LayoutShell.jsx` validated strict 2D CSS Grid framing (`grid-rows-[1fr_4rem]` mobile / `md:grid-cols-[5rem_1fr]` desktop) without `position: fixed` or `pb-20` spacing hacks

## Active Planning Documents
* **Product Spec**: [docs/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/SPEC.md)
* **Architecture & Slice Plan**: [docs/ARCHITECTURE_AND_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/ARCHITECTURE_AND_PLAN.md)

## Next Action
* Execute **Slice 0A** (TypeScript `strict`, Vitest, Zod, `scripts/arch-eval.mjs`, slim `AGENTS.md`, Day-1 skills, typed `src/domain/` + unit tests).
