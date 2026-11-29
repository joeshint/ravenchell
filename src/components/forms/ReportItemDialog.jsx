import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { CheckCircle2, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { useSaveReport } from '@/hooks/useItems';
import { itemFormDefaults } from '@/schemas/item.schema';
import { getErrorMessage } from '@/utils/errors';
import { REPORT_PARAM } from '@/lib/constants';
import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/common/Button';
import { ItemReportForm } from './ItemReportForm';

const TYPES = ['lost', 'found'];

const COPY = {
  lost: {
    title: 'Report a lost item',
    description: 'Tell us what you lost within CvSU Main Campus. An administrator reviews it before it is listed.',
    success: 'Your lost-item report was submitted.',
    next: 'An administrator will review it shortly. You will be notified once it is listed publicly.',
  },
  found: {
    title: 'Report a found item',
    description: 'Thank you for helping! Report the item, then turn it in to the UCSS Office.',
    success: 'Your found-item report was submitted.',
    next: 'An administrator will verify it before it is listed. You will be notified when the owner claims it.',
  },
};

/** Mounted once at the root: shows the report modal whenever `?report=` is set. */
export function ReportItemDialogHost() {
  const { isAuthenticated, profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const type = params.get(REPORT_PARAM);
  if (!isAuthenticated || !profile || !TYPES.includes(type)) return null;

  const close = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete(REPORT_PARAM);
        return next;
      },
      { replace: true },
    );

  return <ReportItemDialog key={type} type={type} profile={profile} onClose={close} />;
}

function ReportItemDialog({ type, profile, onClose }) {
  const navigate = useNavigate();
  const save = useSaveReport(type);
  const [created, setCreated] = useState(null);
  const [formError, setFormError] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const copy = COPY[type];
  const busy = save.isPending;

  const onSubmit = async (values, image) => {
    setFormError(null);
    try {
      const row = await save.mutateAsync({ values, image });
      toast.success(copy.success);
      setCreated(row);
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  if (created) {
    return (
      <Modal open onClose={onClose} size="sm" title="Report submitted">
        <div className="text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-brand-50">
            <CheckCircle2 className="size-6 text-brand-600" />
          </div>
          <p className="text-sm text-slate-600">{copy.next}</p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
            <span className="text-sm text-slate-500">Reference no.</span>
            <span className="font-mono text-sm font-semibold text-slate-900">{created.reference_no}</span>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(created.reference_no).then(() => toast.success('Copied'))}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Copy reference number"
            >
              <Copy className="size-4" />
            </button>
          </div>
          {type === 'found' && (
            <p className="mt-4 text-sm text-slate-600">
              If you haven't yet, please turn the item in to the University Civil Security Services (UCSS) Office.
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate(`/${type}/${created.id}`)}>View report</Button>
            <Button
              variant="outline"
              onClick={() => {
                setCreated(null);
                setFormKey((k) => k + 1);
              }}
            >
              Report another
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!busy}
      closeOnBackdrop={false}
      size="lg"
      title={copy.title}
      description={copy.description}
    >
      <ItemReportForm
        key={formKey}
        compact
        type={type}
        defaultValues={itemFormDefaults(type, { profile })}
        onSubmit={onSubmit}
        submitLabel="Submit report"
        onCancel={onClose}
        formError={formError}
      />
    </Modal>
  );
}
