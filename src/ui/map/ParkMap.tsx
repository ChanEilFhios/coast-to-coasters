import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Home } from 'lucide-react';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveOverlapCycleTarget } from '../../domain/exploreFilters';
import MapOverlays from './MapOverlays';
import * as dom from './mapDom';

interface ParkMarkerEntry { marker: L.Marker; dot: HTMLSpanElement; tooltipKey: string; }
const ICON_GEOMETRY = { iconSize: dom.PIN_ICON_BOX, iconAnchor: dom.PIN_ICON_ANCHOR, tooltipAnchor: dom.PIN_TOOLTIP_ANCHOR };

function withFlag(ref: MutableRefObject<boolean>, fn: () => void): void {
  ref.current = true;
  try { fn(); } finally { ref.current = false; }
}

export default function ParkMap({
  pins, totalParkCount, legend, sisterLinks, driveRings, ringAnchor,
  ringAnchorLabel, showDriveRings, onToggleDriveRings, homeBase, selectedParkSlug, onSelectPark,
}: dom.ParkMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const ringLayerRef = useRef<L.LayerGroup | null>(null); const sisterLayerRef = useRef<L.LayerGroup | null>(null);
  const homeLayerRef = useRef<L.LayerGroup | null>(null); const parkLayerRef = useRef<L.LayerGroup | null>(null);
  const homeBadgeElRef = useRef<HTMLSpanElement | null>(null);
  const markerBySlugRef = useRef<Map<string, ParkMarkerEntry>>(new Map());
  const prevPinSlugsKeyRef = useRef(''); const prevSelectedSlugRef = useRef<string | undefined>(undefined);
  const selectedSlugRef = useRef<string | undefined>(selectedParkSlug);
  const hasUserMovedRef = useRef(false); const isProgrammaticMoveRef = useRef(false);
  const tileStatsRef = useRef({ loaded: 0, errored: 0 }); const onSelectParkRef = useRef(onSelectPark);

  useEffect(() => { onSelectParkRef.current = onSelectPark; selectedSlugRef.current = selectedParkSlug; }, [onSelectPark, selectedParkSlug]);

  const initialCenterRef = useRef<[number, number]>([homeBase.coordinates.latitude, homeBase.coordinates.longitude]);
  const lastHomeCoordsRef = useRef<[number, number]>([homeBase.coordinates.latitude, homeBase.coordinates.longitude]);
  const [tileOffline, setTileOffline] = useState(false);

  const handleMarkerClickRef = useRef((clickedId: string, latLng: L.LatLng, event: L.LeafletMouseEvent) => {
    L.DomEvent.stopPropagation(event);
    const map = mapRef.current;
    if (!map) return;

    const clickPt = map.latLngToContainerPoint(latLng);
    const cluster: string[] = [];
    for (const [slug, entry] of markerBySlugRef.current.entries()) {
      if (map.latLngToContainerPoint(entry.marker.getLatLng()).distanceTo(clickPt) <= dom.MAP_DEFAULTS.overlapRadiusPx) {
        cluster.push(slug);
      }
    }
    cluster.sort();

    const nextSlug = resolveOverlapCycleTarget(cluster, clickedId, selectedSlugRef.current);
    selectedSlugRef.current = nextSlug;
    onSelectParkRef.current(nextSlug);
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const markersBySlug = markerBySlugRef.current;
    const map = L.map(container, {
      center: initialCenterRef.current, zoom: dom.MAP_DEFAULTS.zoom,
      minZoom: dom.MAP_DEFAULTS.minZoom, maxZoom: dom.MAP_DEFAULTS.maxZoom,
      zoomSnap: dom.MAP_DEFAULTS.zoomSnap, zoomDelta: dom.MAP_DEFAULTS.zoomDelta,
      wheelPxPerZoomLevel: dom.MAP_DEFAULTS.wheelPxPerZoomLevel, zoomControl: true,
    });
    const tileLayer = L.tileLayer(dom.OSM_TILE_URL, { maxZoom: 19, attribution: dom.OSM_ATTRIBUTION });
    tileLayer.on('loading', () => { tileStatsRef.current = { loaded: 0, errored: 0 }; });
    tileLayer.on('tileload', () => { tileStatsRef.current.loaded += 1; setTileOffline(false); });
    tileLayer.on('tileerror', () => {
      tileStatsRef.current.errored += 1;
      if (tileStatsRef.current.loaded === 0 && tileStatsRef.current.errored >= 2) setTileOffline(true);
    });
    tileLayer.on('load', () => { if (tileStatsRef.current.loaded === 0 && tileStatsRef.current.errored > 0) setTileOffline(true); });
    tileLayer.addTo(map);

    const ringLayer = L.layerGroup().addTo(map); const sisterLayer = L.layerGroup().addTo(map);
    const homeLayer = L.layerGroup().addTo(map); const parkLayer = L.layerGroup().addTo(map);

    const homeBadgeEl = document.createElement('span');
    homeBadgeEl.className = 'c2c-home-badge';
    const homeIconRoot = createRoot(homeBadgeEl);
    homeIconRoot.render(<Home className="w-3.5 h-3.5" strokeWidth={2.6} aria-hidden="true" />);
    homeBadgeElRef.current = homeBadgeEl;

    map.on('movestart', () => { if (!isProgrammaticMoveRef.current) hasUserMovedRef.current = true; });
    map.on('click', () => {
      if (!selectedSlugRef.current) return;
      selectedSlugRef.current = undefined;
      onSelectParkRef.current(undefined);
    });

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !selectedSlugRef.current || container.offsetWidth === 0 || container.offsetHeight === 0) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      selectedSlugRef.current = undefined;
      onSelectParkRef.current(undefined);
    };
    window.addEventListener('keydown', onWindowKeyDown);

    const rafId = requestAnimationFrame(() => withFlag(isProgrammaticMoveRef, () => map.invalidateSize({ animate: false })));
    let wasHidden = container.offsetWidth === 0 || container.offsetHeight === 0;
    const observer = new ResizeObserver(() => {
      if (container.offsetWidth === 0 || container.offsetHeight === 0) { wasHidden = true; return; }
      withFlag(isProgrammaticMoveRef, () => map.invalidateSize({ animate: false }));
      if (wasHidden) {
        wasHidden = false;
        const activeEntry = selectedSlugRef.current ? markersBySlug.get(selectedSlugRef.current) : undefined;
        if (activeEntry && !map.getBounds().contains(activeEntry.marker.getLatLng())) {
          withFlag(isProgrammaticMoveRef, () => map.panTo(activeEntry.marker.getLatLng(), { animate: false }));
        }
      }
    });
    observer.observe(container);

    mapRef.current = map;
    ringLayerRef.current = ringLayer; sisterLayerRef.current = sisterLayer;
    homeLayerRef.current = homeLayer; parkLayerRef.current = parkLayer;

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onWindowKeyDown);
      observer.disconnect();
      map.remove();
      queueMicrotask(() => homeIconRoot.unmount());
      homeBadgeElRef.current = mapRef.current = null;
      ringLayerRef.current = sisterLayerRef.current = homeLayerRef.current = parkLayerRef.current = null;
      markersBySlug.clear();
      prevPinSlugsKeyRef.current = '';
    };
  }, []);

  useEffect(() => {
    const homeLayer = homeLayerRef.current; const homeBadgeEl = homeBadgeElRef.current; const map = mapRef.current;
    if (!homeLayer || !homeBadgeEl) return;

    homeLayer.clearLayers();
    const homeLabel = `Home Base: ${homeBase.city}, ${homeBase.state}`;
    const icon = L.divIcon({ className: 'c2c-pin-icon', html: homeBadgeEl, ...ICON_GEOMETRY });
    const homeMarker = L.marker([homeBase.coordinates.latitude, homeBase.coordinates.longitude], {
      icon, zIndexOffset: dom.MAP_DEFAULTS.homeZIndexOffset, alt: homeLabel,
    })
      .bindTooltip(dom.buildTooltipElement(homeLabel), { direction: 'top' })
      .on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        if (!selectedSlugRef.current) return;
        selectedSlugRef.current = undefined;
        onSelectParkRef.current(undefined);
      })
      .addTo(homeLayer);
    dom.setMarkerAccessibleLabel(homeMarker.getElement(), homeLabel);

    const [prevLat, prevLng] = lastHomeCoordsRef.current;
    const nextLat = homeBase.coordinates.latitude; const nextLng = homeBase.coordinates.longitude;
    if (map && (prevLat !== nextLat || prevLng !== nextLng)) {
      lastHomeCoordsRef.current = [nextLat, nextLng];
      if (!hasUserMovedRef.current && !selectedSlugRef.current) {
        withFlag(isProgrammaticMoveRef, () => map.setView([nextLat, nextLng], map.getZoom(), { animate: false }));
      }
    }
  }, [homeBase]);

  useEffect(() => {
    const parkLayer = parkLayerRef.current;
    if (!parkLayer) return;

    const nextKey = pins.map((p) => p.park.slug).sort().join('|');
    if (nextKey === prevPinSlugsKeyRef.current && markerBySlugRef.current.size === pins.length) {
      for (const pin of pins) {
        const entry = markerBySlugRef.current.get(pin.park.slug);
        if (!entry) continue;
        const pinLabel = dom.buildPinLabel(pin.park.name, pin.outsideFilter);
        entry.dot.style.backgroundColor = pin.fill; entry.dot.style.borderColor = pin.stroke;
        entry.dot.style.color = pin.textColor ?? '#ffffff';
        entry.dot.textContent = pin.monogram ?? '';
        entry.dot.classList.toggle('c2c-pin-dot-monogram', Boolean(pin.monogram));
        entry.dot.classList.toggle('c2c-pin-dot-outside-filter', Boolean(pin.outsideFilter));
        entry.marker.setLatLng([pin.park.coordinates.latitude, pin.park.coordinates.longitude]);
        entry.marker.options.alt = pinLabel;
        const nextTooltipKey = dom.buildPinTooltipKey(pin);
        if (nextTooltipKey !== entry.tooltipKey) {
          entry.marker.setTooltipContent(dom.buildParkTooltipElement(pin));
          entry.tooltipKey = nextTooltipKey;
        }
        dom.setMarkerAccessibleLabel(entry.marker.getElement(), pinLabel);
      }
      return;
    }

    prevPinSlugsKeyRef.current = nextKey;
    parkLayer.clearLayers();
    markerBySlugRef.current.clear();

    for (const pin of pins) {
      const pinLabel = dom.buildPinLabel(pin.park.name, pin.outsideFilter);
      const dot = dom.buildPinDotElement({
        fill: pin.fill, stroke: pin.stroke, textColor: pin.textColor,
        monogram: pin.monogram, outsideFilter: pin.outsideFilter,
      });
      const icon = L.divIcon({ className: 'c2c-pin-icon', html: dot, ...ICON_GEOMETRY });
      const marker = L.marker([pin.park.coordinates.latitude, pin.park.coordinates.longitude], { icon, alt: pinLabel })
        .bindTooltip(dom.buildParkTooltipElement(pin), { direction: 'top', className: 'c2c-park-tooltip-wrap' })
        .on('click', (event) => handleMarkerClickRef.current(pin.park.slug, marker.getLatLng(), event))
        .addTo(parkLayer);
      dom.setMarkerAccessibleLabel(marker.getElement(), pinLabel);
      markerBySlugRef.current.set(pin.park.slug, { marker, dot, tooltipKey: dom.buildPinTooltipKey(pin) });
    }
  }, [pins]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prevSlug = prevSelectedSlugRef.current;
    prevSelectedSlugRef.current = selectedParkSlug;
    for (const entry of markerBySlugRef.current.values()) {
      entry.dot.classList.remove('c2c-pin-dot-selected');
      entry.marker.setZIndexOffset(0);
    }

    const activeEntry = selectedParkSlug ? markerBySlugRef.current.get(selectedParkSlug) : undefined;
    const container = containerRef.current;
    if (!activeEntry || !container || container.offsetWidth === 0 || container.offsetHeight === 0) return;

    activeEntry.dot.classList.add('c2c-pin-dot-selected');
    activeEntry.marker.setZIndexOffset(dom.MAP_DEFAULTS.selectedZIndexOffset);
    if (prevSlug !== selectedParkSlug && !map.getBounds().contains(activeEntry.marker.getLatLng())) {
      withFlag(isProgrammaticMoveRef, () => map.panTo(activeEntry.marker.getLatLng(), { animate: true }));
    }
  }, [selectedParkSlug, pins]);

  useEffect(() => {
    const sisterLayer = sisterLayerRef.current;
    if (!sisterLayer) return;

    sisterLayer.clearLayers();
    const sisterSlugs = new Set(sisterLinks.map((link) => link.toParkSlug));
    for (const [slug, entry] of markerBySlugRef.current.entries()) {
      entry.dot.classList.toggle('c2c-pin-dot-sister', sisterSlugs.has(slug));
    }
    for (const link of sisterLinks) {
      L.polyline([[link.from.latitude, link.from.longitude], [link.to.latitude, link.to.longitude]], {
        color: '#fbbf24', weight: 2, dashArray: '6 6', opacity: 0.75, interactive: false,
      }).addTo(sisterLayer);
    }
  }, [sisterLinks, pins]);

  useEffect(() => {
    const ringLayer = ringLayerRef.current;
    if (!ringLayer) return;

    ringLayer.clearLayers();
    if (!showDriveRings) return;

    for (const ring of driveRings) {
      const style = dom.RING_TONE_STYLES[ring.tone];
      const circle = L.circle([ringAnchor.latitude, ringAnchor.longitude], {
        radius: ring.radiusMeters, color: style.color, opacity: style.opacity,
        weight: 2, dashArray: '6 5', fill: false, interactive: false,
      }).addTo(ringLayer);

      const labelLat = circle.getBounds().getNorth();
      const labelIcon = L.divIcon({
        className: 'c2c-ring-label-icon', html: dom.buildRingLabelElement(ring.label),
        iconSize: dom.RING_LABEL_SIZE, iconAnchor: dom.RING_LABEL_ANCHOR,
      });
      L.marker([labelLat, ringAnchor.longitude], {
        icon: labelIcon, interactive: false, keyboard: false,
      }).addTo(ringLayer);
    }
  }, [showDriveRings, driveRings, ringAnchor]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (map) {
      withFlag(isProgrammaticMoveRef, () =>
        map.setView([homeBase.coordinates.latitude, homeBase.coordinates.longitude], dom.MAP_DEFAULTS.zoom, { animate: true })
      );
    }
  };

  const matchedCount = pins.filter((p) => !p.outsideFilter).length;
  const hasOutsideFilterPin = matchedCount < pins.length;

  return (
    <div className="c2c-map relative isolate h-full w-full min-h-0 min-w-0 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
      <div ref={containerRef} className="h-full w-full min-h-0 min-w-0 isolate z-0" role="region" aria-label="Interactive Park Map" />
      <MapOverlays
        tileOffline={tileOffline} homeBase={homeBase} legend={legend} visibleCount={matchedCount}
        hasOutsideFilterPin={hasOutsideFilterPin} totalCount={totalParkCount} showDriveRings={showDriveRings}
        ringAnchorLabel={ringAnchorLabel} onToggleDriveRings={onToggleDriveRings} onResetView={handleResetView}
      />
    </div>
  );
}
