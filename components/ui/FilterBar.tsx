"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AngleIcon } from "@/components/ui/AngleIcon";
import { fieldControlClass } from "@/components/ui/Field";
import { FILTER_NONE } from "@/lib/filter-params";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export type FilterOption = { value: string; label: string };

export type FilterField = {
  key: string;
  label: string;
  /** multi = varios valores. single = uno. text y date = un valor escrito. */
  type?: "multi" | "single" | "text" | "date";
  options?: FilterOption[];
  placeholder?: string;
  /** Selección inicial. La URL vacía la usa y no se muestra como filtro prendido. */
  baseline?: string[];
};

export function filterToggleClass(on: boolean) {
  return on
    ? "border-ink bg-ink text-white"
    : "border-line bg-paper text-muted hover:text-navy";
}

function sameValues(a: readonly string[], b: readonly string[]) {
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((value) => set.has(value));
}

function selectionActive(field: FilterField, selected: string[] | null | undefined) {
  if (selected == null) return false;
  if (selected.length === 0) return true;
  if (field.baseline && sameValues(selected, field.baseline)) return false;
  return true;
}

function FunnelIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
      <path
        d="M2 3h12l-4.4 5.2v4.3L6.4 14V8.2L2 3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function fieldType(field: FilterField) {
  return field.type ?? "multi";
}

function optionLabel(field: FilterField, value: string) {
  return field.options?.find((option) => option.value === value)?.label ?? value;
}

