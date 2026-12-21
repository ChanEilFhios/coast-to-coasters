---
name: layout-css-standards
description: >-
  CSS Grid, responsive 3-breakpoint workspace geometry, stacking context, and overflow rules for
  Coast to Coasters. Load whenever modifying layout shells, responsive panes, or map containers.
---

# Layout & CSS Standards

1. **Three Breakpoints (Tailwind Default Thresholds)**:
   - **Folded Phone (`< 768px`)**: `grid-cols-1 grid-rows-[1fr_4rem]` over `h-dvh w-full overflow-hidden`. Bottom `<nav>` occupies the `4rem` row; active view scrolls cleanly inside row 1 (`min-h-0 overflow-y-auto`).
   - **Unfolded Pixel Fold (`768px - 1023px`, `md:`)**: Left rail (`5rem`) + 2-column workspace split (`~55%` left column stacking interactive Map over scrollable Park/Trip details, `~45%` right column for collapsible AI Chat).
   - **Desktop (`>= 1024px`, `lg:`)**: Left rail (`5rem`) + 3-pane studio (flexible Map + Park/Trip Strategy side pane + collapsible docked AI Chat).

2. **Strict Grid & Flex Rules**:
   - All 2D page and split-pane skeletons use CSS Grid (`grid`, `grid-cols-*`, `grid-rows-*`).
   - Flexbox is reserved for 1D toolbars, pill strips, headers, and card rows.
   - Always apply `min-w-0` and `min-h-0` to Grid/Flex items that scroll or wrap long text so child content never stretches tracks past the viewport.

3. **Stacking Contexts & Banned Hacks**:
   - Standardize z-index on a 3-tier ladder: `z-10` (floating map pills), `z-20` (header / bottom bar), `z-30` (navigation rail / slide-over drawers).
   - Wrap interactive map containers in Tailwind `isolate` (`isolation: isolate`) so Leaflet's internal panes (`400-1000`) stay trapped inside the map cell.
   - Never use `fixed`, `z-[...]`, `!important`, or `pb-20` spacing workarounds in layout containers.

4. **Tailwind v4 & Scroll Reflow Hygiene**:
   - Use `.c2c-scroll-stable` (`scrollbar-gutter: stable`) on scrollable accordion/detail panes to prevent horizontal reflow when scrollbars appear.
   - Never prefix custom `.c2c-*` classes with Tailwind variants (`md:`, `lg:`, `hover:`, etc.) unless explicitly declared with `@utility` in `src/index.css` — Tailwind v4 silently drops variants on plain CSS classes.
   - Keep `color-scheme: dark` on `html` in `src/index.css` so native date inputs and scrollbars match the dark theme.
