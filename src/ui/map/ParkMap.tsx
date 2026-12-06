import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { buildChainLegend, getParkChainColor } from '../../domain/parkColors';
import type { HomeBase, Park } from '../../domain/types';
import MapOverlays from './MapOverlays';
import { buildParkPopupElement, buildPinDotElement, buildTooltipElement } from './mapDom';

export interface ParkMapProps {
  parks: Park[];
  homeBase: HomeBase;
  selectedParkSlug?: string;
  onSelectPark: (slug: string | undefined) => void;
}

interface ParkMarkerEntry {
  marker: L.Marker;
  dot: HTMLSpanElement;
  park: Park;
}

const DEFAULT_ZOOM = 5;
const PIN_HIT_SIZE = 24;
const PIN_ANCHOR = 12;
const PIN_POPUP_OFFSET = -10;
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

export default function ParkMap({ parks, homeBase, selectedParkSlug, onSelectPark }: ParkMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const parkLayerRef = useRef<L.LayerGroup | null>(null);
  const homeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerBySlugRef = useRef<Map<string, ParkMarkerEntry>>(new Map());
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

  const initialCenterRef = useRef<[number, number]>([
    homeBase.coordinates.latitude,
    homeBase.coordinates.longitude,
  ]);
  const lastHomeCoordsRef = useRef<[number, number]>([
    homeBase.coordinates.latitude,
    homeBase.coordinates.longitude,
  ]);

  const [tileOffline, setTileOffline] = useState(false);
  const legend = useMemo(() => buildChainLegend(parks), [parks]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const markersBySlug = markerBySlugRef.current;
    const map = L.map(container, {
      center: initialCenterRef.current,
      zoom: DEFAULT_ZOOM,
      minZoom: 3,
      maxZoom: 16,
      zoomControl: true,
    });

    const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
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

    const homeLayer = L.layerGroup().addTo(map);
    const parkLayer = L.layerGroup().addTo(map);

    map.on('movestart', () => {
      if (!isProgrammaticMoveRef.current) hasUserMovedRef.current = true;
    });
    map.on('click', () => {
      selectedSlugRef.current = undefined;
      onSelectParkRef.current(undefined);
    });

    const rafId = requestAnimationFrame(() => {
      withFlag(isProgrammaticMoveRef, () => map.invalidateSize({ animate: false }));
    });
    const observer = new ResizeObserver(() => {
      withFlag(isProgrammaticMoveRef, () => map.invalidateSize({ animate: false }));
    });
    observer.observe(container);

    mapRef.current = map;
    homeLayerRef.current = homeLayer;
    parkLayerRef.current = parkLayer;

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      homeLayerRef.current = null;
      parkLayerRef.current = null;
      markersBySlug.clear();
    };
  }, []);

  useEffect(() => {
    const homeLayer = homeLayerRef.current;
    const map = mapRef.current;
    if (!homeLayer) return;

    homeLayer.clearLayers();
    const dot = buildPinDotElement({ fill: '#fbbf24', stroke: '#ffffff', isHome: true });
    const icon = L.divIcon({
      className: 'c2c-pin-icon c2c-home-pin',
      html: dot,
      iconSize: [PIN_HIT_SIZE, PIN_HIT_SIZE],
      iconAnchor: [PIN_ANCHOR, PIN_ANCHOR],
      tooltipAnchor: [0, PIN_POPUP_OFFSET],
    });
    const homeMarker = L.marker([homeBase.coordinates.latitude, homeBase.coordinates.longitude], {
      icon,
      zIndexOffset: HOME_Z_INDEX_OFFSET,
      keyboard: false,
    });
    homeMarker
      .bindTooltip(buildTooltipElement(`Home Base: ${homeBase.city}, ${homeBase.state}`), { direction: 'top' })
      .addTo(homeLayer);

    const [prevLat, prevLng] = lastHomeCoordsRef.current;
    const nextLat = homeBase.coordinates.latitude;
    const nextLng = homeBase.coordinates.longitude;
    if (map && (prevLat !== nextLat || prevLng !== nextLng)) {
      lastHomeCoordsRef.current = [nextLat, nextLng];
      if (!hasUserMovedRef.current) {
        withFlag(isProgrammaticMoveRef, () =>
          map.setView([nextLat, nextLng], map.getZoom(), { animate: false })
        );
      }
    }

    const activeSlug = selectedSlugRef.current;
    const activeEntry = activeSlug ? markerBySlugRef.current.get(activeSlug) : undefined;
    if (activeEntry && activeEntry.marker.isPopupOpen()) {
      activeEntry.marker.setPopupContent(buildParkPopupElement(activeEntry.park, homeBase));
    }
  }, [homeBase]);

  useEffect(() => {
    const parkLayer = parkLayerRef.current;
    if (!parkLayer) return;

    const currentSlug = selectedSlugRef.current;
    const prevActive = currentSlug ? markerBySlugRef.current.get(currentSlug) : undefined;
    reopenPopupAfterRebuildRef.current = Boolean(prevActive?.marker.isPopupOpen());

    withFlag(suppressPopupCloseRef, () => parkLayer.clearLayers());
    markerBySlugRef.current.clear();

    for (const park of parks) {
      const spec = getParkChainColor(park.chain);
      const dot = buildPinDotElement({ fill: spec.fill, stroke: spec.stroke });
      const icon = L.divIcon({
        className: 'c2c-pin-icon c2c-park-pin',
        html: dot,
        iconSize: [PIN_HIT_SIZE, PIN_HIT_SIZE],
        iconAnchor: [PIN_ANCHOR, PIN_ANCHOR],
        popupAnchor: [0, PIN_POPUP_OFFSET],
        tooltipAnchor: [0, PIN_POPUP_OFFSET],
      });
      const marker = L.marker([park.coordinates.latitude, park.coordinates.longitude], { icon, alt: park.name });
      marker
        .bindTooltip(buildTooltipElement(park.name), { direction: 'top' })
        .bindPopup(() => buildParkPopupElement(park, homeBaseRef.current), { maxWidth: 260, closeButton: true });
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        selectedSlugRef.current = park.slug;
        if (!marker.isPopupOpen()) withFlag(isProgrammaticMoveRef, () => marker.openPopup());
        onSelectParkRef.current(park.slug);
      });
      marker.on('popupclose', () => {
        if (suppressPopupCloseRef.current) return;
        queueMicrotask(() => {
          if (selectedSlugRef.current === park.slug && !marker.isPopupOpen()) {
            selectedSlugRef.current = undefined;
            onSelectParkRef.current(undefined);
          }
        });
      });

      marker.addTo(parkLayer);
      markerBySlugRef.current.set(park.slug, { marker, dot, park });
    }
  }, [parks]);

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

    if (!selectedParkSlug) {
      withFlag(suppressPopupCloseRef, () => map.closePopup());
      return;
    }

    const activeEntry = markerBySlugRef.current.get(selectedParkSlug);
    if (!activeEntry) {
      withFlag(suppressPopupCloseRef, () => map.closePopup());
      return;
    }

    activeEntry.dot.classList.add('c2c-pin-dot-selected');
    activeEntry.marker.setZIndexOffset(SELECTED_Z_INDEX_OFFSET);

    if (prevSlug !== selectedParkSlug) {
      const latLng = activeEntry.marker.getLatLng();
      if (!map.getBounds().contains(latLng)) {
        withFlag(isProgrammaticMoveRef, () => map.panTo(latLng, { animate: true }));
      }
      if (!activeEntry.marker.isPopupOpen()) {
        withFlag(isProgrammaticMoveRef, () => activeEntry.marker.openPopup());
      }
    } else if (shouldReopen && !activeEntry.marker.isPopupOpen()) {
      withFlag(isProgrammaticMoveRef, () => activeEntry.marker.openPopup());
    }
  }, [selectedParkSlug, parks]);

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
      <MapOverlays tileOffline={tileOffline} homeBase={homeBase} legend={legend} onResetView={handleResetView} />
    </div>
  );
}
