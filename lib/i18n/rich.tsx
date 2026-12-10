import Link from "next/link";
import type { ReactNode } from "react";

const TOKEN = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;

function renderInline(text: string): ReactNode[] {
  return text.split(TOKEN).map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      const className = "font-medium text-cyan hover:underline";
      if (href.startsWith("/")) {
        return (
          <Link key={index} href={href} className={className}>
            {label}
          </Link>
        );
      }
      return (
        <a key={index} href={href} className={className}>
          {label}
        </a>
      );
    }
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) {
      return (
        <strong key={index} className="font-medium text-ink">
          {bold[1]}
        </strong>
      );
    }
    const code = part.match(/^`([^`]+)`$/);
    if (code) {
      return (
        <span key={index} className="font-mono text-xs">
          {code[1]}
        </span>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n\n/);
  if (blocks.length === 1) return <>{renderInline(blocks[0] ?? "")}</>;
  return (
    <div className="space-y-3">
      {blocks.map((block, index) => (
        <p key={index}>{renderInline(block)}</p>
      ))}
    </div>
  );
}
