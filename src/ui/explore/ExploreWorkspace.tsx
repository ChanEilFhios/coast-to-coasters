import { useMemo } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  buildExploreParkItems,
  filterExploreParkItems,
  getAvailableChains,
  resolveSelectedParkItem,
} from '../../domain/exploreFilters';
import { buildDriveRingSpecs, findSisterParksWithinRadius } from '../../domain/geoMath';
import { formatVisitDaysLabel } from '../../domain/pacingMath';
import { buildMapLegend, getParkChainColor, resolveParkPinColor } from '../../domain/parkColors';
import type { MapColorMode, UrlState } from '../../domain/types';
import { useCatalogStore, useHouseholdStore } from '../../state/sync/syncStores';
import { useUiStore } from '../../state/ui/uiStore';
import ParkMap from '../map/ParkMap';
import type { MapPinData, SisterParkLink } from '../map/mapDom';
import type { SisterParkItem } from '../../domain/parkStrategy';
import { PaneErrorFallback } from '../shared/AppErrorFallback';
import type { NavigateOptions } from '../shared/useUrlRoute';
import ExploreFilterBar from './ExploreFilterBar';
import ExploreParkList from './ExploreParkList';
import ParkStrategySheet from './ParkStrategySheet';

interface ExploreWorkspaceProps {
  urlState: UrlState;
  onNavigate: (next: UrlState, options?: NavigateOptions) => void;
}

