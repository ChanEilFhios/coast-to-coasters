import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { MapLegendEntry } from '../../domain/parkColors';
import type { HomeBase } from '../../domain/types';
import MapOverlays from './MapOverlays';
import {
  buildParkPopupElement,
  buildPinDotElement,
  buildTooltipElement,
  type MapPinData,
  type SisterParkLink,
} from './mapDom';

export interface ParkMapProps {
  pins: MapPinData[];
  totalParkCount: number;
  legend: MapLegendEntry[];
  sisterLinks: SisterParkLink[];
  homeBase: HomeBase;
  selectedParkSlug?: string;
  onSelectPark: (slug: string | undefined) => void;
}

interface ParkMarkerEntry {
  marker: L.Marker;
  dot: HTMLSpanElement;
  pin: MapPinData;
}

const DEFAULT_ZOOM = 5;
const ICON_GEOMETRY = {
  iconSize: [24, 24] as L.PointExpression,
  iconAnchor: [12, 12] as L.PointExpression,
  popupAnchor: [0, -10] as L.PointExpression,
  tooltipAnchor: [0, -10] as L.PointExpression,
};
const HOME_Z_INDEX_OFFSET = -50;
const SELECTED_Z_INDEX_OFFSET = 1000;

function withFlag(ref: MutableRefObject<boolean>, fn: () => void): void {
  ref.current = true;
  try {
    fn();
  } finally {
    ref.current = false;
  }
}