export function FilterBar({
  fields,
  values,
  onChange,
  aside,
}: {
  fields: FilterField[];
  values: Record<string, string[] | null>;
  onChange: (key: string, values: string[] | null) => void;
  aside?: ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = fields.some((field) => selectionActive(field, values[field.key]));
  const activeField = fields.find((field) => field.key === activeKey) ?? null;
  const drillIn = fields.length > 1;

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      const node = event.target as Node;
      if (buttonRef.current?.contains(node) || menuRef.current?.contains(node)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggleMenu() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      setPos({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 288)),
      });
    }
    setQuery("");
    setActiveKey(fields.length === 1 ? fields[0].key : null);
    setOpen((value) => !value);
  }

  function toggleOption(field: FilterField, value: string) {
    const type = fieldType(field);
    const selected = values[field.key];
    if (type === "single") {
      onChange(field.key, selected?.length === 1 && selected[0] === value ? null : [value]);
      return;
    }
    const all = (field.options ?? []).map((option) => option.value);
    const next = new Set(selected ?? all);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    const picked = [...next];
    if (field.baseline && sameValues(picked, field.baseline)) onChange(field.key, null);
    else if (!field.baseline && picked.length === all.length) onChange(field.key, null);
    else onChange(field.key, picked);
  }

  function clearField(field: FilterField) {
    onChange(field.key, null);
  }

  const pills = fields.flatMap((field) => {
    const selected = values[field.key];
    if (selected == null || !selectionActive(field, selected)) return [];
    const label =
      selected.length === 0
        ? t.common.none
        : selected.length <= 2
          ? selected.map((value) => optionLabel(field, value)).join(", ")
          : fill(t.common.valuesCount, { count: selected.length });
    return [{ field, label }];
  });

  const visibleOptions = activeField
    ? (activeField.options ?? []).filter((option) =>
        option.label.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : [];

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        ref={buttonRef}
        type="button"
        aria-label={t.common.filters}
        aria-expanded={open}
        onClick={toggleMenu}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border ${filterToggleClass(
          active || open,
        )}`}
      >
        <FunnelIcon />
      </button>
      {aside}
      {pills.map((pill) => (
        <span
          key={pill.field.key}
          className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-paper py-0.5 pl-2.5 pr-1 text-sm text-navy"
        >
          <span className="text-muted">{pill.field.label}</span>
          <span className="max-w-48 truncate">{pill.label}</span>
          <button
            type="button"
            aria-label={fill(t.common.removeFilter, { label: pill.field.label })}
            onClick={() => clearField(pill.field)}
            className="rounded-full px-1 text-base leading-none text-muted hover:text-navy"
          >
            ×
          </button>
        </span>
      ))}
      {open
        ? createPortal(
            <div
              ref={menuRef}
              className="fixed z-[120] w-72 rounded-2xl border border-line bg-paper p-2"
              style={{ top: pos.top, left: pos.left }}
            >
              {activeField && drillIn ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveKey(null);
                    setQuery("");
                  }}
                  className="mb-1 flex w-full items-center gap-1 rounded-xl px-2 py-1.5 text-left text-navy hover:bg-canvas"
                >
                  <AngleIcon direction="left" />
                  {activeField.label}
                </button>
              ) : (
                <div className="px-2 py-1.5 text-sm font-medium text-navy">
                  {activeField ? activeField.label : t.common.filters}
                </div>
              )}
              {!activeField ? (
                <div>
                  {fields.map((field) => {
                    const selected = values[field.key];
                    const count = selected ? (selected.length === 0 ? "0" : String(selected.length)) : null;
                    return (
                      <button
                        key={field.key}
                        type="button"
                        onClick={() => {
                          setActiveKey(field.key);
                          setQuery("");
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-navy hover:bg-canvas"
                      >
                        <span className="truncate">{field.label}</span>
                        <span className="flex items-center gap-1 text-muted">
                          {count}
                          <AngleIcon direction="right" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : fieldType(activeField) === "text" || fieldType(activeField) === "date" ? (
                <ValueInput
                  key={`${activeField.key}:${values[activeField.key]?.[0] ?? ""}`}
                  field={activeField}
                  value={values[activeField.key]?.[0] ?? ""}
                  onCommit={(next) => onChange(activeField.key, next ? [next] : null)}
                />
              ) : (
                <div>
                  {fieldType(activeField) === "multi" ? (
                    <div className="flex gap-1 px-2 pb-1 text-sm">
                      <button
                        type="button"
                        className="text-cyan hover:underline"
                        onClick={() =>
                          onChange(
                            activeField.key,
                            activeField.baseline
                              ? (activeField.options ?? []).map((option) => option.value)
                              : null,
                          )
                        }
                      >
                        {t.common.selectAll}
                      </button>
                      <span className="text-line">·</span>
                      <button
                        type="button"
                        className="text-cyan hover:underline"
                        onClick={() => onChange(activeField.key, [])}
                      >
                        {t.common.deselectAll}
                      </button>
                    </div>
                  ) : null}
                  {(activeField.options ?? []).length > 8 ? (
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t.common.search}
                      className={`mb-1 ${fieldControlClass}`}
                    />
                  ) : null}
                  <div className="max-h-56 overflow-auto">
                    {visibleOptions.length === 0 ? (
                      <div className="px-2 py-2 text-muted">{t.common.noMatches}</div>
                    ) : (
                      visibleOptions.map((option) => {
                        const selected = values[activeField.key];
                        const checked =
                          fieldType(activeField) === "single"
                            ? selected?.[0] === option.value
                            : selected == null || selected.includes(option.value);
                        return (
                          <label
                            key={option.value}
                            className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-canvas"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOption(activeField, option.value)}
                            />
                            <span className="min-w-0 truncate text-navy">{option.label}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function ValueInput({
  field,
  value,
  onCommit,
}: {
  field: FilterField;
  value: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const type = fieldType(field);

  return (
    <input
      type={type === "date" ? "date" : "text"}
      value={draft}
      placeholder={field.placeholder}
      className={fieldControlClass}
      onChange={(event) => {
        setDraft(event.target.value);
        if (type === "date") onCommit(event.target.value.trim());
      }}
      onBlur={() => {
        if (type !== "date") onCommit(draft.trim());
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && type !== "date") {
          event.preventDefault();
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          onCommit(draft.trim());
        }
      }}
    />
  );
}

export function UrlFilterBar({
  fields,
  values,
  basePath,
  aside,
}: {
  fields: FilterField[];
  values: Record<string, string[] | null>;
  basePath: string;
  aside?: ReactNode;
}) {
  const router = useRouter();

  function onChange(key: string, next: string[] | null) {
    const params = new URLSearchParams(window.location.search);
    const field = fields.find((item) => item.key === key);
    const multi = fieldType(field ?? { key, label: key }) === "multi";
    params.delete(key);
    if (next && next.length > 0) {
      params.set(key, multi ? next.join(",") : next[0]);
    } else if (next && multi) {
      params.set(key, FILTER_NONE);
    }
    const query = params.toString();
    router.push(query ? `${basePath}?${query}` : basePath, { scroll: false });
  }

  return <FilterBar fields={fields} values={values} onChange={onChange} aside={aside} />;
}
