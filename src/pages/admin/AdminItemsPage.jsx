import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Archive, CheckCircle2, FileSearch, PackageCheck, Search } from 'lucide-react';
import { useAdminList, useAdminMutation, useStatusCounts } from '@/hooks/useAdmin';
import { useCategories, useMainCampusLocations } from '@/hooks/useLookups';
import { ADMIN_PAGE_SIZE, listAdminItems, reviewFoundItem, reviewLostItem } from '@/services/admin.service';
import { FOUND_STATUS, LOST_STATUS } from '@/lib/constants';
import { formatDate } from '@/utils/format';
import { formatSort, parseSort } from '@/utils/sort';
import { PageHeader } from '@/components/common/Card';
import { StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/common/FormControls';
import { Combobox } from '@/components/common/Combobox';
import { Tabs } from '@/components/common/Tabs';
import { Pagination } from '@/components/common/Pagination';
import { ConfirmDialog } from '@/components/common/Modal';
import { DataTable } from '@/components/admin/DataTable';
import { ItemReviewModal } from '@/components/admin/ItemReviewModal';
import { WaitingTime } from '@/components/admin/WaitingTime';
import { ItemThumb } from '@/components/items/ItemThumb';

const CONFIG = {
  lost: {
    title: 'Lost items',
    description: 'Approve, reject, resolve or archive lost-item reports.',
    icon: FileSearch,
    table: 'lost_items',
    statuses: LOST_STATUS,
    pending: 'pending',
    dateKey: 'date_lost',
    tabs: ['pending', 'approved', 'resolved', 'rejected', 'archived'],
    canArchive: (r) => r.status !== 'archived',
    review: reviewLostItem,
  },
  found: {
    title: 'Found items',
    description: 'Verify found items before they are listed, and manage their lifecycle.',
    icon: PackageCheck,
    table: 'found_items',
    statuses: FOUND_STATUS,
    pending: 'pending_verification',
    dateKey: 'date_found',
    tabs: ['pending_verification', 'verified', 'claimed', 'released', 'rejected', 'archived'],
    // Mirrors admin_review_found_item: an item with an approved claim must be released first.
    canArchive: (r) => !['archived', 'claimed'].includes(r.status),
    review: reviewFoundItem,
  },
};

/** Runs one RPC per row; reports how many succeeded instead of stopping at the first error. */
async function runBulk(rows, fn) {
  const results = await Promise.allSettled(rows.map(fn));
  const failed = results.filter((r) => r.status === 'rejected').length;
  if (failed === rows.length) throw results.find((r) => r.status === 'rejected').reason;
  return { done: rows.length - failed, failed };
}

export default function AdminItemsPage({ type }) {
  const cfg = CONFIG[type];
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState(null);
  const [checked, setChecked] = useState([]);
  const [bulk, setBulk] = useState(null); // { action, rows }
  const { data: locations = [] } = useMainCampusLocations();
  const { data: categories = [] } = useCategories();
  const counts = useStatusCounts(cfg.table, cfg.tabs);

  const filters = useMemo(
    () => ({
      q: params.get('q') ?? params.get('ref') ?? '',
      status: params.get('status') ?? '',
      location: params.get('location') ?? '',
      category: params.get('category') ?? '',
      sort: parseSort(params.get('sort')),
      page: Math.max(1, Number(params.get('page')) || 1),
    }),
    [params],
  );
  const [search, setSearch] = useState(filters.q);
  const list = useAdminList(`${type}-items`, (p) => listAdminItems(type, p), filters);

  const update = (patch) => {
    setChecked([]);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('ref');
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)));
        if (!('page' in patch)) next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  const bulkMutation = useAdminMutation(({ action, rows }) => runBulk(rows, (r) => cfg.review(r.id, action)), {
    successMessage: ({ done, failed }, { action }) =>
      `${done} report${done === 1 ? '' : 's'} ${action === 'approve' ? 'approved' : 'archived'}` +
      (failed ? ` · ${failed} could not be changed` : '.'),
    onSuccess: () => {
      setBulk(null);
      setChecked([]);
    },
  });

  // Keep the open item in sync with refreshed list data (status changes after an action).
  const current = selected ? (list.data?.rows.find((r) => r.id === selected.id) ?? selected) : null;
  const totalAll = counts.data ? Object.values(counts.data).reduce((a, b) => a + b, 0) : undefined;
  const hasFilters = Boolean(filters.q || filters.location || filters.category);

  const columns = [
    {
      key: 'item',
      header: 'Item',
      sortKey: 'item_name',
      mobile: 'primary',
      render: (r) => (
        <div className="flex items-center gap-3">
          <ItemThumb path={r.image_path} className="size-10" />
          <div className="min-w-0">
            <p className="max-w-56 truncate font-medium text-slate-900">{r.item_name}</p>
            <p className="font-mono text-xs text-slate-500">{r.reference_no}</p>
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (r) => r.category?.name ?? '—' },
    {
      key: 'location',
      header: 'Location',
      render: (r) => (
        <span className="block max-w-48 truncate" title={r.location?.name}>
          {r.location?.name ?? '—'}
        </span>
      ),
    },
    {
      key: 'reporter',
      header: type === 'lost' ? 'Reporter' : 'Finder',
      mobile: 'hidden',
      render: (r) => (
        <div className="max-w-48">
          <p className="truncate">{r.reporter?.full_name}</p>
          <p className="truncate text-xs text-slate-500">{r.reporter?.institutional_email}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: type === 'lost' ? 'Date lost' : 'Date found',
      sortKey: cfg.dateKey,
      className: 'whitespace-nowrap',
      render: (r) => formatDate(r[cfg.dateKey]),
    },
    {
      key: 'submitted',
      header: 'Submitted',
      sortKey: 'created_at',
      render: (r) => <WaitingTime value={r.created_at} waiting={r.status === cfg.pending} />,
    },
    { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <StatusBadge type={type} status={r.status} /> },
  ];

  const tabOptions = [
    ...cfg.tabs.map((s) => ({ value: s, label: cfg.statuses[s].label, count: counts.data?.[s] })),
    { value: '', label: 'All', count: totalAll },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={cfg.title} description={cfg.description} />

      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <Tabs
          label="Report status"
          value={filters.status}
          onChange={(v) => update({ status: v })}
          options={tabOptions}
          highlight={cfg.pending}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <form
          role="search"
          className="relative min-w-60 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: search.trim() });
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <label htmlFor="admin-item-search" className="sr-only">
            Search
          </label>
          <Input
            id="admin-item-search"
            type="search"
            className="pl-9"
            placeholder="Item name or reference no. — press Enter"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!e.target.value) update({ q: '' });
            }}
          />
        </form>
        <Combobox
          aria-label="Location"
          className="w-full sm:w-64"
          value={filters.location}
          onChange={(v) => update({ location: v })}
          allLabel="All locations"
          placeholder="All locations"
          options={locations.filter((l) => !l.is_custody_point).map((l) => ({ value: l.id, label: l.name }))}
        />
        <Select aria-label="Category" className="w-full sm:w-48" value={filters.category} onChange={(e) => update({ category: e.target.value })}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <DataTable
        caption={cfg.title}
        columns={columns}
        rows={list.data?.rows ?? []}
        isPending={list.isPending}
        isError={list.isError}
        error={list.error}
        onRetry={list.refetch}
        dimmed={list.isPlaceholderData}
        onRowClick={setSelected}
        rowLabel={(r) => `${r.item_name} (${r.reference_no})`}
        sort={filters.sort}
        onSortChange={(s) => update({ sort: formatSort(s) })}
        selectable
        selectedIds={checked}
        onSelectedIdsChange={setChecked}
        isRowSelectable={cfg.canArchive}
        bulkActions={(rows) => {
          const pending = rows.filter((r) => r.status === 'pending');
          return (
            <>
              {type === 'lost' && pending.length > 0 && (
                <Button size="sm" icon={CheckCircle2} onClick={() => setBulk({ action: 'approve', rows: pending })}>
                  Approve {pending.length}
                </Button>
              )}
              <Button size="sm" variant="outline" icon={Archive} onClick={() => setBulk({ action: 'archive', rows })}>
                Archive {rows.length}
              </Button>
            </>
          );
        }}
        empty={{
          icon: cfg.icon,
          title: filters.status ? `No “${cfg.statuses[filters.status]?.label.toLowerCase()}” reports` : 'No reports found',
          description: hasFilters ? 'Try a different search or filter.' : 'Reports will appear here.',
        }}
      />
      {list.data && (
        <Pagination page={filters.page} pageSize={ADMIN_PAGE_SIZE} total={list.data.total} onPageChange={(p) => update({ page: p > 1 ? p : '' })} />
      )}

      {current && <ItemReviewModal key={current.id} type={type} item={current} onClose={() => setSelected(null)} />}

      <ConfirmDialog
        open={Boolean(bulk)}
        onClose={() => setBulk(null)}
        tone={bulk?.action === 'archive' ? 'danger' : 'primary'}
        title={`${bulk?.action === 'approve' ? 'Approve' : 'Archive'} ${bulk?.rows.length ?? 0} report(s)?`}
        confirmLabel={bulk?.action === 'approve' ? 'Approve and list' : 'Archive'}
        loading={bulkMutation.isPending}
        onConfirm={() => bulkMutation.mutate(bulk)}
        description={
          bulk?.action === 'approve'
            ? 'They will be listed publicly and the reporters will be notified. Check each photo and description first.'
            : 'Archived reports are hidden from the listings but kept in the records. You can restore them later from the review window.'
        }
      >
        {bulk && (
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs">
            {bulk.rows.map((r) => (
              <li key={r.id} className="flex justify-between gap-3">
                <span className="truncate text-slate-700">{r.item_name}</span>
                <span className="shrink-0 font-mono text-slate-500">{r.reference_no}</span>
              </li>
            ))}
          </ul>
        )}
      </ConfirmDialog>
    </div>
  );
}
