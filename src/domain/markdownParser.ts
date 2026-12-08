export interface MarkdownInlineToken {
  type: 'text' | 'bold' | 'italic' | 'code';
  text: string;
}

export type MarkdownBlockNode =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'list'; items: MarkdownInlineToken[][] }
  | { type: 'paragraph'; tokens: MarkdownInlineToken[] };

const INLINE_TOKEN_RE = /\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`/g;

export function parseInlineTokens(text: string): MarkdownInlineToken[] {
  if (!text) return [];
  const tokens: MarkdownInlineToken[] = [];
  let cursor = 0;

  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > cursor) {
      tokens.push({ type: 'text', text: text.slice(cursor, match.index) });
    }
    const boldText = match[1];
    const italicText = match[2];
    const codeText = match[3];
    if (boldText !== undefined) {
      tokens.push({ type: 'bold', text: boldText });
    } else if (italicText !== undefined) {
      tokens.push({ type: 'italic', text: italicText });
    } else if (codeText !== undefined) {
      tokens.push({ type: 'code', text: codeText });
    }
    cursor = match.index + match[0].length;
  }

  if (cursor < text.length) {
    tokens.push({ type: 'text', text: text.slice(cursor) });
  }
  return tokens;
}

export function parseMarkdownBlocks(content: string): MarkdownBlockNode[] {
  if (!content) return [];

  const lines = content.split(/\r?\n/);
  const blocks: MarkdownBlockNode[] = [];
  let currentList: MarkdownInlineToken[][] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList });
      currentList = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith('### ')) {
      flushList();
      blocks.push({ type: 'h3', text: line.replace(/^###\s+/, '') });
      continue;
    }

    if (line.startsWith('## ')) {
      flushList();
      blocks.push({ type: 'h2', text: line.replace(/^##\s+/, '') });
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      currentList.push(parseInlineTokens(line.replace(/^[-*]\s+/, '')));
      continue;
    }

    flushList();
    blocks.push({ type: 'paragraph', tokens: parseInlineTokens(line) });
  }

  flushList();
  return blocks;
}
