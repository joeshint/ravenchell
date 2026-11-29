import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLocations, useMainCampus } from '@/hooks/useLookups';
import { useAdminMutation } from '@/hooks/useAdmin';
import { countUsage, deleteRow, saveRow } from '@/services/admin.service';
import { getErrorMessage } from '@/utils/errors';
import { cn } from '@/utils/cn';
import { Card, CardHeader, PageHeader } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Checkbox, FormField, Input, Textarea } from '@/components/common/FormControls';
import { Alert, EmptyState, ErrorState, Skeleton } from '@/components/common/Feedback';
import { ConfirmDialog, Modal } from '@/components/common/Modal';

const locationSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(120),
  description: z.string().trim().max(300),
  isCustodyPoint: z.boolean(),
  isActive: z.boolean(),
});

function LocationDialog({ location, campus, onClose }) {
  const [formError, setFormError] = useState(null);
  const mutation = useAdminMutation((row) => saveRow('campus_locations', row, location?.id), {
    successMessage: location ? 'Location saved.' : 'Location added.',
    silentError: true,
    onSuccess: onClose,
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(locationSchema),
    defaultValues: {
      name: location?.name ?? '',
      description: location?.description ?? '',
      isCustodyPoint: location?.is_custody_point ?? false,
      isActive: location?.is_active ?? true,
    },
  });
  const submit = handleSubmit((v) => {
    setFormError(null);
    mutation.mutate(
      {
        ...(location ? {} : { campus_id: campus.id }),
        name: v.name,
        description: v.description || null,
        is_custody_point: v.isCustodyPoint,
        is_active: v.isActive,
      },
      { onError: (err) => setFormError(getErrorMessage(err)) },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={location ? 'Edit location' : 'New location'}
      description={campus.name}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={mutation.isPending}>
            Save
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        <FormField label="Location name" error={errors.name?.message} required>
          <Input placeholder="e.g. College of Engineering and Information Technology (CEIT)" {...register('name')} />
        </FormField>
        <FormField label="Description" error={errors.description?.message}>
          <Textarea rows={2} {...register('description')} />
        </FormField>
        <FormField hint="Custody points are offices where found items are kept and released (e.g. the UCSS Office).">
          <Checkbox label="Custody point (found items are kept here)" {...register('isCustodyPoint')} />
        </FormField>
        <FormField hint="Inactive locations are hidden from report forms and filters.">
          <Checkbox label="Active" {...register('isActive')} />
        </FormField>
      </form>
    </Modal>
  );
}

export default function AdminLocationsPage() {
  const campus = useMainCampus();
  const locations = useLocations(campus.data?.id, { enabled: Boolean(campus.data?.id) });
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [dialog, setDialog] = useState(null); // location | 'new'
  const [toDelete, setToDelete] = useState(null); // { row, usage }

  const del = useAdminMutation(({ row }) => deleteRow('campus_locations', row.id), {
    successMessage: 'Location deleted.',
    onSuccess: () => setToDelete(null),
  });
  const deactivate = useAdminMutation(({ row }) => saveRow('campus_locations', { is_active: false }, row.id), {
    successMessage: 'Location deactivated.',
    onSuccess: () => setToDelete(null),
  });

  const askDelete = async (row) => {
    try {
      const usage = await countUsage('location_id', row.id);
      setToDelete({ row, usage });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const all = locations.data ?? [];
  const inactiveCount = all.filter((l) => !l.is_active).length;
  const term = query.trim().toLowerCase();
  const rows = all
    .filter((l) => showInactive || l.is_active)
    .filter((l) => !term || l.name.toLowerCase().includes(term))
    // Custody points first; the query already sorts by name.
    .sort((a, b) => Number(b.is_custody_point) - Number(a.is_custody_point));
  const error = campus.error ?? locations.error;
  const pending = campus.isPending || (Boolean(campus.data) && locations.isPending);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Campus locations"
        description="Landmarks within CvSU - Main Campus. Reporters pick the nearest one so items are easy to find."
        actions={
          campus.data && (
            <Button icon={Plus} onClick={() => setDialog('new')}>
              Add location
            </Button>
          )
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={() => (campus.refetch(), locations.refetch())} />
      ) : !pending && !campus.data ? (
        <EmptyState
          icon={Building2}
          title="Main Campus is not set up"
          description="Run the database migrations to create the Main Campus and its locations."
        />
      ) : (
        <Card>
          <CardHeader
            title={campus.data?.name ?? 'Main Campus'}
            description={pending ? undefined : `${all.length - inactiveCount} active locations`}
            action={
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <Input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search locations"
                    aria-label="Search locations"
                    className="w-56 pl-9"
                  />
                </div>
                {inactiveCount > 0 && (
                  <Checkbox
                    label={`Show inactive (${inactiveCount})`}
                    checked={showInactive}
                    onChange={(e) => setShowInactive(e.target.checked)}
                  />
                )}
              </div>
            }
          />
          {pending ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={MapPin}
                title={term ? 'No matching locations' : 'No locations yet'}
                description={term ? 'Try a different name.' : 'Add buildings, offices and landmarks within Main Campus.'}
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((l) => (
                <li key={l.id} className={cn('flex flex-wrap items-center gap-3 px-5 py-3', !l.is_active && 'opacity-60')}>
                  <MapPin className={cn('size-4 shrink-0', l.is_custody_point ? 'text-brand-600' : 'text-slate-400')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">{l.name}</p>
                    {l.description && <p className="text-xs text-slate-500">{l.description}</p>}
                  </div>
                  {l.is_custody_point && <Badge tone="brand">Custody point</Badge>}
                  {!l.is_active && <Badge>Inactive</Badge>}
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" aria-label={`Edit ${l.name}`} title="Edit" onClick={() => setDialog(l)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Delete ${l.name}`} title="Delete" onClick={() => askDelete(l)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {dialog && campus.data && (
        <LocationDialog
          key={dialog === 'new' ? 'new' : dialog.id}
          location={dialog === 'new' ? null : dialog}
          campus={campus.data}
          onClose={() => setDialog(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        tone={toDelete?.usage ? 'primary' : 'danger'}
        title={toDelete?.usage ? 'This location is in use' : 'Delete this location?'}
        confirmLabel={toDelete?.usage ? 'Deactivate instead' : 'Delete'}
        loading={del.isPending || deactivate.isPending}
        onConfirm={() => (toDelete.usage ? deactivate.mutate(toDelete) : del.mutate(toDelete))}
        description={
          toDelete &&
          (toDelete.usage
            ? `“${toDelete.row.name}” is used by ${toDelete.usage} report(s), so it cannot be deleted. Deactivate it to hide it from new reports.`
            : `“${toDelete.row.name}” will be permanently deleted.`)
        }
      />
    </div>
  );
}
