import type { ReactNode } from 'react';
import {
  parseMarkdownBlocks,
  type MarkdownInlineToken,
} from '../../domain/markdownParser';

interface MarkdownBlockProps {
  content: string;
  size?: 'sm' | 'base';
  className?: string;
}

function renderInlineTokens(tokens: MarkdownInlineToken[]): ReactNode[] {
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {token.text}
        </strong>
      );
    }
    if (token.type === 'italic') {
      return (
        <em key={idx} className="italic text-slate-300">
          {token.text}
        </em>
      );
    }
    if (token.type === 'code') {
      return (
        <code
          key={idx}
          className="bg-slate-800 text-amber-300 px-1.5 py-0.5 rounded text-xs font-mono"
        >
          {token.text}
        </code>
      );
    }
    return <span key={idx}>{token.text}</span>;
  });
}

export default function MarkdownBlock({
  content,
  size = 'base',
  className = '',
}: MarkdownBlockProps) {
  if (!content) return null;

  const blocks = parseMarkdownBlocks(content);
  if (blocks.length === 0) return null;

  const textScale = size === 'sm' ? 'text-xs md:text-sm' : 'text-base md:text-lg';
  const listPadding = size === 'sm' ? 'pl-4 space-y-1 my-1.5' : 'pl-6 space-y-1 my-2';
  const headingScaleH2 = size === 'sm' ? 'text-sm font-bold mt-3 mb-1' : 'text-xl font-bold mt-5 mb-2';
  const headingScaleH3 =
    size === 'sm'
      ? 'text-xs font-bold uppercase tracking-wide mt-2.5 mb-1'
      : 'text-lg font-bold uppercase tracking-wide mt-4 mb-1';

  return (
    <div className={`${textScale} select-text text-slate-300 ${className}`.trim()}>
      {blocks.map((block, idx) => {
        if (block.type === 'h2') {
          return (
            <h2 key={idx} className={`text-slate-100 tracking-tight ${headingScaleH2}`}>
              {block.text}
            </h2>
          );
        }
        if (block.type === 'h3') {
          return (
            <h3 key={idx} className={`text-amber-400 ${headingScaleH3}`}>
              {block.text}
            </h3>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={idx} className={`list-disc ${listPadding}`}>
              {block.items.map((itemTokens, itemIdx) => (
                <li key={itemIdx} className="leading-relaxed">
                  {renderInlineTokens(itemTokens)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="leading-relaxed my-1.5 text-slate-300">
            {renderInlineTokens(block.tokens)}
          </p>
        );
      })}
    </div>
  );
}