export default function ParkMap(props: ParkMapProps) {
  const { pins, totalParkCount, legend, sisterLinks, homeBase, selectedParkSlug, onSelectPark } = props;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const sisterLayerRef = useRef<L.LayerGroup | null>(null);
  const homeLayerRef = useRef<L.LayerGroup | null>(null);
  const parkLayerRef = useRef<L.LayerGroup | null>(null);
  const markerBySlugRef = useRef<Map<string, ParkMarkerEntry>>(new Map());
  const prevPinSlugsKeyRef = useRef('');
  const prevSelectedSlugRef = useRef<string | undefined>(undefined);
  const selectedSlugRef = useRef<string | undefined>(selectedParkSlug);
  const suppressPopupCloseRef = useRef(false);
  const reopenPopupAfterRebuildRef = useRef(false);
  const hasUserMovedRef = useRef(false);
  const isProgrammaticMoveRef = useRef(false);
  const tileStatsRef = useRef({ loaded: 0, errored: 0 });
  const onSelectParkRef = useRef(onSelectPark);
  const homeBaseRef = useRef(homeBase);

  useEffect(() => {
    onSelectParkRef.current = onSelectPark;
    homeBaseRef.current = homeBase;
    selectedSlugRef.current = selectedParkSlug;
  }, [onSelectPark, homeBase, selectedParkSlug]);

  const initialCenterRef = useRef<[number, number]>([homeBase.coordinates.latitude, homeBase.coordinates.longitude]);
  const lastHomeCoordsRef = useRef<[number, number]>([homeBase.coordinates.latitude, homeBase.coordinates.longitude]);

  const [tileOffline, setTileOffline] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const markersBySlug = markerBySlugRef.current;
    const map = L.map(container, { center: initialCenterRef.current, zoom: DEFAULT_ZOOM, minZoom: 3, maxZoom: 16, zoomControl: true });
    const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    });
    tileLayer.on('loading', () => { tileStatsRef.current = { loaded: 0, errored: 0 }; });
    tileLayer.on('tileload', () => { tileStatsRef.current.loaded += 1; setTileOffline(false); });
    tileLayer.on('tileerror', () => {
      tileStatsRef.current.errored += 1;
      if (tileStatsRef.current.loaded === 0 && tileStatsRef.current.errored >= 2) setTileOffline(true);
    });
    tileLayer.on('load', () => {
      if (tileStatsRef.current.loaded === 0 && tileStatsRef.current.errored > 0) setTileOffline(true);
    });
    tileLayer.addTo(map);

    const sisterLayer = L.layerGroup().addTo(map);
    const homeLayer = L.layerGroup().addTo(map);
    const parkLayer = L.layerGroup().addTo(map);

    map.on('movestart', () => { if (!isProgrammaticMoveRef.current) hasUserMovedRef.current = true; });
    map.on('click', () => { selectedSlugRef.current = undefined; onSelectParkRef.current(undefined); });

    const rafId = requestAnimationFrame(() => withFlag(isProgrammaticMoveRef, () => map.invalidateSize({ animate: false })));
    const observer = new ResizeObserver(() => {
      withFlag(isProgrammaticMoveRef, () => map.invalidateSize({ animate: false }));
      const activeEntry = selectedSlugRef.current ? markersBySlug.get(selectedSlugRef.current) : undefined;
      if (activeEntry) {
        const latLng = activeEntry.marker.getLatLng();
        if (!map.getBounds().contains(latLng)) {
          withFlag(isProgrammaticMoveRef, () => map.panTo(latLng, { animate: false }));
        }
      }
    });
    observer.observe(container);

    mapRef.current = map;
    sisterLayerRef.current = sisterLayer;
    homeLayerRef.current = homeLayer;
    parkLayerRef.current = parkLayer;

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      sisterLayerRef.current = null;
      homeLayerRef.current = null;
      parkLayerRef.current = null;
      markersBySlug.clear();
      prevPinSlugsKeyRef.current = '';
    };
  }, []);

  useEffect(() => {
    const homeLayer = homeLayerRef.current;
    const map = mapRef.current;
    if (!homeLayer) return;

    homeLayer.clearLayers();
    const dot = buildPinDotElement({ fill: '#fbbf24', stroke: '#ffffff', isHome: true });
    const icon = L.divIcon({ className: 'c2c-pin-icon c2c-home-pin', html: dot, ...ICON_GEOMETRY });
    L.marker([homeBase.coordinates.latitude, homeBase.coordinates.longitude], { icon, zIndexOffset: HOME_Z_INDEX_OFFSET, keyboard: false })
      .bindTooltip(buildTooltipElement(`Home Base: ${homeBase.city}, ${homeBase.state}`), { direction: 'top' })
      .addTo(homeLayer);

    const [prevLat, prevLng] = lastHomeCoordsRef.current;
    const nextLat = homeBase.coordinates.latitude;
    const nextLng = homeBase.coordinates.longitude;
    if (map && (prevLat !== nextLat || prevLng !== nextLng)) {
      lastHomeCoordsRef.current = [nextLat, nextLng];
      if (!hasUserMovedRef.current) {
        withFlag(isProgrammaticMoveRef, () => map.setView([nextLat, nextLng], map.getZoom(), { animate: false }));
      }
    }

    const activeEntry = selectedSlugRef.current ? markerBySlugRef.current.get(selectedSlugRef.current) : undefined;
    if (activeEntry?.marker.isPopupOpen()) {
      activeEntry.marker.setPopupContent(
        buildParkPopupElement(activeEntry.pin.park, homeBase, activeEntry.pin.matchedCoasterNames)
      );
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
        entry.pin = pin;
        entry.dot.style.backgroundColor = pin.fill;
        entry.dot.style.borderColor = pin.stroke;
        if (entry.marker.isPopupOpen()) {
          entry.marker.setPopupContent(buildParkPopupElement(pin.park, homeBaseRef.current, pin.matchedCoasterNames));
        }
      }
      return;
    }

    prevPinSlugsKeyRef.current = nextKey;
    const prevActive = selectedSlugRef.current ? markerBySlugRef.current.get(selectedSlugRef.current) : undefined;
    reopenPopupAfterRebuildRef.current = Boolean(prevActive?.marker.isPopupOpen());
    withFlag(suppressPopupCloseRef, () => parkLayer.clearLayers());
    markerBySlugRef.current.clear();

    for (const pin of pins) {
      const dot = buildPinDotElement({ fill: pin.fill, stroke: pin.stroke });
      const icon = L.divIcon({ className: 'c2c-pin-icon c2c-park-pin', html: dot, ...ICON_GEOMETRY });
      const marker = L.marker([pin.park.coordinates.latitude, pin.park.coordinates.longitude], { icon, alt: pin.park.name });
      const entry: ParkMarkerEntry = { marker, dot, pin };
      marker
        .bindTooltip(buildTooltipElement(pin.park.name), { direction: 'top' })
        .bindPopup(() => buildParkPopupElement(entry.pin.park, homeBaseRef.current, entry.pin.matchedCoasterNames), { maxWidth: 260, closeButton: true });
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        selectedSlugRef.current = pin.park.slug;
        if (!marker.isPopupOpen()) withFlag(isProgrammaticMoveRef, () => marker.openPopup());
        onSelectParkRef.current(pin.park.slug);
      });
      marker.on('popupclose', () => {
        if (suppressPopupCloseRef.current) return;
        queueMicrotask(() => {
          if (selectedSlugRef.current === pin.park.slug && !marker.isPopupOpen()) {
            selectedSlugRef.current = undefined;
            onSelectParkRef.current(undefined);
          }
        });
      });
      marker.addTo(parkLayer);
      markerBySlugRef.current.set(pin.park.slug, entry);
    }
  }, [pins]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prevSlug = prevSelectedSlugRef.current;
    prevSelectedSlugRef.current = selectedParkSlug;
    const shouldReopen = reopenPopupAfterRebuildRef.current;
    reopenPopupAfterRebuildRef.current = false;

    for (const entry of markerBySlugRef.current.values()) {
      entry.dot.classList.remove('c2c-pin-dot-selected');
      entry.marker.setZIndexOffset(0);
    }

    const activeEntry = selectedParkSlug ? markerBySlugRef.current.get(selectedParkSlug) : undefined;
    if (!activeEntry) {
      withFlag(suppressPopupCloseRef, () => map.closePopup());
      return;
    }

    activeEntry.dot.classList.add('c2c-pin-dot-selected');
    activeEntry.marker.setZIndexOffset(SELECTED_Z_INDEX_OFFSET);

    if (prevSlug !== selectedParkSlug) {
      const latLng = activeEntry.marker.getLatLng();
      if (!map.getBounds().contains(latLng)) withFlag(isProgrammaticMoveRef, () => map.panTo(latLng, { animate: true }));
      if (!activeEntry.marker.isPopupOpen()) withFlag(isProgrammaticMoveRef, () => activeEntry.marker.openPopup());
    } else if (shouldReopen && !activeEntry.marker.isPopupOpen()) {
      withFlag(isProgrammaticMoveRef, () => activeEntry.marker.openPopup());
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

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    withFlag(isProgrammaticMoveRef, () =>
      map.setView([homeBase.coordinates.latitude, homeBase.coordinates.longitude], DEFAULT_ZOOM, { animate: true })
    );
  };

  return (
    <div className="c2c-map relative isolate h-full w-full min-h-0 min-w-0 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
      <div ref={containerRef} className="h-full w-full min-h-0 min-w-0" role="region" aria-label="Interactive Park Map" />
      <MapOverlays tileOffline={tileOffline} homeBase={homeBase} legend={legend} visibleCount={pins.length} totalCount={totalParkCount} onResetView={handleResetView} />
    </div>
  );
}
