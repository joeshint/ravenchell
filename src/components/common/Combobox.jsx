import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useClickOutside } from '@/hooks/useClickOutside';

/**
 * Type-to-filter dropdown (ARIA combobox + listbox) for long option lists
 * such as the 48 campus locations. Drop-in for <Select> in a FormField.
 *
 * options: [{ value, label }]
 * value / onChange(value): controlled, value '' means nothing selected
 * allLabel: when set, an extra first option with value '' (e.g. "All locations")
 */
export function Combobox({
  id,
  value,
  onChange,
  onBlur,
  options,
  placeholder = 'Select…',
  allLabel,
  invalid,
  disabled,
  className,
  ref,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  'aria-label': ariaLabel,
  emptyText = 'No matches',
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const listId = `${inputId}-list`;
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const allOptions = useMemo(() => (allLabel ? [{ value: '', label: allLabel }, ...options] : options), [allLabel, options]);
  const selected = allOptions.find((o) => o.value === value);
  const term = query.trim().toLowerCase();
  const filtered = term ? allOptions.filter((o) => o.label.toLowerCase().includes(term)) : allOptions;

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  useClickOutside(rootRef, close, open);

  // Keep the highlighted option visible while moving with the keyboard.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    if (disabled) return;
    const idx = filtered.findIndex((o) => o.value === value);
    setActive(idx >= 0 ? idx : 0);
    setOpen(true);
  };

  const choose = (option) => {
    onChange?.(option.value);
    close();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return openList();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (filtered.length ? (i + step + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter') {
      if (open && filtered[active]) {
        e.preventDefault();
        choose(filtered[active]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation(); // don't close a surrounding modal
        close();
      }
    } else if (e.key === 'Tab') {
      close();
    }
  };

  const isInvalid = invalid || ariaInvalid;

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        ref={ref}
        id={inputId}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={isInvalid || undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        value={open ? query : (selected?.label ?? '')}
        placeholder={open && selected ? selected.label : placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!open) setOpen(true);
        }}
        onFocus={openList}
        onClick={() => !open && openList()}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={cn(
          'block h-10 w-full truncate rounded-lg border bg-white pr-16 pl-9 text-sm text-slate-900 shadow-card placeholder:text-slate-400',
          'transition-colors focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50',
          isInvalid
            ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
            : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/20',
        )}
      />
      <div className="absolute inset-y-0 right-1 flex items-center">
        {value && !disabled && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              onChange?.('');
              close();
            }}
            className="flex size-7 items-center justify-center rounded text-slate-400 hover:text-slate-600"
            aria-label="Clear selection"
          >
            <X className="size-4" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => (open ? close() : openList())}
          className="flex size-7 items-center justify-center rounded text-slate-400 hover:text-slate-600"
          aria-label={open ? 'Close options' : 'Show options'}
        >
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
        </button>
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-pop"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">{emptyText}</li>
          ) : (
            filtered.map((o, i) => (
              <li
                key={o.value || '__all'}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={o.value === value}
                onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm',
                  i === active ? 'bg-brand-50 text-brand-900' : 'text-slate-700',
                  !o.value && 'text-slate-500',
                )}
              >
                <span className="flex-1">{o.label}</span>
                {o.value === value && <Check className="size-4 shrink-0 text-brand-600" aria-hidden="true" />}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
