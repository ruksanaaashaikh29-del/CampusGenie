import type { ReactNode } from 'react';

interface SafeFormattedTextProps {
  text: string;
}

const INLINE_TOKEN_PATTERN = /(\*\*[^*]+\*\*|\[[A-Z0-9-]+,[^\]]+\])/g;

function renderInline(line: string, keyPrefix: string): ReactNode[] {
  const parts = line.split(INLINE_TOKEN_PATTERN);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[var(--color-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (
      part.startsWith('[') &&
      part.endsWith(']') &&
      (part.startsWith('[NIT-') || part.startsWith('[CG-'))
    ) {
      return (
        <span
          key={key}
          className="font-mono text-[0.82em] text-[var(--color-accent)]"
        >
          {part}
        </span>
      );
    }
    return part;
  });
}

/**
 * Renders plain text, simple bullet/numbered lists, bold emphasis, and
 * bracketed Northstar citation labels strictly as React nodes (never raw HTML).
 */
export function SafeFormattedText({ text }: SafeFormattedTextProps) {
  const blocks = text
    .replaceAll('\r\n', '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className="space-y-3 text-[15px] leading-[1.68] text-[var(--color-ink)]">
      {blocks.map((block, blockIndex) => {
        const lines = block
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);

        const isBulletList =
          lines.length > 0 && lines.every((line) => /^[-*•]\s+/.test(line));
        if (isBulletList) {
          return (
            <ul
              key={`ul-${blockIndex}`}
              className="list-disc space-y-1.5 pl-5 marker:text-[var(--color-ink-subtle)]"
            >
              {lines.map((line, lineIndex) => (
                <li key={`li-${blockIndex}-${lineIndex}`}>
                  {renderInline(
                    line.replace(/^[-*•]\s+/, ''),
                    `li-${blockIndex}-${lineIndex}`,
                  )}
                </li>
              ))}
            </ul>
          );
        }

        const isOrderedList =
          lines.length > 0 && lines.every((line) => /^\d+[.)]\s+/.test(line));
        if (isOrderedList) {
          return (
            <ol
              key={`ol-${blockIndex}`}
              className="list-decimal space-y-1.5 pl-5 marker:text-[var(--color-ink-subtle)]"
            >
              {lines.map((line, lineIndex) => (
                <li key={`oli-${blockIndex}-${lineIndex}`}>
                  {renderInline(
                    line.replace(/^\d+[.)]\s+/, ''),
                    `oli-${blockIndex}-${lineIndex}`,
                  )}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`p-${blockIndex}`} className="whitespace-pre-wrap">
            {lines.map((line, lineIndex) => (
              <span key={`line-${blockIndex}-${lineIndex}`}>
                {lineIndex > 0 && <br />}
                {renderInline(line, `p-${blockIndex}-${lineIndex}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
