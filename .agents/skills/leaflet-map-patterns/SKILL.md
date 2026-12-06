---
name: leaflet-map-patterns
description: >-
  Lifecycle, ResizeObserver, stacking-context isolation, safe DOM popups, and
  offline tile fallback rules for Coast to Coasters Leaflet map adapters. Load
  whenever modifying src/ui/map/ or Leaflet styling.
---

# Leaflet Map Patterns

1. **Single Allowlisted Adapter (`src/ui/map/ParkMap.tsx`)**:
   - Only modules explicitly listed in `UI_LEAFLET_ALLOWLIST` inside `scripts/arch-eval.mjs` may import `leaflet`. Keep domain color/drive math in `src/domain/` and pass plain props into `<ParkMap />`.
2. **Stacking-Context Isolation (`isolate`)**:
   - Wrap BOTH the map root container AND the inner Leaflet `containerRef` (`isolate z-0`) so Leaflet's internal panes (`z-200` through `z-1000`) stay trapped below the sibling `z-10` overlay controls (`Rings`, `Reset View`, legend) and never bleed over headers, navigation rail, or drawers.
   - Keep floating controls inside the map cell on the `z-10` tier.
3. **CSS Grid Resize Safety (`ResizeObserver`)**:
   - Bind a `ResizeObserver` on the map container that invokes `map.invalidateSize({ animate: false })` whenever CSS Grid columns resize (such as toggling `DockedAiDrawer` or switching viewport breakpoints), plus one `requestAnimationFrame` settle on initial mount.
4. **DOM DivIcon Circle Markers & Lucide Home Badge Over PNG Pins and CircleMarker**:
   - Render parks using `L.marker` with a DOM-constructed `L.divIcon` CSS circle (built via `document.createElement` in `mapDom.ts`) and Home Base with a single `createRoot` `<Home />` badge instead of default `L.marker` PNG pins (which break under Vite bundling) or `L.circleMarker` (Leaflet's SVG/Canvas renderer scales the entire vector pane during zoom animations, causing dots to balloon/shrink and visually snap back on `zoomend`, whereas `L.marker` animates via `translate3d` at a constant pixel size).
5. **Summary Sheet Over Floating Popups & Safe DOM Overlays**:
   - Route park clicks directly to the side/bottom summary sheet instead of floating map popups so dense clusters and sister-park connector lines stay unobstructed; build hover tooltips and ring labels via `document.createElement` and `textContent` (never `innerHTML`).
6. **Clean Unmount & Keyless Dark Basemap Fallback**:
   - Use keyless OpenStreetMap raster tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) with dark CSS filtering isolated strictly to `.c2c-map .leaflet-tile-pane` (never use keyless `basemaps.cartocdn.com`, which watermarks HTTP 200 tiles with `"API KEY REQUIRED"`, and never apply the filter to `.leaflet-container` or overlay panes where pins/popups live).
   - Clean up `cancelAnimationFrame`, `observer.disconnect()`, and `map.remove()` in the mount effect destructor.
   - Style `.c2c-map .leaflet-container` with `#0f172a` background and listen for `tileerror` / `tileload` so offline sessions still display clear vector pins cleanly.
   - During browser UAT, visually inspect the rendered map (not just HTTP 200 tile counts) to verify clean, unwatermarked tiles and strong pin contrast.
