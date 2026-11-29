import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer, Search } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePublicSettings } from '@/hooks/useLookups';
import { getAdminClaim } from '@/services/admin.service';
import { DEFAULT_CLAIM_OFFICE, USER_TYPES } from '@/lib/constants';
import { formatDate, formatDateTime } from '@/utils/format';
import { Button } from '@/components/common/Button';
import { Alert, ErrorState, FullPageSpinner } from '@/components/common/Feedback';

/** Claims that can have a slip: approved (fill in by hand) or already released. */
const PRINTABLE = ['approved', 'released'];

function Line({ label, value, className }) {
  return (
    <div className={className}>
      <dt className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 min-h-[1.15rem] border-b border-slate-300 pb-0.5 text-[11px] leading-snug text-slate-900">
        {value || <span className="text-transparent">—</span>}
      </dd>
    </div>
  );
}

function Box({ label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block size-3 border border-slate-500" aria-hidden="true" /> {label}
    </span>
  );
}

function Signature({ label, name }) {
  return (
    <div className="text-center">
      <div className="flex h-9 items-end justify-center border-b border-slate-500 pb-0.5 text-[11px] font-medium text-slate-900">
        {name}
      </div>
      <p className="mt-1 text-[9px] tracking-wide text-slate-500 uppercase">{label}</p>
    </div>
  );
}

function SlipCopy({ claim, copy, office, printedBy }) {
  const item = claim.found_item ?? {};
  const c = claim.claimant ?? {};
  const released = claim.status === 'released';
  const userType = USER_TYPES.find((t) => t.value === c.user_type)?.label;

  return (
    <section className="slip-copy flex flex-col rounded-md border border-slate-400 px-4 py-3 text-slate-900 [&>*]:shrink-0">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b-2 border-brand-700 pb-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-md bg-brand-700 text-white">
            <Search className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-bold tracking-tight text-brand-800">CAVITE STATE UNIVERSITY - MAIN CAMPUS</p>
            <p className="text-[10px] text-slate-600">Lost and Found · {office}</p>
          </div>
        </div>
        <div className="text-right leading-tight">
          <p className="text-sm font-bold tracking-wide">ITEM RELEASE SLIP</p>
          <p className="text-[10px] font-semibold tracking-wider text-brand-700 uppercase">{copy}</p>
        </div>
      </header>

      <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-[10px] text-slate-600">
        <span>
          Slip / claim no. <span className="font-mono text-[11px] font-semibold text-slate-900">{claim.reference_no}</span>
        </span>
        <span>
          Item ref. <span className="font-mono text-[11px] font-semibold text-slate-900">{item.reference_no}</span>
        </span>
        <span>Printed {formatDateTime(new Date().toISOString())}</span>
      </div>

      {/* Item + claimant */}
      <div className="mt-2 grid grid-cols-2 gap-x-5">
        <dl className="space-y-1">
          <p className="text-[10px] font-bold tracking-wider text-slate-700 uppercase">Item</p>
          <Line label="Item name" value={item.item_name} />
          <div className="grid grid-cols-2 gap-x-3">
            <Line label="Category" value={item.category?.name} />
            <Line label="Date found" value={item.date_found && formatDate(item.date_found)} />
          </div>
          <Line label="Found near" value={item.location?.name} />
          <Line label="Kept at" value={item.custody?.name ?? office} />
        </dl>
        <dl className="space-y-1">
          <p className="text-[10px] font-bold tracking-wider text-slate-700 uppercase">Claimant</p>
          <Line label="Full name" value={c.full_name} />
          <div className="grid grid-cols-2 gap-x-3">
            <Line label="Student / Employee ID" value={c.student_employee_id} />
            <Line label="Type" value={userType} />
          </div>
          <Line label="College / Department" value={c.department} />
          <div className="grid grid-cols-2 gap-x-3">
            <Line label="Contact no." value={claim.contact_phone ?? c.phone} />
            <Line label="Email" value={c.institutional_email} />
          </div>
        </dl>
      </div>

      {/* Approval + release */}
      <dl className="mt-2 grid grid-cols-4 gap-x-3">
        <Line label="Claim approved by" value={claim.reviewer?.full_name} />
        <Line label="Approved on" value={claim.reviewed_at && formatDate(claim.reviewed_at)} />
        <Line label="Released to" value={released ? claim.released_to_name : ''} />
        <Line label="Date / time released" value={released ? formatDateTime(claim.released_at) : ''} />
      </dl>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px] text-slate-700">
        <span className="font-semibold tracking-wider uppercase">ID presented:</span>
        <Box label="CvSU ID" />
        <Box label="Government ID" />
        <Box label="Other: ____________" />
        <span>ID no.: ____________________</span>
      </div>
      {released && claim.release_notes && (
        <p className="mt-1.5 line-clamp-2 text-[10px] text-slate-700">
          <span className="font-semibold">Notes:</span> {claim.release_notes}
        </p>
      )}

      <p className="mt-2 text-[10px] leading-snug text-slate-700">
        I acknowledge that I received the item described above in the condition presented, and I certify that I am its
        rightful owner. I understand that false claims may result in disciplinary action under university rules.
      </p>

      {/* Signatures */}
      <div className="mt-auto grid grid-cols-3 gap-5 pt-3">
        <Signature label="Claimant · signature over printed name" name={released ? claim.released_to_name : ''} />
        <Signature label="Released by · UCSS personnel" name={released ? claim.releaser?.full_name : ''} />
        <Signature label="Date" name={released ? formatDate(claim.released_at) : ''} />
      </div>
      <p className="mt-1 text-right text-[8px] text-slate-400">Generated by CvSU Lost and Found{printedBy ? ` · ${printedBy}` : ''}</p>
    </section>
  );
}

