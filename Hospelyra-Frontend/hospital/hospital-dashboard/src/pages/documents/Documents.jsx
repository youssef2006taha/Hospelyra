import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PageHeading from '../../components/ui/PageHeading.jsx';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import {
  getMyHospitalManagerIdentity,
  getMyHospitalOwnershipDocument,
  uploadMyHospitalManagerIdentity,
  uploadMyHospitalOwnershipDocuments,
} from '../../api/documents.api.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const OWNERSHIP_REQUEST_ID_KEY = 'hospitalOwnershipUploadRequestId';
const MAX_OWNERSHIP_FILES_PER_REQUEST = 5;
const MAX_OWNERSHIP_FILES_TOTAL = 10;
const ALLOWED_FILE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const errorKeyFromStatus = (status) => {
  if (status === 400) return 'badRequest';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 413) return 'tooLarge';
  if (status === 404) return 'notFound';
  if (status === 502 || status === 503 || status >= 500) return 'storage';
  return 'network';
};

function validateFiles(files, multiple, messages, existingOwnershipCount = null) {
  if (files.length === 0) return messages.validation.selectFile;
  if (multiple && files.length > MAX_OWNERSHIP_FILES_PER_REQUEST) {
    return messages.validation.tooManyFiles;
  }
  if (
    multiple &&
    existingOwnershipCount !== null &&
    existingOwnershipCount + files.length > MAX_OWNERSHIP_FILES_TOTAL
  ) {
    return messages.validation.totalLimit;
  }
  const invalidType = files.find((file) => (
    !ALLOWED_FILE_TYPES.has(file.type) &&
    !/\.(jpe?g|png|webp|pdf)$/i.test(file.name)
  ));
  if (invalidType) return messages.validation.unsupportedType;
  const oversized = files.find((file) => file.size > MAX_FILE_SIZE);
  if (oversized) return messages.validation.tooLarge;
  return '';
}

function getSignedUrl(response) {
  const url = response?.data?.url;
  if (response?.success !== true || typeof url !== 'string') {
    throw new Error('Invalid signed document URL response');
  }
  const parsedUrl = new URL(url);
  if (parsedUrl.protocol !== 'https:') {
    throw new Error('Invalid signed document URL protocol');
  }
  return parsedUrl.href;
}

