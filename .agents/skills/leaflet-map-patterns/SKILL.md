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
   - Wrap the map root container in Tailwind `isolate` (`isolation: isolate`) so Leaflet's internal panes (`z-400` through `z-1000`) never bleed over the header, navigation rail, or drawers.
   - Keep floating controls inside the map cell on the `z-10` tier.
3. **CSS Grid Resize Safety (`ResizeObserver`)**:
   - Bind a `ResizeObserver` on the map container that invokes `map.invalidateSize({ animate: false })` whenever CSS Grid columns resize (such as toggling `DockedAiDrawer` or switching viewport breakpoints), plus one `requestAnimationFrame` settle on initial mount.
4. **DOM DivIcon Circle Markers Over PNG Pins and CircleMarker**:
   - Render parks and home base using `L.marker` with a DOM-constructed `L.divIcon` CSS circle (built via `document.createElement` in `mapDom.ts`) instead of default `L.marker` PNG pins (which break under Vite bundling) or `L.circleMarker` (Leaflet's SVG/Canvas renderer scales the entire vector pane during zoom animations, causing dots to balloon/shrink and visually snap back on `zoomend`, whereas `L.marker` animates via `translate3d` at a constant pixel size).
5. **Safe Popup DOM Construction**:
   - Build popup DOM elements via `document.createElement` and `textContent` (never `innerHTML`) to eliminate HTML-injection risk from user-editable or catalog fields.
6. **Clean Unmount & Keyless Dark Basemap Fallback**:
   - Use keyless OpenStreetMap raster tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) with dark CSS filtering isolated strictly to `.c2c-map .leaflet-tile-pane` (never use keyless `basemaps.cartocdn.com`, which watermarks HTTP 200 tiles with `"API KEY REQUIRED"`, and never apply the filter to `.leaflet-container` or overlay panes where pins/popups live).
   - Clean up `cancelAnimationFrame`, `observer.disconnect()`, and `map.remove()` in the mount effect destructor.
   - Style `.c2c-map .leaflet-container` with `#0f172a` background and listen for `tileerror` / `tileload` so offline sessions still display clear vector pins cleanly.
   - During browser UAT, visually inspect the rendered map (not just HTTP 200 tile counts) to verify clean, unwatermarked tiles and strong pin contrast.