export default function ReleaseSlipPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const { data: settings } = usePublicSettings();
  const office = settings?.claim_office || DEFAULT_CLAIM_OFFICE;
  const { data: claim, isPending, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'claim', id],
    queryFn: () => getAdminClaim(id),
  });

  if (isPending) return <FullPageSpinner />;

  return (
    <div className="min-h-dvh bg-slate-100 print:bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to={`/admin/claims/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="size-4" /> Back to claim
          </Link>
          {claim && PRINTABLE.includes(claim.status) && (
            <div className="flex items-center gap-3">
              <p className="hidden text-xs text-slate-500 sm:block">A4 · two copies — cut along the dashed line</p>
              <Button icon={Printer} onClick={() => window.print()}>
                Print slip
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-[210mm] px-4 py-6 print:max-w-none print:p-0">
        {isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !claim ? (
          <ErrorState title="Claim not found" error="This claim does not exist." />
        ) : !PRINTABLE.includes(claim.status) ? (
          <Alert tone="info" title="No slip for this claim yet">
            A release slip can be printed once the claim is approved. This claim is “{claim.status.replace('_', ' ')}”.
          </Alert>
        ) : (
          <>
            {claim.status === 'approved' && (
              <Alert tone="info" className="no-print mb-4" title="Release not recorded yet">
                The release fields are blank so they can be filled in by hand at pickup. Remember to also click “Record
                release” on the claim page afterwards.
              </Alert>
            )}
            <div className="slip-sheet space-y-0 bg-white p-[8mm] shadow-card print:p-0 print:shadow-none">
              <SlipCopy claim={claim} copy="UCSS copy" office={office} printedBy={profile?.full_name} />
              <div className="slip-cut my-[5mm] flex items-center gap-2 text-[9px] text-slate-400" aria-hidden="true">
                <span className="flex-1 border-t border-dashed border-slate-400" />
                ✂ cut here
                <span className="flex-1 border-t border-dashed border-slate-400" />
              </div>
              <SlipCopy claim={claim} copy="Claimant copy" office={office} printedBy={profile?.full_name} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
