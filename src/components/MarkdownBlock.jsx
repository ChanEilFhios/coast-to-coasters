import React from 'react';

/**
 * Lightweight pure-JS Markdown renderer formatted with outdoor-legible text-lg typography.
 * Supports headings (###, ##), bullet points (- **Label**: value), bold/italic spans, and paragraphs.
 */
export default function MarkdownBlock({ content, className = '' }) {
  if (!content || typeof content !== 'string') return null;

  const lines = content.split('\n');
  const renderedElements = [];
  let currentList = [];

  const flushList = (key) => {
    if (currentList.length > 0) {
      renderedElements.push(
        <ul key={`ul-${key}`} className="list-disc pl-6 space-y-1 my-2">
          {currentList.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {formatInlineText(item)}
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();

    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(idx);
      renderedElements.push(
        <h3
          key={`h3-${idx}`}
          className="text-lg font-bold text-amber-500 uppercase tracking-wide mt-4 mb-1"
        >
          {line.replace(/^###\s+/, '')}
        </h3>
      );
      return;
    }

    if (line.startsWith('## ')) {
      flushList(idx);
      renderedElements.push(
        <h2
          key={`h2-${idx}`}
          className="text-xl font-bold text-slate-100 tracking-tight mt-5 mb-2"
        >
          {line.replace(/^##\s+/, '')}
        </h2>
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      currentList.push(line.replace(/^[-*]\s+/, ''));
      return;
    }

    flushList(idx);
    renderedElements.push(
      <p key={`p-${idx}`} className="leading-relaxed my-2 text-slate-300">
        {formatInlineText(line)}
      </p>
    );
  });

  flushList('final');

  return (
    <div className={`text-base md:text-lg select-text ${className}`}>
      {renderedElements}
    </div>
  );
}

function formatInlineText(text) {
  // Regex matches bold (**bold**), bold-italic (***text***), or inline code (`code`)
  const parts = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Bold matching
    const boldMatch = remaining.match(/^([\s\S]*?)\*\*(.+?)\*\*([\s\S]*)$/);
    if (boldMatch) {
      if (boldMatch[1]) {
        parts.push(<span key={key++}>{boldMatch[1]}</span>);
      }
      parts.push(
        <strong key={key++} className="font-semibold text-slate-100">
          {boldMatch[2]}
        </strong>
      );
      remaining = boldMatch[3];
      continue;
    }

    // Italic matching
    const italicMatch = remaining.match(/^([\s\S]*?)\*(.+?)\*([\s\S]*)$/);
    if (italicMatch) {
      if (italicMatch[1]) {
        parts.push(<span key={key++}>{italicMatch[1]}</span>);
      }
      parts.push(
        <em key={key++} className="italic text-slate-300">
          {italicMatch[2]}
        </em>
      );
      remaining = italicMatch[3];
      continue;
    }

    // Code matching
    const codeMatch = remaining.match(/^([\s\S]*?)`(.+?)`([\s\S]*)$/);
    if (codeMatch) {
      if (codeMatch[1]) {
        parts.push(<span key={key++}>{codeMatch[1]}</span>);
      }
      parts.push(
        <code
          key={key++}
          className="bg-slate-800 text-amber-300 px-1.5 py-0.5 rounded text-sm font-mono"
        >
          {codeMatch[2]}
        </code>
      );
      remaining = codeMatch[3];
      continue;
    }

    parts.push(<span key={key++}>{remaining}</span>);
    break;
  }

  return parts;
}
