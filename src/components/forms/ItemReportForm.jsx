import { useEffect, useRef, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { EyeOff, MapPin, Save, ShieldCheck } from 'lucide-react';
import { itemSchemas } from '@/schemas/item.schema';
import { useCategories, useMainCampusLocations } from '@/hooks/useLookups';
import { manilaToday } from '@/utils/format';
import { itemImageUrl } from '@/utils/storage';
import { cn } from '@/utils/cn';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { FormField, Input, Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Combobox } from '@/components/common/Combobox';
import { Alert, ErrorState, Skeleton } from '@/components/common/Feedback';
import { FileDropzone } from './FileDropzone';

/**
 * Lost / found report form (create and edit). Purely UI: the parent receives
 * (values, image) in onSubmit, where image = { file, keepExisting }.
 *
 * The system covers CvSU Main Campus only, so the campus is filled in
 * automatically and the reporter just picks the nearest landmark.
 *
 * The form mounts only after the dropdown options exist; otherwise a native
 * <select> cannot show its default value (visible when editing a report).
 *
 * `compact` renders flat sections (for use inside a modal) instead of cards.
 */
export function ItemReportForm(props) {
  const categories = useCategories({ activeOnly: true });
  const locations = useMainCampusLocations();
  const error = categories.error ?? locations.error;

  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          categories.refetch();
          locations.refetch();
        }}
      />
    );
  }
  if (categories.isPending || locations.isPending) {
    return (
      <div className="space-y-6">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className={cn('rounded-xl', props.compact ? 'h-36' : 'h-56')} />
        ))}
      </div>
    );
  }
  if (!locations.campus) {
    return <ErrorState title="Campus not configured" error="Ask an administrator to set up the Main Campus locations." />;
  }
  return <ItemReportFormInner {...props} campus={locations.campus} locations={locations.data ?? []} />;
}

/**
 * Combobox bound to react-hook-form. A direct child of FormField, so it
 * receives the field's id, aria-* and `invalid` props.
 */
function ControlledCombobox({ control, name, ...props }) {
  const {
    field: { ref, value, onChange, onBlur },
  } = useController({ control, name });
  return <Combobox ref={ref} value={value ?? ''} onChange={onChange} onBlur={onBlur} {...props} />;
}

function Section({ compact, title, description, children, className }) {
  if (compact) {
    return (
      <section className="space-y-4 border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
        <div className={className}>{children}</div>
      </section>
    );
  }
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody className={className}>{children}</CardBody>
    </Card>
  );
}

