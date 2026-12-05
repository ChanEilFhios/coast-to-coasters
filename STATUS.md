# Project Status Tracker (`STATUS.md`)

**Current Phase**: `Pre-Slice 0 — Planning Docs Established, Pending Adversarial Red-Team Review`  
**Last Updated**: 2026-12-05

---

## Preserved Existing Assets
* **Seed Catalog**: `src/data/initialCatalog.json` (46 parks, 328 embedded coasters — **locked read-only**)
* **Firebase Backend**: Project `coast-to-coaster`, Google Auth enabled, 2-member household security rules deployed in `firestore.rules`, credentials in local `.env.local`
* **CSS Grid Shell Lessons**: Existing `src/components/LayoutShell.jsx` validated strict 2D CSS Grid framing (`grid-rows-[1fr_4rem]` mobile / `md:grid-cols-[5rem_1fr]` desktop) without `position: fixed` or `pb-20` spacing hacks

## Active Planning Documents
* **Product Spec**: [docs/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/SPEC.md)
* **Architecture & Slice Plan**: [docs/ARCHITECTURE_AND_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/ARCHITECTURE_AND_PLAN.md)
* **Archived Legacy Docs**: [docs/archive/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/archive/SPEC.md), [docs/archive/FLASH_BUILD_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/archive/FLASH_BUILD_PLAN.md)

## Next Action
1. Review Red-Team Challenge questions on `docs/ARCHITECTURE_AND_PLAN.md` and lock decisions.
2. Execute **Slice 0A** (TypeScript, Vitest, `scripts/arch-eval.mjs`, slim `AGENTS.md`, Day-1 skills, `src/domain/`).
