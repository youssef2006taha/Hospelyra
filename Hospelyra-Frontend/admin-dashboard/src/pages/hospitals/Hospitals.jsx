import { Eye, RefreshCw, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  approveHospital,
  listPendingHospitals,
  rejectHospital,
} from '../../api/hospitals.api.js';
import {
  getHospitalManagerIdentity,
  getHospitalOwnershipDocument,
} from '../../api/documents.api.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import useDialogAccessibility from '../../components/ui/useDialogAccessibility.js';

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

const formatDate = (value, isArabic) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(isArabic ? 'ar-SA' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
};

function Hospitals({ staticData }) {
  const dispatch = useDispatch();
  const dir = useSelector((state) => state.lang.dir);
  const isArabic = dir === 'rtl';
  const locale = isArabic ? 'ar-SA' : 'en-US';
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [documentLoading, setDocumentLoading] = useState('');
  const [documentError, setDocumentError] = useState('');
  const listController = useRef(null);
  const documentRequest = useRef(null);
  const applicationDialog = useRef(null);
  const confirmationDialog = useRef(null);
  const errorMessages = useRef(staticData.errors);

  useEffect(() => {
    errorMessages.current = staticData.errors;
  }, [staticData.errors]);

  const loadApplications = useCallback(async () => {
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setLoading(true);
    setError('');
    try {
      const response = await listPendingHospitals({ signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || !Array.isArray(response.data?.hospitals)) {
        throw new Error(errorMessages.current.invalidList);
      }
      setApplications(response.data.hospitals);
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setApplications([]);
      setError(getErrorMessage(requestError, errorMessages.current.loadList));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadApplications, 0);
    return () => {
      window.clearTimeout(timer);
      listController.current?.abort();
      documentRequest.current?.controller.abort();
      documentRequest.current?.tab.close();
    };
  }, [loadApplications]);

  const closeApplication = () => {
    documentRequest.current?.controller.abort();
    documentRequest.current?.tab.close();
    documentRequest.current = null;
    setDocumentLoading('');
    setSelectedApplication(null);
    setDocumentError('');
  };

  useDialogAccessibility(
    applicationDialog,
    Boolean(selectedApplication && !confirmAction),
    closeApplication,
  );
  useDialogAccessibility(
    confirmationDialog,
    Boolean(confirmAction),
    () => {
      if (!actionLoading) setConfirmAction(null);
    },
  );

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter((application) => [
      application.name,
      application.hospitalCode,
      application.email,
      application.accountEmail,
      application.country,
      application.city,
      application.manager?.name,
      application.manager?.email,
      application.manager?.phone,
      application.manager?.nationalId,
      application.street,
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query)));
  }, [applications, search]);

  const openDocument = async (documentType, index) => {
    const key = index === undefined ? 'identity' : `ownership-${index}`;
    documentRequest.current?.controller.abort();
    documentRequest.current?.tab.close();
    documentRequest.current = null;
    setDocumentLoading('');
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      setDocumentError(staticData.errors.popupBlocked);
      return;
    }
    tab.opener = null;
    const controller = new AbortController();
    const request = { controller, tab };
    documentRequest.current = request;
    setDocumentLoading(key);
    setDocumentError('');
    try {
      const response = documentType === 'identity'
        ? await getHospitalManagerIdentity(selectedApplication._id, { signal: controller.signal })
        : await getHospitalOwnershipDocument(selectedApplication._id, index, { signal: controller.signal });
      if (controller.signal.aborted || documentRequest.current !== request) return;
      if (response?.success !== true) throw new Error(staticData.errors.document);
      const url = response?.data?.url;
      if (typeof url !== 'string' || !url) throw new Error(staticData.documents.urlUnavailable);
      if (new URL(url).protocol !== 'https:') throw new Error(staticData.documents.urlUnavailable);
      tab.location.href = url;
      tab.focus();
      documentRequest.current = null;
    } catch (requestError) {
      if (controller.signal.aborted || documentRequest.current !== request) return;
      tab.close();
      documentRequest.current = null;
      setDocumentError(getErrorMessage(requestError, staticData.errors.document));
    } finally {
      if (!controller.signal.aborted) setDocumentLoading('');
    }
  };

  const performAction = async () => {
    if (!confirmAction || actionLoading) return;
    if (
      confirmAction.action === 'approve'
      && !confirmAction.application.manager?.identityDocument
    ) {
      setConfirmAction(null);
      dispatch(showToast({ message: staticData.confirm.identityRequired, severity: 'error' }));
      return;
    }
    setActionLoading(true);
    try {
      const response = confirmAction.action === 'approve'
        ? await approveHospital(confirmAction.application._id)
        : await rejectHospital(confirmAction.application._id);
      const expectedStatus = confirmAction.action === 'approve' ? 'approved' : 'rejected';
      if (response?.success !== true || response.data?.hospital?.status !== expectedStatus) {
        throw new Error(staticData.errors.invalidAction);
      }
      const message = confirmAction.action === 'approve'
        ? staticData.actions.approved
        : staticData.actions.rejected;
      dispatch(showToast({ message, severity: 'success' }));
      setConfirmAction(null);
      closeApplication();
      await loadApplications();
    } catch (requestError) {
      dispatch(showToast({
        message: getErrorMessage(requestError, staticData.errors.invalidAction),
        severity: 'error',
      }));
      setConfirmAction(null);
      closeApplication();
      await loadApplications();
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6" dir={dir}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-primary">{staticData.eyebrow}</p>
          <h1 className="mt-2 text-3xl font-black text-text-primary md:text-4xl">{staticData.title}</h1>
        </div>
        <div className="rounded-full border border-border bg-bg-surface px-4 py-2 text-sm font-medium text-text-secondary">
          {loading
            ? staticData.loading
            : error
              ? '—'
              : `${new Intl.NumberFormat(locale).format(filteredApplications.length)} ${staticData.pendingCount}`}
        </div>
      </div>

      {loading && (
        <div className="rounded-[24px] border border-border bg-bg-surface p-10 text-center text-text-secondary" role="status">
          {staticData.loading}
        </div>
      )}

      {error && !loading && (
        <div className="rounded-[24px] border border-danger/30 bg-danger/5 p-6" role="alert">
          <p className="text-sm text-danger">{error}</p>
          <button
            type="button"
            onClick={loadApplications}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse"
          >
            <RefreshCw size={16} />
            {staticData.retry}
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <label className="relative block max-w-lg">
            <span className="sr-only">{staticData.searchLabel}</span>
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={staticData.searchPlaceholder}
              className="w-full rounded-2xl border border-border bg-bg-surface py-3 ps-10 pe-4 text-start text-sm text-text-primary outline-none transition focus:border-primary"
            />
          </label>

          {filteredApplications.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-border bg-bg-surface px-4 py-12 text-center text-text-secondary">
              {applications.length === 0 ? staticData.emptyState : staticData.noSearchResults}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[24px] border border-border bg-bg-surface p-4 shadow-sm">
              <table className="min-w-full border-separate border-spacing-y-3 text-start">
                <thead>
                  <tr className="text-xs uppercase tracking-[0.2em] text-text-muted">
                    <th scope="col" className="px-3 py-2 font-semibold">{staticData.columns.hospital}</th>
                    <th scope="col" className="px-3 py-2 font-semibold">{staticData.columns.location}</th>
                    <th scope="col" className="px-3 py-2 font-semibold">{staticData.columns.manager}</th>
                    <th scope="col" className="px-3 py-2 font-semibold">{staticData.columns.created}</th>
                    <th scope="col" className="px-3 py-2 font-semibold">{staticData.columns.status}</th>
                    <th scope="col" className="px-3 py-2 font-semibold">{staticData.columns.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplications.map((application) => (
                    <tr key={application._id} className="rounded-2xl bg-bg-secondary text-sm text-text-primary">
                      <td className="rounded-s-2xl px-3 py-4">
                        <p className="font-semibold">{application.name || '—'}</p>
                        <p className="mt-1 text-xs text-text-muted">{application.hospitalCode || '—'}</p>
                      </td>
                      <td className="px-3 py-4 text-text-secondary">
                        {[application.city, application.country].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="px-3 py-4 text-text-secondary">{application.manager?.name || '—'}</td>
                      <td className="px-3 py-4 text-text-secondary">{formatDate(application.createdAt, isArabic)}</td>
                      <td className="px-3 py-4">
                        <span className="rounded-full bg-warning/15 px-2.5 py-1 text-xs font-semibold text-warning">
                          {staticData.status.pending}
                        </span>
                      </td>
                      <td className="rounded-e-2xl px-3 py-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedApplication(application);
                            setDocumentError('');
                          }}
                          className="inline-flex items-center gap-2 rounded-xl bg-bg-surface px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-light"
                        >
                          <Eye size={14} />
                          {staticData.actions.review}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {selectedApplication && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-primary/15 p-4 backdrop-blur-sm" role="presentation">
          <div
            ref={applicationDialog}
            tabIndex={-1}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[28px] border border-border bg-bg-surface p-6 shadow-xl outline-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hospital-application-title"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{staticData.detail.eyebrow}</p>
                <h2 id="hospital-application-title" className="mt-2 text-2xl font-black text-text-primary">{selectedApplication.name || '—'}</h2>
                <p className="mt-1 text-sm text-text-secondary">{selectedApplication.hospitalCode || '—'}</p>
              </div>
              <button
                type="button"
                onClick={closeApplication}
                aria-label={staticData.detail.close}
                className="rounded-xl border border-border p-2 text-text-secondary hover:bg-bg-secondary"
              >
                <X size={16} />
              </button>
            </div>

            {documentError && (
              <div className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger" role="alert">
                {documentError}
              </div>
            )}

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-border bg-bg-secondary p-4">
                <h3 className="font-bold text-text-primary">{staticData.detail.hospital}</h3>
                <dl className="mt-4 space-y-3 text-sm">
                  {[
                    [staticData.detail.email, selectedApplication.email || selectedApplication.accountEmail],
                    [staticData.detail.phone, selectedApplication.phone],
                    [staticData.detail.address, [selectedApplication.street, selectedApplication.city, selectedApplication.country].filter(Boolean).join(', ')],
                    [staticData.detail.created, formatDate(selectedApplication.createdAt, isArabic)],
                    [staticData.detail.status, staticData.status.pending],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-text-muted">{label}</dt>
                      <dd className="mt-1 break-words font-medium text-text-primary">{value || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="rounded-2xl border border-border bg-bg-secondary p-4">
                <h3 className="font-bold text-text-primary">{staticData.detail.manager}</h3>
                <dl className="mt-4 space-y-3 text-sm">
                  {[
                    [staticData.detail.name, selectedApplication.manager?.name],
                    [staticData.detail.managerEmail, selectedApplication.manager?.email],
                    [staticData.detail.managerPhone, selectedApplication.manager?.phone],
                    [staticData.detail.nationalId, selectedApplication.manager?.nationalId],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-text-muted">{label}</dt>
                      <dd className="mt-1 break-words font-medium text-text-primary">{value || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            <section className="mt-5 rounded-2xl border border-border bg-bg-secondary p-4">
              <h3 className="font-bold text-text-primary">{staticData.documents.title}</h3>
              <div className="mt-4 flex flex-wrap gap-3">
                {selectedApplication.manager?.identityDocument ? (
                  <button
                    type="button"
                    onClick={() => openDocument('identity')}
                    disabled={documentLoading === 'identity'}
                    className="rounded-xl border border-primary/30 bg-primary-light px-4 py-2.5 text-sm font-semibold text-primary disabled:opacity-60"
                  >
                    {documentLoading === 'identity' ? staticData.documents.loading : staticData.documents.identity}
                  </button>
                ) : (
                  <span className="rounded-xl border border-border px-4 py-2.5 text-sm text-text-muted">
                    {staticData.documents.identityMissing}
                  </span>
                )}

                {(selectedApplication.manager?.ownershipDocuments || []).map((document, index) => (
                  <button
                    key={`${document}-${index}`}
                    type="button"
                    onClick={() => openDocument('ownership', index)}
                    disabled={documentLoading === `ownership-${index}`}
                    className="rounded-xl border border-border bg-bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary disabled:opacity-60"
                  >
                    {documentLoading === `ownership-${index}`
                      ? staticData.documents.loading
                      : `${staticData.documents.ownership} ${new Intl.NumberFormat(locale).format(index + 1)}`}
                  </button>
                ))}

                {(selectedApplication.manager?.ownershipDocuments || []).length === 0 && (
                  <span className="rounded-xl border border-border px-4 py-2.5 text-sm text-text-muted">
                    {staticData.documents.ownershipMissing}
                  </span>
                )}
              </div>
            </section>

            {!selectedApplication.manager?.identityDocument && (
              <p className="mt-5 rounded-xl bg-warning/10 p-3 text-sm text-warning" role="note">
                {staticData.confirm.identityRequired}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmAction({ action: 'reject', application: selectedApplication })}
                className="rounded-full border border-danger/30 px-5 py-2.5 text-sm font-semibold text-danger hover:bg-danger/5"
              >
                {staticData.actions.reject}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction({ action: 'approve', application: selectedApplication })}
                disabled={!selectedApplication.manager?.identityDocument}
                className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {staticData.actions.approve}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/20 p-4 backdrop-blur-sm" role="presentation">
          <div
            ref={confirmationDialog}
            tabIndex={-1}
            className="w-full max-w-md rounded-[24px] border border-border bg-bg-surface p-6 shadow-xl outline-none"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="hospital-confirm-title"
            aria-describedby="hospital-confirm-message"
          >
            <h2 id="hospital-confirm-title" className="text-xl font-black text-text-primary">
              {confirmAction.action === 'approve' ? staticData.confirm.approveTitle : staticData.confirm.rejectTitle}
            </h2>
            <p id="hospital-confirm-message" className="mt-3 text-sm leading-7 text-text-secondary">
              {confirmAction.action === 'approve'
                ? staticData.confirm.approveMessage
                : staticData.confirm.rejectMessage}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setConfirmAction(null)}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text-secondary"
              >
                {staticData.confirm.cancel}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={performAction}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60 ${
                  confirmAction.action === 'approve' ? 'bg-primary' : 'bg-danger'
                }`}
              >
                {actionLoading
                  ? staticData.confirm.processing
                  : confirmAction.action === 'approve'
                    ? staticData.actions.approve
                    : staticData.actions.reject}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Hospitals;
