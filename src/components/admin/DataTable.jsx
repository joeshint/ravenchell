import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { EmptyState, ErrorState, Skeleton } from '@/components/common/Feedback';

/** Clicks on these inside a row do their own thing instead of opening the row. */
const INTERACTIVE = 'a, button, input, select, textarea, label, [role="button"], [data-no-row-click]';

/**
 * Accessible admin table.
 *
 * columns: [{
 *   key, header, render?(row), className?, headerClassName?,
 *   sortKey?   — makes the header a sort toggle (server or client side, via onSortChange)
 *   label?     — text label for the phone card layout when `header` is not a string
 *   mobile?    — 'primary' (card title) | 'hidden' | 'footer' (actions row); default: label/value pair
 * }]
 *
 * Optional behaviour:
 *   onRowClick(row)                       — whole row opens the record (Enter/Space too)
 *   sort { key, dir }, onSortChange(sort) — sortable headers
 *   selectable, selectedIds, onSelectedIdsChange, isRowSelectable(row), bulkActions(rows)
 *   rowClassName(row)                     — e.g. highlight overdue rows
 *
 * Wide tables scroll inside their card, never the page. Below `md` every row
 * becomes a card so nothing needs horizontal scrolling on a phone.
 */
export function DataTable({
  columns,
  rows,
  isPending,
  isError,
  error,
  onRetry,
  empty,
  rowKey = 'id',
  dimmed = false,
  caption,
  onRowClick,
  rowLabel,
  sort,
  onSortChange,
  selectable = false,
  selectedIds = [],
  onSelectedIdsChange,
  isRowSelectable = () => true,
  bulkActions,
  rowClassName,
}) {
  if (isError) return <ErrorState error={error} onRetry={onRetry} />;

  const selectableRows = selectable ? rows.filter(isRowSelectable) : [];
  const selectedSet = new Set(selectedIds);
  const selectedRows = rows.filter((r) => selectedSet.has(r[rowKey]));
  const allSelected = selectableRows.length > 0 && selectableRows.every((r) => selectedSet.has(r[rowKey]));
  const someSelected = selectedRows.length > 0 && !allSelected;

  const toggleRow = (row) => {
    const id = row[rowKey];
    onSelectedIdsChange?.(selectedSet.has(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };
  const toggleAll = () => onSelectedIdsChange?.(allSelected ? [] : selectableRows.map((r) => r[rowKey]));

  const toggleSort = (col) => {
    if (!onSortChange) return;
    const dir = sort?.key === col.sortKey && sort.dir === 'asc' ? 'desc' : 'asc';
    onSortChange({ key: col.sortKey, dir });
  };

  const rowProps = (row) =>
    onRowClick
      ? {
          tabIndex: 0,
          'aria-label': rowLabel?.(row),
          onClick: (e) => {
            if (e.target.closest(INTERACTIVE)) return;
            onRowClick(row);
          },
          onKeyDown: (e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onRowClick(row);
            }
          },
        }
      : {};

  const checkbox = (row) =>
    isRowSelectable(row) ? (
      <input
        type="checkbox"
        className="size-4 cursor-pointer rounded border-slate-300 accent-brand-600"
        checked={selectedSet.has(row[rowKey])}
        onChange={() => toggleRow(row)}
        aria-label={`Select ${rowLabel?.(row) ?? 'row'}`}
      />
    ) : (
      <span className="block size-4" aria-hidden="true" />
    );

  const primaryCol = columns.find((c) => c.mobile === 'primary') ?? columns[0];
  const footerCols = columns.filter((c) => c.mobile === 'footer');
  const detailCols = columns.filter((c) => c !== primaryCol && !footerCols.includes(c) && c.mobile !== 'hidden');
  const cellValue = (c, row) => (c.render ? c.render(row) : row[c.key]);
  const labelOf = (c) => c.label ?? (typeof c.header === 'string' ? c.header : '');

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      {selectable && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-brand-100 bg-brand-50 px-4 py-2.5 text-sm">
          <span className="font-medium text-brand-900">{selectedRows.length} selected</span>
          <div className="flex flex-wrap gap-2">{bulkActions?.(selectedRows)}</div>
          <button
            type="button"
            onClick={() => onSelectedIdsChange?.([])}
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-brand-800 hover:text-brand-900"
          >
            <X className="size-3.5" /> Clear selection
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------ desktop */}
      <div className="hidden max-h-[70vh] overflow-auto md:block">
        <table className={cn('w-full text-left text-sm', dimmed && 'opacity-60 transition-opacity')}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase shadow-[0_1px_0_var(--color-slate-200)]">
            <tr>
              {selectable && (
                <th scope="col" className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    className="size-4 cursor-pointer rounded border-slate-300 accent-brand-600"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={toggleAll}
                    disabled={selectableRows.length === 0}
                    aria-label="Select all rows on this page"
                  />
                </th>
              )}
              {columns.map((c) => {
                const active = c.sortKey && sort?.key === c.sortKey;
                const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn('px-4 py-3 whitespace-nowrap', c.headerClassName)}
                  >
                    {c.sortKey && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c)}
                        className={cn(
                          '-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 uppercase hover:bg-slate-200/60 hover:text-slate-700',
                          active && 'text-slate-800',
                        )}
                      >
                        {c.header}
                        <Icon className={cn('size-3.5', !active && 'opacity-40')} aria-hidden="true" />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
              {onRowClick && <th scope="col" className="w-8" aria-hidden="true" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isPending
              ? Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    {selectable && <td className="px-4 py-3.5" />}
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-full max-w-40" />
                      </td>
                    ))}
                    {onRowClick && <td />}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={row[rowKey]}
                    {...rowProps(row)}
                    className={cn(
                      'group transition-colors',
                      onRowClick
                        ? 'cursor-pointer hover:bg-brand-50/40 focus-visible:bg-brand-50/60 focus-visible:outline-none'
                        : 'hover:bg-slate-50/70',
                      selectedSet.has(row[rowKey]) && 'bg-brand-50/50',
                      rowClassName?.(row),
                    )}
                  >
                    {selectable && <td className="px-4 py-3">{checkbox(row)}</td>}
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-4 py-3 align-middle text-slate-700', c.className)}>
                        {cellValue(c, row)}
                      </td>
                    ))}
                    {onRowClick && (
                      <td className="pr-3 text-slate-300 group-hover:text-brand-600" aria-hidden="true">
                        <ChevronRight className="size-4" />
                      </td>
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {/* ------------------------------------------------------------- phones */}
      <div className={cn('md:hidden', dimmed && 'opacity-60 transition-opacity')}>
        {selectable && selectableRows.length > 0 && !isPending && (
          <label className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300 accent-brand-600"
              checked={allSelected}
              onChange={toggleAll}
            />
            Select all on this page
          </label>
        )}
        <ul className="divide-y divide-slate-100">
          {isPending
            ? Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="space-y-2 p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </li>
              ))
            : rows.map((row) => (
                <li
                  key={row[rowKey]}
                  {...rowProps(row)}
                  className={cn(
                    'space-y-3 p-4',
                    onRowClick && 'cursor-pointer active:bg-slate-50',
                    selectedSet.has(row[rowKey]) && 'bg-brand-50/50',
                    rowClassName?.(row),
                  )}
                >
                  <div className="flex items-start gap-3">
                    {selectable && <div className="pt-0.5">{checkbox(row)}</div>}
                    <div className="min-w-0 flex-1">{cellValue(primaryCol, row)}</div>
                    {onRowClick && <ChevronRight className="mt-1 size-4 shrink-0 text-slate-300" aria-hidden="true" />}
                  </div>
                  {detailCols.length > 0 && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      {detailCols.map((c) => (
                        <div key={c.key} className="min-w-0">
                          <dt className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{labelOf(c)}</dt>
                          <dd className="mt-0.5 min-w-0 text-slate-700">{cellValue(c, row)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {footerCols.length > 0 && (
                    <div className="flex flex-wrap justify-end gap-2">
                      {footerCols.map((c) => (
                        <div key={c.key}>{cellValue(c, row)}</div>
                      ))}
                    </div>
                  )}
                </li>
              ))}
        </ul>
      </div>

      {!isPending && rows.length === 0 && (
        <div className="p-4">
          <EmptyState className="border-0 bg-transparent" {...empty} />
        </div>
      )}
    </div>
  );
}
