import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildParkTooltipElement,
  buildPinDotElement,
  buildPinLabel,
  buildPinTooltipKey,
  buildRingLabelElement,
  buildTooltipElement,
  setMarkerAccessibleLabel,
  type MapPinData,
} from '../../src/ui/map/mapDom';
import type { Park } from '../../src/domain/types';

interface FakeElement {
  tagName: string;
  className: string;
  textContent: string | null;
  style: { backgroundColor: string; borderColor: string; color: string };
  attributes: Record<string, string>;
  children: FakeElement[];
  setAttribute(name: string, value: string): void;
  appendChild(child: FakeElement): FakeElement;
}

function makeFakeDocument() {
  return {
    createElement(tag: string): FakeElement {
      const attrs: Record<string, string> = {};
      const children: FakeElement[] = [];
      return {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: null,
        style: { backgroundColor: '', borderColor: '', color: '' },
        attributes: attrs,
        children,
        setAttribute(name: string, value: string) {
          attrs[name] = value;
        },
        appendChild(child: FakeElement) {
          children.push(child);
          return child;
        },
      };
    },
  };
}

describe('ui/map/mapDom', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds safe DOM elements without HTML injection and applies accessible marker labels', () => {
    vi.stubGlobal('document', makeFakeDocument());

    const dot = buildPinDotElement({ fill: '#2563eb', stroke: '#93c5fd' });
    expect(dot.className).toBe('c2c-pin-dot');
    expect(dot.style.backgroundColor).toBe('#2563eb');
    expect(dot.style.borderColor).toBe('#93c5fd');
    expect(dot.textContent).toBeNull();

    const monogramDot = buildPinDotElement({
      fill: '#0d9488',
      stroke: '#99f6e4',
      textColor: '#ffffff',
      monogram: 'EP',
    });
    expect(monogramDot.className).toBe('c2c-pin-dot c2c-pin-dot-monogram');
    expect(monogramDot.textContent).toBe('EP');
    expect(monogramDot.style.color).toBe('#ffffff');

    const tooltip = buildTooltipElement('<script>alert(1)</script>');
    expect(tooltip.textContent).toBe('<script>alert(1)</script>');

    const ringLabel = buildRingLabelElement('10h');
    expect(ringLabel.className).toBe('c2c-ring-label');
    expect(ringLabel.textContent).toBe('10h');

    const fakeMarkerEl = makeFakeDocument().createElement('div');
    setMarkerAccessibleLabel(fakeMarkerEl as unknown as HTMLElement, 'Kings Island');
    expect(fakeMarkerEl.attributes.role).toBe('button');
    expect(fakeMarkerEl.attributes['aria-label']).toBe('Kings Island');

    expect(() => setMarkerAccessibleLabel(undefined, 'Ignored')).not.toThrow();

    expect(buildPinLabel("Stricker's Grove")).toBe("Stricker's Grove");
    expect(buildPinLabel("Stricker's Grove", false)).toBe("Stricker's Grove");
    expect(buildPinLabel("Stricker's Grove", true)).toBe(
      "Stricker's Grove (selected, outside active filters)"
    );

    const outsideDot = buildPinDotElement({
      fill: '#f59e0b',
      stroke: '#fde68a',
      outsideFilter: true,
    });
    expect(outsideDot.className).toBe('c2c-pin-dot c2c-pin-dot-outside-filter');
  });

  it('builds rich park hover tooltips safely with rating, visit days, coaster counts, and overview', () => {
    vi.stubGlobal('document', makeFakeDocument());

    const makePin = (overrides: Partial<MapPinData> = {}, parkOverrides: Partial<Park> = {}): MapPinData => ({
      park: {
        id: 'prk_test',
        slug: 'kings-island',
        name: 'Kings Island',
        former_names: [],
        city: 'Mason',
        state: 'OH',
        country: 'USA',
        timezone: 'America/New_York',
        coordinates: { latitude: 39.3447, longitude: -84.2686 },
        chain: 'Six Flags',
        has_water_park: true,
        consensus_rating: 4.7,
        website_url: 'https://www.visitkingsisland.com',
        operating_calendar: { summary: 'Daily in summer', daily_window: null, weekend_only_windows: null },
        seasonal_events: [],
        skip_the_line_name: 'Fast Lane',
        recommended_days: 2,
        reliability_and_weather_note: '',
        loose_article_policy: 'mixed',
        loose_article_note: '',
        parking_note: '',
        topography: 'Rolling Hills',
        overview: 'Classic Midwest park <script>alert(1)</script> with strong ops.',
        beyond_coasters: [],
        notable_flat_rides: [],
        lineup_summary: '',
        rope_drop_strategy: '',
        shade_and_heat_notes: '',
        dining: { overview: '', must_eats: [], best_times_and_tips: '' },
        lodging_and_area: '',
        other_notes: '',
        freshness: { last_verified_at: '2026-12-20', verification_source: 'test', status_notes: '' },
        coasters: [],
        ...parkOverrides,
      },
      fill: '#2563eb',
      stroke: '#93c5fd',
      visitLabel: '2 Days',
      operatingCoasterCount: 15,
      worldClassCount: 5,
      ...overrides,
    });

    const collectText = (node: FakeElement): string[] => [
      ...(node.textContent ? [node.textContent] : []),
      ...node.children.flatMap(collectText),
    ];

    const fullEl = buildParkTooltipElement(makePin()) as unknown as FakeElement;
    expect(fullEl.className).toBe('c2c-park-tooltip');
    const fullText = collectText(fullEl);
    expect(fullText).toEqual([
      'Kings Island',
      ' (Six Flags)',
      '★ 4.7',
      '2 Days',
      '15 coasters',
      '5 World-Class',
      'Classic Midwest park <script>alert(1)</script> with strong ops.',
    ]);
    const metaEl = fullEl.children[1];
    expect(metaEl?.children[0]?.className).toContain('c2c-tooltip-days-two');
    expect(metaEl?.children[1]?.className).toBe('c2c-tooltip-counts');

    const minimalEl = buildParkTooltipElement(
      makePin(
        { visitLabel: '1/2 Day', operatingCoasterCount: 2, worldClassCount: 0, outsideFilter: true },
        { chain: 'Independent', consensus_rating: null, overview: '   ' }
      )
    ) as unknown as FakeElement;
    const minText = collectText(minimalEl);
    expect(minText).toEqual(['Kings Island', '1/2 Day', '2 coasters', 'Outside active filters']);
    expect(minimalEl.children[1]?.children[0]?.className).toContain('c2c-tooltip-days-half');
    expect(minimalEl.children[1]?.children[1]?.className).toBe('c2c-tooltip-counts');

    const keyBase = buildPinTooltipKey(makePin());
    const keyColorChanged = buildPinTooltipKey(makePin({ fill: '#f59e0b', stroke: '#fde68a' }));
    const keyCountChanged = buildPinTooltipKey(makePin({ worldClassCount: 4 }));
    expect(keyColorChanged).toBe(keyBase);
    expect(keyCountChanged).not.toBe(keyBase);
  });
});
