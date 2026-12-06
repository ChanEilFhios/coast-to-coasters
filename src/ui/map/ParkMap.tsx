import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildChainLegend, getParkChainColor } from '../../domain/parkColors';
import type { HomeBase, Park } from '../../domain/types';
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
}

const DEFAULT_ZOOM = 5;
const PIN_HIT_SIZE = 24;
const PIN_ANCHOR = 12;
const PIN_POPUP_OFFSET = -10;
const HOME_Z_INDEX_OFFSET = -50;
const SELECTED_Z_INDEX_OFFSET = 1000;

export default function ParkMap({
  parks,
  homeBase,
  selectedParkSlug,
  onSelectPark,
}: ParkMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const parkLayerRef = useRef<L.LayerGroup | null>(null);
  const homeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerBySlugRef = useRef<Map<string, ParkMarkerEntry>>(new Map());
  const prevSelectedSlugRef = useRef<string | undefined>(undefined);
  const onSelectParkRef = useRef(onSelectPark);
  const homeBaseRef = useRef(homeBase);

  useEffect(() => {
    onSelectParkRef.current = onSelectPark;
  }, [onSelectPark]);

  useEffect(() => {
    homeBaseRef.current = homeBase;
  }, [homeBase]);

  const initialCenterRef = useRef<[number, number]>([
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

    const tileLayer = L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }
    );

    tileLayer.on('tileerror', () => setTileOffline(true));
    tileLayer.on('tileload', () => setTileOffline(false));
    tileLayer.addTo(map);

    const homeLayer = L.layerGroup().addTo(map);
    const parkLayer = L.layerGroup().addTo(map);

    map.on('click', () => {
      onSelectParkRef.current(undefined);
    });

    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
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
    if (!homeLayer) return;

    homeLayer.clearLayers();
    const dot = buildPinDotElement({
      fill: '#fbbf24',
      stroke: '#ffffff',
      isHome: true,
    });
    const icon = L.divIcon({
      className: 'c2c-pin-icon c2c-home-pin',
      html: dot,
      iconSize: [PIN_HIT_SIZE, PIN_HIT_SIZE],
      iconAnchor: [PIN_ANCHOR, PIN_ANCHOR],
      tooltipAnchor: [0, PIN_POPUP_OFFSET],
    });
    const homeMarker = L.marker(
      [homeBase.coordinates.latitude, homeBase.coordinates.longitude],
      {
        icon,
        zIndexOffset: HOME_Z_INDEX_OFFSET,
        keyboard: false,
      }
    );
    homeMarker.bindTooltip(
      buildTooltipElement(`Home Base: ${homeBase.city}, ${homeBase.state}`),
      { direction: 'top' }
    );
    homeMarker.addTo(homeLayer);
  }, [homeBase]);

  useEffect(() => {
    const parkLayer = parkLayerRef.current;
    if (!parkLayer) return;

    parkLayer.clearLayers();
    markerBySlugRef.current.clear();

    for (const park of parks) {
      const spec = getParkChainColor(park.chain);
      const dot = buildPinDotElement({
        fill: spec.fill,
        stroke: spec.stroke,
      });
      const icon = L.divIcon({
        className: 'c2c-pin-icon c2c-park-pin',
        html: dot,
        iconSize: [PIN_HIT_SIZE, PIN_HIT_SIZE],
        iconAnchor: [PIN_ANCHOR, PIN_ANCHOR],
        popupAnchor: [0, PIN_POPUP_OFFSET],
        tooltipAnchor: [0, PIN_POPUP_OFFSET],
      });
      const marker = L.marker([park.coordinates.latitude, park.coordinates.longitude], {
        icon,
        alt: park.name,
      });

      marker.bindTooltip(buildTooltipElement(park.name), {
        direction: 'top',
      });
      marker.bindPopup(() => buildParkPopupElement(park, homeBaseRef.current), {
        maxWidth: 260,
        closeButton: true,
      });

      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        onSelectParkRef.current(park.slug);
      });

      marker.addTo(parkLayer);
      markerBySlugRef.current.set(park.slug, { marker, dot });
    }
  }, [parks]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prevSlug = prevSelectedSlugRef.current;
    prevSelectedSlugRef.current = selectedParkSlug;

    for (const entry of markerBySlugRef.current.values()) {
      entry.dot.classList.remove('c2c-pin-dot-selected');
      entry.marker.setZIndexOffset(0);
    }

    if (!selectedParkSlug) {
      map.closePopup();
      return;
    }

    const activeEntry = markerBySlugRef.current.get(selectedParkSlug);
    if (!activeEntry) {
      map.closePopup();
      return;
    }

    activeEntry.dot.classList.add('c2c-pin-dot-selected');
    activeEntry.marker.setZIndexOffset(SELECTED_Z_INDEX_OFFSET);

    if (prevSlug !== selectedParkSlug) {
      const latLng = activeEntry.marker.getLatLng();
      if (!map.getBounds().contains(latLng)) {
        map.panTo(latLng, { animate: true });
      }
      if (!activeEntry.marker.isPopupOpen()) {
        activeEntry.marker.openPopup();
      }
    }
  }, [selectedParkSlug, parks]);

  const handleResetView = () => {
    mapRef.current?.setView(
      [homeBase.coordinates.latitude, homeBase.coordinates.longitude],
      DEFAULT_ZOOM,
      { animate: true }
    );
  };

  return (
    <div className="c2c-map relative isolate h-full w-full min-h-0 min-w-0 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
      <div
        ref={containerRef}
        className="h-full w-full min-h-0 min-w-0"
        role="region"
        aria-label="Interactive Park Map"
      />

      {tileOffline && (
        <div className="absolute top-3 left-14 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-950/90 border border-amber-500/40 px-2.5 py-1 text-xs font-medium text-amber-300 shadow">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline basemap</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleResetView}
        title={`Center on ${homeBase.city}, ${homeBase.state}`}
        aria-label={`Reset map view to ${homeBase.city}, ${homeBase.state}`}
        className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 shadow-lg transition-colors cursor-pointer"
      >
        <LocateFixed className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="hidden sm:inline">Reset View</span>
      </button>

      <div
        aria-label="Park chain map legend"
        className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-5.5rem)] flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl bg-slate-950/85 backdrop-blur border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-lg"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-white shrink-0" />
          Home
        </span>
        {legend.map((entry) => (
          <span key={entry.label} className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: entry.fill, border: `1px solid ${entry.stroke}` }}
            />
            <span>{entry.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
