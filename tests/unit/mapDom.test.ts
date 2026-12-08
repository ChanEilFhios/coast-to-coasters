import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPinDotElement,
  buildPinLabel,
  buildRingLabelElement,
  buildTooltipElement,
  setMarkerAccessibleLabel,
} from '../../src/ui/map/mapDom';

interface FakeElement {
  tagName: string;
  className: string;
  textContent: string | null;
  style: { backgroundColor: string; borderColor: string; color: string };
  attributes: Record<string, string>;
  setAttribute(name: string, value: string): void;
}

function makeFakeDocument() {
  return {
    createElement(tag: string): FakeElement {
      const attrs: Record<string, string> = {};
      return {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: null,
        style: { backgroundColor: '', borderColor: '', color: '' },
        attributes: attrs,
        setAttribute(name: string, value: string) {
          attrs[name] = value;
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
});
