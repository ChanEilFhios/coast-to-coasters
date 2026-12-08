import { describe, expect, it } from 'vitest';
import { parseInlineTokens, parseMarkdownBlocks } from '../../src/domain/markdownParser';

describe('domain/markdownParser', () => {
  it('parses mixed bold, italic, and inline code in any order', () => {
    const tokens = parseInlineTokens(
      'Ride `The Beast` with **front row** or *back row* and `Orion` at **night**.'
    );
    expect(tokens).toEqual([
      { type: 'text', text: 'Ride ' },
      { type: 'code', text: 'The Beast' },
      { type: 'text', text: ' with ' },
      { type: 'bold', text: 'front row' },
      { type: 'text', text: ' or ' },
      { type: 'italic', text: 'back row' },
      { type: 'text', text: ' and ' },
      { type: 'code', text: 'Orion' },
      { type: 'text', text: ' at ' },
      { type: 'bold', text: 'night' },
      { type: 'text', text: '.' },
    ]);
  });

  it('preserves unmatched markers as plain text without throwing', () => {
    expect(parseInlineTokens('Unmatched **bold and `code')).toEqual([
      { type: 'text', text: 'Unmatched **bold and `code' },
    ]);
  });

  it('parses headings, lists, paragraphs, CRLF newlines, and blank lines', () => {
    const md = [
      '## Park Title',
      '',
      '### Overview & Vibe',
      'Great regional park.',
      '',
      '- **Shade Rating**: Moderate',
      '* Bring `sunscreen` and *water*',
      '',
      'Stay until close.',
    ].join('\r\n');

    expect(parseMarkdownBlocks(md)).toEqual([
      { type: 'h2', text: 'Park Title' },
      { type: 'h3', text: 'Overview & Vibe' },
      { type: 'paragraph', tokens: [{ type: 'text', text: 'Great regional park.' }] },
      {
        type: 'list',
        items: [
          [
            { type: 'bold', text: 'Shade Rating' },
            { type: 'text', text: ': Moderate' },
          ],
          [
            { type: 'text', text: 'Bring ' },
            { type: 'code', text: 'sunscreen' },
            { type: 'text', text: ' and ' },
            { type: 'italic', text: 'water' },
          ],
        ],
      },
      { type: 'paragraph', tokens: [{ type: 'text', text: 'Stay until close.' }] },
    ]);

    expect(parseMarkdownBlocks('')).toEqual([]);
  });
});