function Documents({ staticData }) {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  const [managerStatus, setManagerStatus] = useState('checking');
  const [managerStatusError, setManagerStatusError] = useState('');
  const [managerFile, setManagerFile] = useState(null);
  const [managerFileError, setManagerFileError] = useState('');
  const [managerUploadError, setManagerUploadError] = useState('');
  const [ownershipFiles, setOwnershipFiles] = useState([]);
  const [ownershipFileError, setOwnershipFileError] = useState('');
  const [ownershipUploadError, setOwnershipUploadError] = useState('');
  const [ownershipRequestId, setOwnershipRequestId] = useState(
    () => sessionStorage.getItem(OWNERSHIP_REQUEST_ID_KEY),
  );
  const [ownershipIndexes, setOwnershipIndexes] = useState(null);
  const [ownershipViewError, setOwnershipViewError] = useState(null);
  const [uploading, setUploading] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [viewingDocument, setViewingDocument] = useState('');
  const uploadingRef = useRef(false);
  const managerStatusController = useRef(null);
  const managerInput = useRef(null);
  const ownershipInput = useRef(null);

  const refreshManagerStatus = useCallback(async () => {
    managerStatusController.current?.abort();
    const controller = new AbortController();
    managerStatusController.current = controller;
    try {
      const response = await getMyHospitalManagerIdentity({ signal: controller.signal });
      if (controller.signal.aborted) return;
      getSignedUrl(response);
      setManagerStatus('present');
      setManagerStatusError('');
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error.response?.status === 404) {
        setManagerStatus('missing');
        setManagerStatusError('');
      } else {
        setManagerStatus('error');
        setManagerStatusError(errorKeyFromStatus(error.response?.status));
      }
    } finally {
      if (managerStatusController.current === controller) {
        managerStatusController.current = null;
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshManagerStatus();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      managerStatusController.current?.abort();
    };
  }, [refreshManagerStatus]);

  const onManagerFileChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) {
      setManagerFile(null);
      setManagerFileError('');
      return;
    }
    const error = validateFiles(files, false, staticData);
    setManagerFileError(error);
    setManagerFile(error ? null : files[0] || null);
    setManagerUploadError('');
  };

  const onOwnershipFilesChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) {
      setOwnershipFiles([]);
      setOwnershipFileError('');
      return;
    }
    const error = validateFiles(
      files,
      true,
      staticData,
      ownershipIndexes?.length ?? null,
    );
    setOwnershipFileError(error);
    setOwnershipFiles(error ? [] : files);
    setOwnershipUploadError('');
    if (!error && !ownershipRequestId) {
      const requestId = crypto.randomUUID();
      sessionStorage.setItem(OWNERSHIP_REQUEST_ID_KEY, requestId);
      setOwnershipRequestId(requestId);
    }
  };

  const onManagerUpload = async (event) => {
    event.preventDefault();
    const validationError = validateFiles(managerFile ? [managerFile] : [], false, staticData);
    setManagerFileError(validationError);
    if (validationError || uploading || uploadingRef.current) return;

    uploadingRef.current = true;
    setUploading('manager');
    setUploadProgress(0);
    setManagerUploadError('');
    managerStatusController.current?.abort();
    managerStatusController.current = null;
    try {
      const response = await uploadMyHospitalManagerIdentity(managerFile, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total > 0) {
            setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        },
      });
      if (
        response?.success !== true ||
        typeof response.data?.documentReference !== 'string'
      ) {
        throw new Error('Invalid manager document upload response');
      }
      setManagerStatus('present');
      setManagerStatusError('');
      setManagerFile(null);
      if (managerInput.current) managerInput.current.value = '';
      dispatch(showToast({ message: staticData.feedback.managerUploaded, severity: 'success' }));
    } catch (error) {
      setManagerUploadError(errorKeyFromStatus(error.response?.status));
      setManagerStatus('unknown');
      await refreshManagerStatus();
    } finally {
      uploadingRef.current = false;
      setUploading('');
      setUploadProgress(null);
    }
  };

  const onOwnershipUpload = async (event) => {
    event.preventDefault();
    const validationError = validateFiles(
      ownershipFiles,
      true,
      staticData,
      ownershipIndexes?.length ?? null,
    );
    setOwnershipFileError(validationError);
    if (validationError || uploading || uploadingRef.current) return;

    uploadingRef.current = true;
    setUploading('ownership');
    setUploadProgress(0);
    setOwnershipUploadError('');
    try {
      const response = await uploadMyHospitalOwnershipDocuments(ownershipFiles, {
        headers: { 'Idempotency-Key': ownershipRequestId },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total > 0) {
            setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        },
      });
      if (
        response?.success !== true ||
        !Array.isArray(response.data?.documentReferences)
      ) {
        throw new Error('Invalid ownership document upload response');
      }
      setOwnershipIndexes(response.data.documentReferences.map((_, index) => index));
      setOwnershipFiles([]);
      sessionStorage.removeItem(OWNERSHIP_REQUEST_ID_KEY);
      setOwnershipRequestId(null);
      if (ownershipInput.current) ownershipInput.current.value = '';
      dispatch(showToast({ message: staticData.feedback.ownershipUploaded, severity: 'success' }));
    } catch (error) {
      const status = error.response?.status;
      setOwnershipUploadError(status === 409 ? 'ownershipConflict' : errorKeyFromStatus(status));
      if (Number.isInteger(status) && status >= 400 && status < 500 && status !== 409) {
        sessionStorage.removeItem(OWNERSHIP_REQUEST_ID_KEY);
        setOwnershipRequestId(null);
      }
      setOwnershipIndexes(null);
    } finally {
      uploadingRef.current = false;
      setUploading('');
      setUploadProgress(null);
    }
  };

  const viewManagerDocument = async () => {
    if (viewingDocument) return;
    setViewingDocument('manager');
    setManagerStatusError('');
    try {
      const response = await getMyHospitalManagerIdentity();
      window.location.assign(getSignedUrl(response));
    } catch (error) {
      if (error.response?.status === 404) {
        setManagerStatus('missing');
        setManagerStatusError('');
      } else {
        setManagerStatusError(errorKeyFromStatus(error.response?.status));
      }
    } finally {
      setViewingDocument('');
    }
  };

  const viewOwnershipDocument = async (index) => {
    if (viewingDocument) return;
    setViewingDocument(`ownership:${index}`);
    setOwnershipViewError(null);
    try {
      const response = await getMyHospitalOwnershipDocument(index);
      window.location.assign(getSignedUrl(response));
    } catch (error) {
      setOwnershipViewError({
        index,
        key: errorKeyFromStatus(error.response?.status),
      });
    } finally {
      setViewingDocument('');
    }
  };

  const managerStatusText = {
    checking: staticData.manager.status.checking,
    present: staticData.manager.status.present,
    missing: staticData.manager.status.missing,
    error: staticData.manager.status.unavailable,
    unknown: staticData.manager.status.unknown,
  }[managerStatus];

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
      />

      <section className="rounded-2xl border border-border bg-bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-text-primary">{staticData.manager.title}</h2>
            <p className="mt-1 text-sm leading-6 text-text-secondary">{staticData.manager.description}</p>
          </div>
          <p className="shrink-0 rounded-full bg-bg-hover px-3 py-1.5 text-xs font-semibold text-text-secondary" role="status" aria-live="polite">
            {managerStatusText}
          </p>
        </div>

        {managerStatus === 'checking' && (
          <p className="mt-4 text-sm text-text-secondary" role="status">{staticData.loading}</p>
        )}
        {managerStatus === 'error' && (
          <div className="mt-4" role="alert">
            <p className="text-sm text-danger">
              {staticData.errors[managerStatusError] || staticData.errors.network}
            </p>
            <button
              type="button"
              disabled={Boolean(uploading)}
              onClick={() => {
                setManagerStatus('checking');
                setManagerStatusError('');
                void refreshManagerStatus();
              }}
              className="mt-2 text-sm font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {staticData.retry}
            </button>
          </div>
        )}
        {managerStatusError && managerStatus !== 'error' && (
          <p className="mt-4 text-sm text-danger" role="alert">
            {staticData.errors[managerStatusError]}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void viewManagerDocument()}
            disabled={managerStatus !== 'present' || Boolean(viewingDocument) || Boolean(uploading)}
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {viewingDocument === 'manager' ? staticData.viewing : staticData.manager.view}
          </button>
        </div>

        <form onSubmit={onManagerUpload} className="mt-5 border-t border-border pt-5">
          <label htmlFor="manager-identity-file" className="block text-sm font-semibold text-text-primary">
            {staticData.manager.uploadLabel}
          </label>
          <input
            ref={managerInput}
            id="manager-identity-file"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={onManagerFileChange}
            aria-describedby={`manager-identity-help${managerFileError ? ' manager-identity-error' : ''}`}
            disabled={Boolean(uploading)}
            className="mt-2 block w-full max-w-xl text-sm text-text-secondary file:me-3 file:rounded-lg file:border-0 file:bg-bg-hover file:px-3 file:py-2 file:font-semibold file:text-text-primary"
          />
          <p id="manager-identity-help" className="mt-2 text-xs leading-5 text-text-muted">
            {staticData.constraints}
          </p>
          {managerFile && (
            <p className="mt-2 break-all text-xs text-text-secondary">{managerFile.name}</p>
          )}
          {managerFileError && (
            <p id="manager-identity-error" className="mt-2 text-sm text-danger" role="alert">
              {managerFileError}
            </p>
          )}
          {managerUploadError && (
            <p className="mt-2 text-sm text-danger" role="alert">
              {staticData.errors[managerUploadError]}
            </p>
          )}
          {uploading === 'manager' && (
            <div className="mt-3" role="status" aria-live="polite">
              <p className="text-sm text-text-secondary">
                {staticData.uploading}
                {uploadProgress !== null ? ` ${uploadProgress}%` : ''}
              </p>
              <progress className="mt-2 w-full max-w-xl accent-primary" value={uploadProgress ?? 0} max="100">
                {uploadProgress ?? 0}%
              </progress>
            </div>
          )}
          <button
            type="submit"
            disabled={!managerFile || Boolean(managerFileError) || Boolean(uploading)}
            className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {staticData.manager.upload}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-bg-card p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-text-primary">{staticData.ownership.title}</h2>
          <p className="mt-1 text-sm leading-6 text-text-secondary">{staticData.ownership.description}</p>
        </div>

        <form onSubmit={onOwnershipUpload} className="mt-5 border-t border-border pt-5">
          <label htmlFor="ownership-files" className="block text-sm font-semibold text-text-primary">
            {staticData.ownership.uploadLabel}
          </label>
          <input
            ref={ownershipInput}
            id="ownership-files"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={onOwnershipFilesChange}
            aria-describedby={`ownership-help${ownershipFileError ? ' ownership-error' : ''}`}
            disabled={Boolean(uploading) || ownershipIndexes?.length >= MAX_OWNERSHIP_FILES_TOTAL}
            className="mt-2 block w-full max-w-xl text-sm text-text-secondary file:me-3 file:rounded-lg file:border-0 file:bg-bg-hover file:px-3 file:py-2 file:font-semibold file:text-text-primary"
          />
          <p id="ownership-help" className="mt-2 text-xs leading-5 text-text-muted">
            {staticData.constraints}
          </p>
          {ownershipRequestId && (
            <p className="mt-2 text-xs leading-5 text-text-muted" role="status">
              {staticData.ownership.retryNote}
            </p>
          )}
          {ownershipFiles.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-text-secondary">
              {ownershipFiles.map((file) => (
                <li key={`${file.name}:${file.lastModified}`} className="break-all">{file.name}</li>
              ))}
            </ul>
          )}
          {ownershipIndexes?.length >= MAX_OWNERSHIP_FILES_TOTAL && (
            <p className="mt-2 text-sm text-text-secondary" role="status">
              {staticData.validation.totalLimit}
            </p>
          )}
          {ownershipFileError && (
            <p id="ownership-error" className="mt-2 text-sm text-danger" role="alert">
              {ownershipFileError}
            </p>
          )}
          {ownershipUploadError && (
            <p className="mt-2 text-sm text-danger" role="alert">
              {staticData.errors[ownershipUploadError]}
            </p>
          )}
          {uploading === 'ownership' && (
            <div className="mt-3" role="status" aria-live="polite">
              <p className="text-sm text-text-secondary">
                {staticData.uploading}
                {uploadProgress !== null ? ` ${uploadProgress}%` : ''}
              </p>
              <progress className="mt-2 w-full max-w-xl accent-primary" value={uploadProgress ?? 0} max="100">
                {uploadProgress ?? 0}%
              </progress>
            </div>
          )}
          <button
            type="submit"
            disabled={ownershipFiles.length === 0 || Boolean(ownershipFileError) || Boolean(uploading)}
            className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {staticData.ownership.upload}
          </button>
        </form>

        <div className="mt-5 border-t border-border pt-5">
          <h3 className="text-sm font-bold text-text-primary">{staticData.ownership.count}</h3>
          {ownershipIndexes === null && (
            <p className="mt-2 text-sm leading-6 text-text-secondary">{staticData.ownership.listUnavailable}</p>
          )}
          {ownershipIndexes?.length === 0 && (
            <p className="mt-2 text-sm text-text-secondary">{staticData.ownership.noKnownDocuments}</p>
          )}
          {ownershipIndexes && ownershipIndexes.length > 0 && (
            <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
              {ownershipIndexes.map((index) => (
                <li key={index} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm text-text-primary">
                    {staticData.ownership.item} {new Intl.NumberFormat(locale).format(index + 1)}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {ownershipViewError?.index === index && (
                      <span className="text-xs text-danger" role="alert">
                        {staticData.errors[ownershipViewError.key]}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void viewOwnershipDocument(index)}
                      disabled={Boolean(viewingDocument) || Boolean(uploading)}
                      className="text-sm font-semibold text-primary hover:underline disabled:opacity-50"
                    >
                      {viewingDocument === `ownership:${index}` ? staticData.viewing : staticData.ownership.view}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export default Documents;