function ItemReportFormInner({
  type,
  defaultValues,
  existingImagePath,
  onSubmit,
  submitLabel,
  onCancel,
  formError,
  compact = false,
  campus,
  locations,
}) {
  const isLost = type === 'lost';
  const [file, setFile] = useState(null);
  const [keepExisting, setKeepExisting] = useState(Boolean(existingImagePath));
  const errorRef = useRef(null);
  useEffect(() => {
    if (formError) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [formError]);

  const places = locations.filter((l) => !l.is_custody_point);
  const placeOptions = places.map((l) => ({ value: l.id, label: l.name }));
  const custodyPoints = locations.filter((l) => l.is_custody_point);

  // Reports always belong to the main campus. An older report from another
  // campus is moved over, and its location must then be picked again.
  const sameCampus = !defaultValues?.campusId || defaultValues.campusId === campus.id;
  const keepLocation = sameCampus && places.some((l) => l.id === defaultValues?.locationId);
  const keepCustody = sameCampus && custodyPoints.some((l) => l.id === defaultValues?.custodyLocationId);
  const initialValues = {
    ...defaultValues,
    campusId: campus.id,
    locationId: keepLocation ? defaultValues.locationId : '',
    ...(isLost ? {} : { custodyLocationId: keepCustody ? defaultValues.custodyLocationId : (custodyPoints[0]?.id ?? '') }),
  };

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(itemSchemas[type]), defaultValues: initialValues });
  const { data: categories = [] } = useCategories({ activeOnly: true });

  const submit = (values) => onSubmit(values, { file, keepExisting: !file && keepExisting });
  const grid = 'grid gap-5 sm:grid-cols-2';

  return (
    <form onSubmit={handleSubmit(submit)} className={compact ? 'space-y-5' : 'space-y-6'} noValidate>
      {formError && (
        <div ref={errorRef}>
          <Alert tone="error">{formError}</Alert>
        </div>
      )}

      <Section compact={compact} title="Item information" description={isLost ? 'What did you lose?' : 'What did you find?'} className={grid}>
        <FormField label="Item name" error={errors.itemName?.message} required className="sm:col-span-2">
          <Input placeholder={isLost ? 'e.g. Black Samsung phone' : 'e.g. Black smartphone'} {...register('itemName')} />
        </FormField>
        <FormField label="Category" error={errors.categoryId?.message} required className="sm:col-span-2">
          <Select placeholder="Select a category" {...register('categoryId')}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          label="Description"
          error={errors.description?.message}
          required
          className="sm:col-span-2"
          hint={
            isLost
              ? 'Color, brand, size, and anything that helps others recognise it.'
              : 'Keep it general (color, type, brand). Put serial numbers, contents or names in the private section below.'
          }
        >
          <Textarea rows={compact ? 3 : 4} {...register('description')} />
        </FormField>
      </Section>

      <Section
        compact={compact}
        title="Where and when"
        description={`${isLost ? 'Where was it last seen?' : 'Where did you find it?'} Pick the nearest landmark within CvSU Main Campus.`}
        className={grid}
      >
        <FormField label={isLost ? 'Date lost' : 'Date found'} error={errors.date?.message} required>
          <Input type="date" max={manilaToday()} {...register('date')} />
        </FormField>
        <FormField label={isLost ? 'Approximate time lost' : 'Approximate time found'} error={errors.time?.message}>
          <Input type="time" {...register('time')} />
        </FormField>
        <FormField
          label={isLost ? 'Nearest location (last seen)' : 'Nearest location (where found)'}
          error={errors.locationId?.message}
          required
          className="sm:col-span-2"
        >
          <ControlledCombobox
            control={control}
            name="locationId"
            options={placeOptions}
            placeholder="Type to search, e.g. CEIT, Library, Gate 1"
          />
        </FormField>
        <FormField
          label="Location details"
          error={errors.locationDetails?.message}
          hint="Room, floor, or landmark — e.g. “CEIT Bldg, Room 204, near the window”"
          className="sm:col-span-2"
        >
          <Input {...register('locationDetails')} />
        </FormField>
        {!isLost &&
          (custodyPoints.length === 1 ? (
            <div className="sm:col-span-2">
              <input type="hidden" {...register('custodyLocationId')} />
              <div className="flex gap-3 rounded-lg border border-brand-200 bg-brand-50/60 p-3.5 text-sm">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
                <div>
                  <p className="font-medium text-slate-900">Turn the item in to the {custodyPoints[0].name}</p>
                  <p className="mt-0.5 text-slate-600">
                    {custodyPoints[0].description ?? 'Found items are kept there until they are released to their owners.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <FormField
              label="Where is the item now?"
              error={errors.custodyLocationId?.message}
              required
              hint="Turn the item in to one of these offices, then select it here."
              className="sm:col-span-2"
            >
              <Select placeholder="Select a custody office" {...register('custodyLocationId')}>
                {custodyPoints.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </FormField>
          ))}
        <p className="flex items-center gap-1.5 text-xs text-slate-400 sm:col-span-2">
          <MapPin className="size-3.5" aria-hidden="true" /> {campus.name}
        </p>
      </Section>

      <Section
        compact={compact}
        title="Photo"
        description={isLost ? 'Optional — a photo helps finders recognise your item.' : 'Recommended — a photo helps the owner recognise the item.'}
        className="space-y-3"
      >
        {!isLost && (
          <Alert tone="warning">
            Don't show identifying details in the photo (names on IDs, card numbers, lock-screen pictures). The owner
            will be asked about those to prove ownership.
          </Alert>
        )}
        <FileDropzone
          bucket="item-images"
          file={file}
          onFileChange={setFile}
          existingUrl={keepExisting ? itemImageUrl(existingImagePath) : null}
          onRemoveExisting={() => setKeepExisting(false)}
        />
      </Section>

      <Section
        compact={compact}
        title={
          <span className="inline-flex items-center gap-2">
            <EyeOff className="size-4 text-slate-400" /> Private details
          </span>
        }
        description="Only you and administrators can see this section."
        className={grid}
      >
        <FormField
          label="Identifying details"
          error={errors.identifyingDetails?.message}
          className="sm:col-span-2"
          hint={
            isLost
              ? 'Serial number, contents, stickers, scratches — used to verify that a found item is yours.'
              : 'Serial number, contents, names, distinctive marks — used to verify the real owner.'
          }
        >
          <Textarea rows={3} {...register('identifyingDetails')} />
        </FormField>

        {isLost ? (
          <>
            <FormField label="Contact name" error={errors.contactName?.message}>
              <Input autoComplete="name" {...register('contactName')} />
            </FormField>
            <FormField label="Contact phone" error={errors.contactPhone?.message}>
              <Input type="tel" autoComplete="tel" placeholder="09171234567" {...register('contactPhone')} />
            </FormField>
            <FormField label="Contact email" error={errors.contactEmail?.message} className="sm:col-span-2">
              <Input type="email" autoComplete="email" {...register('contactEmail')} />
            </FormField>
          </>
        ) : (
          <>
            <FormField label="Additional information" error={errors.additionalInfo?.message} className="sm:col-span-2">
              <Textarea rows={3} {...register('additionalInfo')} />
            </FormField>
            <FormField
              label="Custody notes"
              error={errors.custodyNotes?.message}
              hint="e.g. “Handed to the UCSS guard on duty, Mr. Santos, at 3 PM.”"
              className="sm:col-span-2"
            >
              <Input {...register('custodyNotes')} />
            </FormField>
          </>
        )}
      </Section>

      <div
        className={cn(
          'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
          compact && 'sticky -bottom-4 z-10 -mx-5 -mb-4 border-t border-slate-100 bg-white px-5 py-3',
        )}
      >
        {onCancel && (
          <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" size={compact ? 'md' : 'lg'} loading={isSubmitting} icon={Save}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