export default function ExploreWorkspace({ urlState, onNavigate }: ExploreWorkspaceProps) {
  const parks = useCatalogStore((s) => s.parks);
  const parksById = useCatalogStore((s) => s.parksById);
  const household = useHouseholdStore((s) => s.household);
  const mobileExploreMode = useUiStore((s) => s.mobileExploreMode);
  const setMobileExploreMode = useUiStore((s) => s.setMobileExploreMode);
  const showDriveRings = useUiStore((s) => s.showDriveRings);
  const toggleDriveRings = useUiStore((s) => s.toggleDriveRings);
  const sisterRadiusMilesOverride = useUiStore((s) => s.sisterRadiusMilesOverride);
  const setSisterRadiusMilesOverride = useUiStore((s) => s.setSisterRadiusMilesOverride);

  const colorBy: MapColorMode = urlState.colorBy ?? 'chain';

  const allItems = useMemo(
    () => buildExploreParkItems(parks, household),
    [parks, household]
  );

  const availableChains = useMemo(() => getAvailableChains(parks), [parks]);

  const filteredItems = useMemo(
    () =>
      filterExploreParkItems(allItems, {
        q: urlState.q,
        chain: urlState.chain,
        maxDriveHours: urlState.maxDrive,
        visitLength: urlState.visitLength,
      }),
    [allItems, urlState.q, urlState.chain, urlState.maxDrive, urlState.visitLength]
  );

  const legend = useMemo(
    () => buildMapLegend(filteredItems, colorBy),
    [filteredItems, colorBy]
  );

  const filteredSlugSet = useMemo(
    () => new Set(filteredItems.map((item) => item.park.slug)),
    [filteredItems]
  );

  const { item: selectedItem, isOutsideFilter: isSelectedOutsideFilter } = useMemo(
    () => resolveSelectedParkItem(filteredItems, allItems, urlState.park),
    [filteredItems, allItems, urlState.park]
  );

  const mapPins = useMemo<MapPinData[]>(() => {
    const basePins: MapPinData[] = filteredItems.map((item) => {
      const spec = resolveParkPinColor(item, colorBy);
      const monogram = getParkChainColor(item.park.chain).monogram;
      return {
        park: item.park,
        fill: spec.fill,
        stroke: spec.stroke,
        textColor: spec.textColor,
        monogram,
        visitLabel: formatVisitDaysLabel(item.effectiveVisitDays),
        operatingCoasterCount: item.operatingCoasterCount,
        worldClassCount: item.worldClassCount,
      };
    });
    if (selectedItem && isSelectedOutsideFilter) {
      const spec = resolveParkPinColor(selectedItem, colorBy);
      const monogram = getParkChainColor(selectedItem.park.chain).monogram;
      basePins.push({
        park: selectedItem.park,
        fill: spec.fill,
        stroke: spec.stroke,
        textColor: spec.textColor,
        monogram,
        outsideFilter: true,
        visitLabel: formatVisitDaysLabel(selectedItem.effectiveVisitDays),
        operatingCoasterCount: selectedItem.operatingCoasterCount,
        worldClassCount: selectedItem.worldClassCount,
      });
    }
    return basePins;
  }, [filteredItems, selectedItem, isSelectedOutsideFilter, colorBy]);

  const sisterRadiusMiles =
    sisterRadiusMilesOverride ?? household.preferences.sister_park_cluster_radius_miles;

  const driveRings = useMemo(
    () =>
      buildDriveRingSpecs(
        household.preferences.max_drive_hours_park_day,
        household.preferences.max_drive_hours_travel_day
      ),
    [
      household.preferences.max_drive_hours_park_day,
      household.preferences.max_drive_hours_travel_day,
    ]
  );

  const ringAnchor = selectedItem
    ? selectedItem.park.coordinates
    : household.home_base.coordinates;
  const ringAnchorLabel = selectedItem ? selectedItem.park.name : household.home_base.city;

  const sisterParks = useMemo<SisterParkItem[]>(() => {
    if (!selectedItem) return [];
    return findSisterParksWithinRadius(selectedItem.park, parks, sisterRadiusMiles)
      .map((summary) => {
        const targetPark = parksById[summary.id];
        return targetPark
          ? { ...summary, slug: targetPark.slug, isOutsideFilter: !filteredSlugSet.has(targetPark.slug) }
          : null;
      })
      .filter((entry): entry is SisterParkItem => entry !== null);
  }, [selectedItem, parks, parksById, sisterRadiusMiles, filteredSlugSet]);

  const sisterLinks = useMemo<SisterParkLink[]>(() => {
    if (!selectedItem) return [];
    return sisterParks
      .filter((sister) => filteredSlugSet.has(sister.slug))
      .map((sister) => {
        const targetPark = parksById[sister.id];
        return {
          toParkSlug: sister.slug,
          from: selectedItem.park.coordinates,
          to: targetPark?.coordinates ?? selectedItem.park.coordinates,
        };
      });
  }, [selectedItem, sisterParks, filteredSlugSet, parksById]);

  const handleSelectPark = (slug: string | undefined) => {
    const next: UrlState = { ...urlState, route: 'explore' };
    if (slug) {
      next.park = slug;
    } else {
      delete next.park;
    }
    onNavigate(next);
  };

  const handleResetFilters = () => {
    const next: UrlState = { route: 'explore' };
    if (urlState.park) next.park = urlState.park;
    if (urlState.colorBy) next.colorBy = urlState.colorBy;
    onNavigate(next);
  };

  const handleSubmitSearch = () => {
    if (!urlState.q?.trim()) return;
    const topMatch = filteredItems[0];
    if (topMatch) {
      handleSelectPark(topMatch.park.slug);
    }
  };

  const mobileRowLayout =
    mobileExploreMode === 'map' && selectedItem
      ? 'grid-rows-[minmax(10rem,38%)_minmax(0,1fr)]'
      : 'grid-rows-[minmax(0,1fr)]';

  return (
    <div className="grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-3 h-full min-w-0 min-h-0 overflow-hidden">
      <ExploreFilterBar
        urlState={urlState}
        availableChains={availableChains}
        filteredCount={filteredItems.length}
        totalCount={allItems.length}
        mobileExploreMode={mobileExploreMode}
        onChangeMobileMode={(mode) => {
          if (mode === 'list' && mobileExploreMode === 'list' && selectedItem) {
            handleSelectPark(undefined);
          }
          setMobileExploreMode(mode);
        }}
        onNavigate={onNavigate}
        onSubmitSearch={handleSubmitSearch}
      />

      <div
        className={`grid grid-cols-1 ${mobileRowLayout} md:grid-rows-[minmax(0,42fr)_minmax(0,58fr)] lg:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem] gap-3 min-w-0 min-h-0 h-full overflow-hidden`}
      >
        <div
          className={`min-w-0 min-h-0 h-full ${
            mobileExploreMode === 'list' ? 'hidden md:block' : 'block'
          }`}
        >
          <ErrorBoundary FallbackComponent={PaneErrorFallback} resetKeys={[urlState.park]}>
            <ParkMap
              pins={mapPins}
              totalParkCount={allItems.length}
              legend={legend}
              sisterLinks={sisterLinks}
              driveRings={driveRings}
              ringAnchor={ringAnchor}
              ringAnchorLabel={ringAnchorLabel}
              showDriveRings={showDriveRings}
              onToggleDriveRings={toggleDriveRings}
              homeBase={household.home_base}
              selectedParkSlug={urlState.park}
              onSelectPark={handleSelectPark}
            />
          </ErrorBoundary>
        </div>

        <div
          className={`min-w-0 min-h-0 h-full ${
            mobileExploreMode === 'map' && !selectedItem ? 'hidden md:block' : 'block'
          }`}
        >
          <ErrorBoundary FallbackComponent={PaneErrorFallback} resetKeys={[urlState.park]}>
            {selectedItem ? (
              <ParkStrategySheet
                item={selectedItem}
                colorBy={colorBy}
                household={household}
                sisterParks={sisterParks}
                sisterRadiusMiles={sisterRadiusMiles}
                filteredCount={filteredItems.length}
                isOutsideFilter={isSelectedOutsideFilter}
                mobileExploreMode={mobileExploreMode}
                onChangeSisterRadius={(miles) => setSisterRadiusMilesOverride(miles)}
                onShowOnMap={() => setMobileExploreMode('map')}
                onExpandMobileSheet={() => setMobileExploreMode('list')}
                onResetFilters={handleResetFilters}
                onSelectPark={handleSelectPark}
              />
            ) : (
              <ExploreParkList
                items={filteredItems}
                colorBy={colorBy}
                onSelectPark={(slug) => handleSelectPark(slug)}
                onResetFilters={handleResetFilters}
              />
            )}
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}
