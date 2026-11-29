import { useState } from 'react';
import { toast } from 'sonner';
import { useItem, useItemPrivate, useSaveReport } from '@/hooks/useItems';
import { itemFormDefaults } from '@/schemas/item.schema';
import { getErrorMessage } from '@/utils/errors';
import { Modal } from '@/components/common/Modal';
import { Alert, ErrorState, Skeleton } from '@/components/common/Feedback';
import { ItemReportForm } from './ItemReportForm';

const EDITABLE = { lost: 'pending', found: 'pending_verification' };

/**
 * Edit a pending report in a modal. `id` is the report to edit; the full
 * record and its private details are loaded here, so a list row is enough.
 */
export function EditReportDialog({ type, id, onClose, onSaved }) {
  const item = useItem(type, id);
  const priv = useItemPrivate(type, id, Boolean(item.data));
  const save = useSaveReport(type);
  const [formError, setFormError] = useState(null);

  const onSubmit = async (values, image) => {
    setFormError(null);
    try {
      await save.mutateAsync({ id, values, image, existingPath: item.data.image_path });
      toast.success('Report updated.');
      onSaved?.();
      onClose();
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  let body;
  if (item.isPending || (item.data && priv.isPending)) {
    body = (
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    );
  } else if (item.isError || priv.isError) {
    body = <ErrorState error={item.error ?? priv.error} onRetry={() => (item.refetch(), priv.refetch())} />;
  } else if (!item.data) {
    body = <ErrorState title="Report not found" error="This report does not exist or you cannot edit it." />;
  } else if (item.data.status !== EDITABLE[type]) {
    body = (
      <Alert tone="info" title="This report can no longer be edited">
        Reports can only be changed while they are waiting for review. If something needs correcting, please visit the
        University Civil Security Services (UCSS) Office and mention reference no. {item.data.reference_no}.
      </Alert>
    );
  } else {
    body = (
      <ItemReportForm
        compact
        type={type}
        defaultValues={itemFormDefaults(type, { item: item.data, privateDetails: priv.data })}
        existingImagePath={item.data.image_path}
        onSubmit={onSubmit}
        submitLabel="Save changes"
        onCancel={onClose}
        formError={formError}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!save.isPending}
      closeOnBackdrop={false}
      size="lg"
      title={`Edit ${type} report`}
      description={item.data ? `Reference no. ${item.data.reference_no} · editable until it is reviewed` : undefined}
    >
      {body}
    </Modal>
  );
}
