"use client";

import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  function show() {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 280;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const below = rect.bottom + 6;
    const top = below + 72 > window.innerHeight ? Math.max(8, rect.top - 72) : below;
    setPos({ top, left });
    setOpen(true);
  }

  return (
    <span
      ref={anchor}
      className="inline-flex max-w-full"
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
      onFocus={show}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open
        ? createPortal(
            <span
              role="tooltip"
              className="pointer-events-none fixed z-[80] w-max max-w-[17.5rem] rounded-xl border border-line bg-paper px-2.5 py-1.5 text-sm font-normal normal-case text-ink shadow-lg"
              style={{ top: pos.top, left: pos.left }}
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
