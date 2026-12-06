import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildChainLegend, getParkChainColor } from '../../domain/parkColors';
import type { HomeBase, Park } from '../../domain/types';
import { buildParkPopupElement, buildTooltipElement } from './mapDom';

export interface ParkMapProps {
  parks: Park[];
  homeBase: HomeBase;
  selectedParkSlug?: string;
  onSelectPark: (slug: string | undefined) => void;
}

const DEFAULT_ZOOM = 5;
const PIN_RADIUS_DEFAULT = 7;
const PIN_RADIUS_SELECTED = 10;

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
  const markerBySlugRef = useRef<Map<string, L.CircleMarker>>(new Map());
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
    const homeMarker = L.circleMarker(
      [homeBase.coordinates.latitude, homeBase.coordinates.longitude],
      {
        radius: 8,
        fillColor: '#fbbf24',
        color: '#ffffff',
        weight: 2.5,
        fillOpacity: 1,
        className: 'c2c-home-pin',
      }
    );
    homeMarker.bindTooltip(
      buildTooltipElement(`Home Base: ${homeBase.city}, ${homeBase.state}`),
      { direction: 'top', offset: [0, -8] }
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
      const marker = L.circleMarker(
        [park.coordinates.latitude, park.coordinates.longitude],
        {
          radius: PIN_RADIUS_DEFAULT,
          fillColor: spec.fill,
          color: spec.stroke,
          weight: 1.5,
          fillOpacity: 0.92,
          className: 'c2c-park-pin',
        }
      );

      marker.bindTooltip(buildTooltipElement(park.name), {
        direction: 'top',
        offset: [0, -8],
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
      markerBySlugRef.current.set(park.slug, marker);
    }
  }, [parks]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prevSlug = prevSelectedSlugRef.current;
    prevSelectedSlugRef.current = selectedParkSlug;

    for (const marker of markerBySlugRef.current.values()) {
      marker.setRadius(PIN_RADIUS_DEFAULT);
      marker.setStyle({ weight: 1.5 });
    }

    if (!selectedParkSlug) {
      map.closePopup();
      return;
    }

    const activeMarker = markerBySlugRef.current.get(selectedParkSlug);
    if (!activeMarker) {
      map.closePopup();
      return;
    }

    activeMarker.setRadius(PIN_RADIUS_SELECTED);
    activeMarker.setStyle({ weight: 2.5 });
    activeMarker.bringToFront();

    if (prevSlug !== selectedParkSlug) {
      const latLng = activeMarker.getLatLng();
      if (!map.getBounds().contains(latLng)) {
        map.panTo(latLng, { animate: true });
      }
      if (!activeMarker.isPopupOpen()) {
        activeMarker.openPopup();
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
