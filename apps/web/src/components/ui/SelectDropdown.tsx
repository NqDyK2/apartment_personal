'use client';

import { CaretDown, Check } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface SelectDropdownProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  icon?: ReactNode;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  onChange: (value: string) => void;
}

export function SelectDropdown({
  id,
  ariaLabel,
  value,
  options,
  placeholder = 'Chọn...',
  disabled = false,
  icon,
  size = 'md',
  align = 'left',
  onChange,
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value) ?? null;

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const triggerHeight = size === 'sm' ? 'h-9 px-3 text-xs' : 'h-11 px-3.5 text-sm';

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white font-medium text-slate-900 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${triggerHeight} ${
          open
            ? 'border-teal-700 ring-2 ring-teal-700/20'
            : 'border-slate-300 hover:border-teal-600/70'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {icon && <span className="shrink-0 text-teal-700">{icon}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <CaretDown
          size={15}
          weight="bold"
          aria-hidden="true"
          className={`shrink-0 text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180 text-teal-700' : ''
          }`}
        />
      </button>

      {open && options.length > 0 && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-40 mt-1.5 max-h-60 min-w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-900/10 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                    size === 'sm' ? 'text-xs' : 'text-sm'
                  } ${
                    isSelected
                      ? 'bg-teal-50 font-semibold text-teal-900'
                      : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="min-w-0 truncate">
                    <span className="block truncate">{opt.label}</span>
                    {opt.description && (
                      <span className="block truncate text-[11px] font-normal text-slate-500">
                        {opt.description}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <Check
                      size={15}
                      weight="bold"
                      className="shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
