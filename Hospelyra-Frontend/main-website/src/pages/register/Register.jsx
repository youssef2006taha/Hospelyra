import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { signupHospital } from '../../api/hospitals.api';
import {
  getApplicationManagerIdentity,
  uploadApplicationManagerIdentity,
  uploadApplicationOwnershipDocuments,
} from '../../api/documents.api';
import {
  clearApplicantDocumentToken,
  getApplicantDocumentSession,
  updateApplicantDocumentSession,
} from '../../api/tokenStorage.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILE_SIZE_MB = MAX_FILE_SIZE / (1024 * 1024);
const MAX_OWNERSHIP_FILES = 5;
const createRequestId = () => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const initialForm = {
  account: {
    username: '',
    email: '',
    password: '',
  },
  hospital: {
    name: '',
    country: '',
    city: '',
    street: '',
    phone: '',
    email: '',
  },
  manager: {
    name: '',
    email: '',
    phone: '',
    nationalId: '',
  },
  confirmPassword: '',
};

const getDocumentValidationError = (file, messages) => {
  if (file.size > MAX_FILE_SIZE) {
    return messages.fileSize.replace('{size}', String(MAX_FILE_SIZE_MB));
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return messages.fileType;
  }

  return '';
};

const isDefinitiveBackendRejection = (error) => {
  const status = error?.response?.status;
  return Number.isInteger(status)
    && status >= 400
    && status < 500
    && status !== 408;
};

const isSignupOutcomeAmbiguous = (error) => {
  const responseMessage = error?.response?.data?.message || '';
  if (/retained for safe recovery/i.test(responseMessage)) {
    return true;
  }
  return !isDefinitiveBackendRejection(error);
};

const isKnownApplicantRequestNotSent = (error) => (
  error?.message === 'Missing applicant token for authenticated API request'
  || error?.message === 'Applicant document token is unavailable or expired'
);

function FormField({ id, label, error, helper, required = false, children }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {required && <span aria-hidden="true" className="ms-1 text-red-600">*</span>}
      </label>
      {children}
      {helper && <p className="text-xs leading-5 text-slate-500">{helper}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Register({ data }) {
  const [applicantSession, setApplicantSession] = useState(getApplicantDocumentSession);
  const [form, setForm] = useState(initialForm);
  const [managerIdentityFile, setManagerIdentityFile] = useState(null);
  const [ownershipFiles, setOwnershipFiles] = useState([]);
  const [stage, setStage] = useState(() => {
    if (applicantSession?.status === 'active') return 'documents';
    if (applicantSession?.status === 'completed') return 'complete';
    if (applicantSession?.status) return 'recovery';
    return 'details';
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [signupPending, setSignupPending] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupOutcomeUnknown, setSignupOutcomeUnknown] = useState(
    applicantSession?.status === 'signupUnknown',
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [uploadPending, setUploadPending] = useState(false);
  const [uploadStatuses, setUploadStatuses] = useState(() => (
    applicantSession?.status === 'active'
      ? applicantSession.uploads
      : applicantSession?.status === 'completed'
        ? { managerIdentity: 'uploaded', ownershipDocuments: 'skipped' }
        : { managerIdentity: 'pending', ownershipDocuments: 'pending' }
  ));
  const [uploadErrors, setUploadErrors] = useState({});
  const [uploadProgress, setUploadProgress] = useState({});
  const [statusCheckAttempt, setStatusCheckAttempt] = useState(0);
  const [managerStatusChecking, setManagerStatusChecking] = useState(
    applicantSession?.status === 'active',
  );
  const signupInFlight = useRef(false);
  const uploadInFlight = useRef(false);
  const formRef = useRef(null);

  const retryManagerStatusCheck = () => {
    setManagerStatusChecking(true);
    setStatusCheckAttempt((attempt) => attempt + 1);
  };

  const completeApplicantWorkflow = useCallback((statuses) => {
    if (
      statuses.managerIdentity === 'uploaded'
      && ['uploaded', 'skipped'].includes(statuses.ownershipDocuments)
    ) {
      clearApplicantDocumentToken('completed');
      setApplicantSession({ status: 'completed' });
      setStage('complete');
    }
  }, []);

  useEffect(() => {
    if (stage !== 'documents' || applicantSession?.status !== 'active') return undefined;
    const controller = new AbortController();
    const verifyManagerStatus = async () => {
      try {
        const response = await getApplicationManagerIdentity({ signal: controller.signal });
        if (response?.success !== true || typeof response?.data?.url !== 'string') {
          throw new Error('Invalid manager identity status response');
        }
        const current = getApplicantDocumentSession();
        if (current?.status !== 'active') return;
        const statuses = { ...current.uploads, managerIdentity: 'uploaded' };
        const updatedSession = updateApplicantDocumentSession({ uploads: statuses });
        setApplicantSession(updatedSession);
        setUploadStatuses(statuses);
        setUploadErrors((currentErrors) => ({ ...currentErrors, managerIdentity: '' }));
        completeApplicantWorkflow(statuses);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error?.response?.status === 404) {
          const current = getApplicantDocumentSession();
          if (current?.status !== 'active') return;
          const statuses = { ...current.uploads, managerIdentity: 'pending' };
          setApplicantSession(updateApplicantDocumentSession({ uploads: statuses }));
          setUploadStatuses(statuses);
          setUploadErrors((currentErrors) => ({ ...currentErrors, managerIdentity: '' }));
          return;
        }
        if (
          error?.response?.status === 401
          || error?.response?.status === 403
          || isKnownApplicantRequestNotSent(error)
        ) {
          clearApplicantDocumentToken('expired');
          setApplicantSession({ status: 'expired' });
          setStage('recovery');
          return;
        }
        setUploadErrors((currentErrors) => ({
          ...currentErrors,
          managerIdentity: data.documents.managerStatusError,
        }));
      } finally {
        if (!controller.signal.aborted) setManagerStatusChecking(false);
      }
    };

    verifyManagerStatus();
    return () => controller.abort();
  }, [
    applicantSession?.hospitalId,
    applicantSession?.status,
    completeApplicantWorkflow,
    data.documents.managerStatusError,
    stage,
    statusCheckAttempt,
  ]);

  const updateTextField = (section, field, value) => {
    setForm((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: value,
      },
    }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[`${section}.${field}`];
      return next;
    });
    setSignupError('');
  };

  const updatePassword = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      if (field === 'account.password') {
        delete next.confirmPassword;
      }
      return next;
    });
    setSignupError('');
  };

  const validateForm = () => {
    const errors = {};
    const password = form.account.password.trim();
    const requiredValues = {
      'account.username': form.account.username,
      'account.email': form.account.email,
      'account.password': form.account.password,
      confirmPassword: form.confirmPassword,
      'hospital.name': form.hospital.name,
      'hospital.country': form.hospital.country,
      'hospital.city': form.hospital.city,
      'hospital.street': form.hospital.street,
      'hospital.phone': form.hospital.phone,
      'manager.name': form.manager.name,
      'manager.email': form.manager.email,
      'manager.phone': form.manager.phone,
      'manager.nationalId': form.manager.nationalId,
    };
    Object.entries(requiredValues).forEach(([key, value]) => {
      if (!value.trim()) {
        errors[key] = data.validation.required;
      }
    });
    const passwordIsValid = password.length >= 8
      && password.length <= 128
      && /[a-z]/.test(password)
      && /[A-Z]/.test(password)
      && /\d/.test(password)
      && /[!@#$%^&*]/.test(password);

    if (password && !passwordIsValid) {
      errors['account.password'] = data.validation.passwordPolicy;
    } else if (password && form.confirmPassword.trim() && password !== form.confirmPassword.trim()) {
      errors.confirmPassword = data.validation.passwordMismatch;
    }

    if (uploadStatuses.managerIdentity !== 'uploaded' && !managerIdentityFile) {
      errors.managerIdentity = data.validation.managerIdentityRequired;
    } else if (managerIdentityFile) {
      const fileError = getDocumentValidationError(managerIdentityFile, data.validation);
      if (fileError) {
        errors.managerIdentity = fileError;
      }
    }

    if (ownershipFiles.length > MAX_OWNERSHIP_FILES) {
      errors.ownershipDocuments = data.validation.ownershipLimit.replace(
        '{count}',
        String(MAX_OWNERSHIP_FILES),
      );
    } else {
      const invalidOwnershipFile = ownershipFiles.find((file) => (
        getDocumentValidationError(file, data.validation)
      ));
      if (invalidOwnershipFile) {
        errors.ownershipDocuments = getDocumentValidationError(
          invalidOwnershipFile,
          data.validation,
        );
      }
    }

    return errors;
  };

  const handleManagerIdentityChange = (event) => {
    const [file] = Array.from(event.target.files || []);
    if (!file) {
      return;
    }

    const fileError = getDocumentValidationError(file, data.validation);
    if (fileError) {
      setFieldErrors((current) => ({ ...current, managerIdentity: fileError }));
      setUploadErrors((current) => ({ ...current, managerIdentity: fileError }));
      event.target.value = '';
      return;
    }

    setManagerIdentityFile(file);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.managerIdentity;
      return next;
    });
    setUploadErrors((current) => ({ ...current, managerIdentity: '' }));
  };

  const handleOwnershipFilesChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) {
      return;
    }

    if (files.length > MAX_OWNERSHIP_FILES) {
      const error = data.validation.ownershipLimit.replace(
        '{count}',
        String(MAX_OWNERSHIP_FILES),
      );
      setFieldErrors((current) => ({
        ...current,
        ownershipDocuments: error,
      }));
      setUploadErrors((current) => ({ ...current, ownershipDocuments: error }));
      event.target.value = '';
      return;
    }

    const invalidFile = files.find((file) => getDocumentValidationError(file, data.validation));
    if (invalidFile) {
      const error = getDocumentValidationError(invalidFile, data.validation);
      setFieldErrors((current) => ({
        ...current,
        ownershipDocuments: error,
      }));
      setUploadErrors((current) => ({ ...current, ownershipDocuments: error }));
      event.target.value = '';
      return;
    }

    setOwnershipFiles(files);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.ownershipDocuments;
      return next;
    });
    setUploadErrors((current) => ({ ...current, ownershipDocuments: '' }));
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    if (signupInFlight.current || signupOutcomeUnknown || stage !== 'details') {
      return;
    }

    if (!formRef.current?.checkValidity()) {
      formRef.current?.reportValidity();
      return;
    }

    const validationErrors = validateForm();
    setFieldErrors(validationErrors);
    setSignupError('');
    if (Object.keys(validationErrors).length) {
      return;
    }

    signupInFlight.current = true;
    setSignupPending(true);

    const hospitalEmail = form.hospital.email.trim();
    const payload = {
      account: {
        username: form.account.username.trim(),
        email: form.account.email.trim().toLowerCase(),
        password: form.account.password.trim(),
      },
      hospital: {
        name: form.hospital.name.trim(),
        country: form.hospital.country.trim(),
        city: form.hospital.city.trim(),
        street: form.hospital.street.trim(),
        phone: form.hospital.phone.trim(),
        ...(hospitalEmail ? { email: hospitalEmail.toLowerCase() } : {}),
      },
      manager: {
        name: form.manager.name.trim(),
        email: form.manager.email.trim().toLowerCase(),
        phone: form.manager.phone.trim(),
        nationalId: form.manager.nationalId.trim(),
      },
    };

    try {
      await signupHospital(payload);
      const session = getApplicantDocumentSession();
      if (session?.status !== 'active') {
        throw new Error('Applicant document session could not be restored');
      }
      const statuses = {
        managerIdentity: 'pending',
        ownershipDocuments: ownershipFiles.length ? 'pending' : 'skipped',
      };
      setApplicantSession(updateApplicantDocumentSession({ uploads: statuses }));
      setUploadStatuses(statuses);
      setSignupOutcomeUnknown(false);
      setManagerStatusChecking(true);
      setStage('documents');
    } catch (error) {
      if (isSignupOutcomeAmbiguous(error)) {
        setSignupOutcomeUnknown(true);
        clearApplicantDocumentToken('signupUnknown');
        setApplicantSession({ status: 'signupUnknown' });
        setStage('recovery');
        return;
      }

      const backendErrors = error?.response?.data?.errors;
      if (
        error?.response?.status === 409
        && error?.response?.data?.message === 'An account with this official email already exists'
      ) {
        setFieldErrors({ 'account.email': data.errors.accountEmailConflict });
        return;
      }
      if (Array.isArray(backendErrors)) {
        const mappedErrors = backendErrors.reduce((errors, item) => {
          if (typeof item?.field === 'string') {
            errors[item.field] = data.validation.invalidValue;
          }
          return errors;
        }, {});
        setFieldErrors(mappedErrors);
      }
      setSignupError(data.errors.signup);
    } finally {
      signupInFlight.current = false;
      setSignupPending(false);
    }
  };

  const updateProgress = (key, event) => {
    const progress = event.total
      ? Math.round((event.loaded / event.total) * 100)
      : null;
    setUploadProgress((current) => ({ ...current, [key]: progress }));
  };

  const uploadDocuments = async () => {
    if (uploadInFlight.current || stage !== 'documents') {
      return;
    }
    if (uploadStatuses.managerIdentity === 'unknown') {
      return;
    }
    const managerNeedsUpload = ['pending', 'failed'].includes(uploadStatuses.managerIdentity)
      && Boolean(managerIdentityFile);
    if (
      ['pending', 'failed'].includes(uploadStatuses.managerIdentity)
      && !managerIdentityFile
    ) {
      setUploadErrors((current) => ({
        ...current,
        managerIdentity: data.validation.managerIdentityRequired,
      }));
      return;
    }
    const invalidManagerFile = managerIdentityFile
      ? getDocumentValidationError(managerIdentityFile, data.validation)
      : '';
    if (invalidManagerFile) {
      setUploadErrors((current) => ({ ...current, managerIdentity: invalidManagerFile }));
      return;
    }
    const invalidOwnershipFile = ownershipFiles.find((file) => (
      getDocumentValidationError(file, data.validation)
    ));
    if (invalidOwnershipFile) {
      setUploadErrors((current) => ({
        ...current,
        ownershipDocuments: getDocumentValidationError(invalidOwnershipFile, data.validation),
      }));
      return;
    }

    const ownershipNeedsUpload = ownershipFiles.length > 0
      && (
        ['pending', 'failed'].includes(uploadStatuses.ownershipDocuments)
        || (
          uploadStatuses.ownershipDocuments === 'unknown'
          && Boolean(applicantSession?.ownershipRequestId)
        )
      );
    if (!managerNeedsUpload && !ownershipNeedsUpload) {
      return;
    }

    uploadInFlight.current = true;
    setUploadPending(true);
    setUploadErrors({});

    const nextStatuses = { ...uploadStatuses };
    const tasks = [];
    let ownershipRequestId = applicantSession?.ownershipRequestId || null;

    if (managerNeedsUpload) {
      nextStatuses.managerIdentity = 'uploading';
      setUploadProgress((current) => ({ ...current, managerIdentity: 0 }));
      tasks.push(
        Promise.resolve()
          .then(() => uploadApplicationManagerIdentity(managerIdentityFile, {
            onUploadProgress: (event) => updateProgress('managerIdentity', event),
          }))
          .then(
          () => ({ key: 'managerIdentity', status: 'uploaded' }),
          (error) => ({
            key: 'managerIdentity',
            status: (
              isDefinitiveBackendRejection(error) || isKnownApplicantRequestNotSent(error)
                ? 'failed'
                : 'unknown'
            ),
            recoveryRequired: error?.response?.status === 401
              || error?.response?.status === 403
              || isKnownApplicantRequestNotSent(error),
            error: (
              isDefinitiveBackendRejection(error) || isKnownApplicantRequestNotSent(error)
                ? data.errors.managerUpload
                : data.errors.managerUploadUnknown
            ),
          }),
          ),
      );
    }

    if (ownershipNeedsUpload) {
      if (!ownershipRequestId) ownershipRequestId = createRequestId();
      nextStatuses.ownershipDocuments = 'uploading';
      setUploadProgress((current) => ({ ...current, ownershipDocuments: 0 }));
      tasks.push(
        Promise.resolve()
          .then(() => uploadApplicationOwnershipDocuments(ownershipFiles, {
            headers: { 'Idempotency-Key': ownershipRequestId },
            onUploadProgress: (event) => updateProgress('ownershipDocuments', event),
          }))
          .then(
          () => ({ key: 'ownershipDocuments', status: 'uploaded' }),
          (error) => ({
            key: 'ownershipDocuments',
            status: (
              error?.response?.status === 409
                ? 'unknown'
                : isDefinitiveBackendRejection(error) || isKnownApplicantRequestNotSent(error)
                ? 'failed'
                : 'unknown'
            ),
            recoveryRequired: error?.response?.status === 401
              || error?.response?.status === 403
              || isKnownApplicantRequestNotSent(error),
            error: (
              error?.response?.status === 409
                ? data.documents.ownershipOutcomeUnknown
                : isDefinitiveBackendRejection(error) || isKnownApplicantRequestNotSent(error)
                ? data.errors.ownershipUpload
                : data.errors.ownershipUploadUnknown
            ),
          }),
          ),
      );
    }

    const currentSession = updateApplicantDocumentSession({
      uploads: nextStatuses,
      ownershipRequestId: ownershipNeedsUpload ? ownershipRequestId : undefined,
    });
    setApplicantSession(currentSession);
    setUploadStatuses(nextStatuses);
    const results = await Promise.all(tasks);
    const completedStatuses = { ...nextStatuses };
    const nextErrors = {};

    results.forEach((result) => {
      completedStatuses[result.key] = result.status;
      if (result.error) {
        nextErrors[result.key] = result.error;
      }
    });
    const recoveryRequired = results.some((result) => result.recoveryRequired);

    if (!ownershipFiles.length) {
      completedStatuses.ownershipDocuments = 'skipped';
    }
    setUploadStatuses(completedStatuses);
    setUploadErrors(nextErrors);
    if (recoveryRequired) {
      clearApplicantDocumentToken('expired');
      setApplicantSession({ status: 'expired' });
      setStage('recovery');
    } else {
      const requestId = completedStatuses.ownershipDocuments === 'uploaded'
        ? null
        : completedStatuses.ownershipDocuments === 'failed'
          ? null
          : ownershipRequestId;
      const updatedSession = updateApplicantDocumentSession({
        uploads: completedStatuses,
        ownershipRequestId: requestId,
      });
      setApplicantSession(updatedSession);
      completeApplicantWorkflow(completedStatuses);
    }

    uploadInFlight.current = false;
    setUploadPending(false);
  };

  const startNewApplication = () => {
    clearApplicantDocumentToken();
    setApplicantSession(null);
    setForm(initialForm);
    setManagerIdentityFile(null);
    setOwnershipFiles([]);
    setUploadStatuses({ managerIdentity: 'pending', ownershipDocuments: 'pending' });
    setUploadErrors({});
    setUploadProgress({});
    setFieldErrors({});
    setSignupError('');
    setSignupOutcomeUnknown(false);
    setStage('details');
  };

  const continueWithoutOwnership = () => {
    if (
      uploadPending
      || uploadStatuses.managerIdentity !== 'uploaded'
      || uploadStatuses.ownershipDocuments === 'unknown'
      || ownershipFiles.length
    ) return;
    const statuses = { ...uploadStatuses, ownershipDocuments: 'skipped' };
    const session = updateApplicantDocumentSession({ uploads: statuses });
    setApplicantSession(session);
    setUploadStatuses(statuses);
    completeApplicantWorkflow(statuses);
  };

  const inputClassName = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 disabled:cursor-not-allowed disabled:bg-slate-50';
  const fileInputClassName = 'block w-full cursor-pointer rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:me-4 file:cursor-pointer file:border-0 file:bg-slate-100 file:px-4 file:py-3 file:font-medium file:text-slate-700 hover:file:bg-slate-200 disabled:cursor-not-allowed';
  const fieldError = (key) => fieldErrors[key];
  const statusText = (key) => data.documentStatus[uploadStatuses[key]];
  const hasFailedUpload = Object.values(uploadStatuses).includes('failed');
  const hasUnknownUpload = Object.values(uploadStatuses).includes('unknown');
  const canRetryOwnershipSafely = uploadStatuses.ownershipDocuments === 'unknown'
    && Boolean(applicantSession?.ownershipRequestId)
    && ownershipFiles.length > 0;
  const signupLocked = signupPending || signupOutcomeUnknown;
  const ownershipLimit = data.validation.ownershipLimit.replace(
    '{count}',
    String(MAX_OWNERSHIP_FILES),
  );

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-teal-700">
            {data.eyebrow}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {data.title}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            {data.subtitle}
          </p>
        </div>

        {stage === 'details' && (
          <form
            ref={formRef}
            onSubmit={handleSignup}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
          >
            <section aria-labelledby="account-section-title" className="space-y-5">
              <h2 id="account-section-title" className="text-lg font-semibold text-slate-900">
                {data.sections.account}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  id="account-username"
                  label={data.fields.username}
                  required
                  error={fieldError('account.username')}
                >
                  <input
                    id="account-username"
                    name="account.username"
                    dir="ltr"
                    autoComplete="username"
                    maxLength={120}
                    required
                    disabled={signupLocked}
                    value={form.account.username}
                    onChange={(event) => updateTextField('account', 'username', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="account-email"
                  label={data.fields.accountEmail}
                  required
                  error={fieldError('account.email')}
                >
                  <input
                    id="account-email"
                    name="account.email"
                    dir="ltr"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={signupLocked}
                    value={form.account.email}
                    onChange={(event) => updateTextField('account', 'email', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="account-password"
                  label={data.fields.password}
                  required
                  error={fieldError('account.password')}
                  helper={data.passwordHelp}
                >
                  <div className="relative">
                    <input
                      id="account-password"
                      name="account.password"
                      dir="ltr"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={128}
                      required
                      disabled={signupLocked}
                      value={form.account.password}
                      onChange={(event) => updatePassword('account.password', event.target.value)}
                      className={`${inputClassName} pe-12`}
                    />
                    <button
                      type="button"
                      disabled={signupLocked}
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? data.hidePassword : data.showPassword}
                      className="absolute inset-y-0 end-3 flex items-center text-slate-500 hover:text-slate-700"
                    >
                      {showPassword
                        ? <EyeOff className="h-5 w-5" />
                        : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </FormField>
                <FormField
                  id="confirm-password"
                  label={data.fields.confirmPassword}
                  required
                  error={fieldError('confirmPassword')}
                >
                  <div className="relative">
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      dir="ltr"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      disabled={signupLocked}
                      value={form.confirmPassword}
                      onChange={(event) => updatePassword('confirmPassword', event.target.value)}
                      className={`${inputClassName} pe-12`}
                    />
                    <button
                      type="button"
                      disabled={signupLocked}
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      aria-label={showConfirmPassword ? data.hidePassword : data.showPassword}
                      className="absolute inset-y-0 end-3 flex items-center text-slate-500 hover:text-slate-700"
                    >
                      {showConfirmPassword
                        ? <EyeOff className="h-5 w-5" />
                        : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </FormField>
              </div>
            </section>

            <section aria-labelledby="hospital-section-title" className="space-y-5 border-t border-slate-100 pt-6">
              <h2 id="hospital-section-title" className="text-lg font-semibold text-slate-900">
                {data.sections.hospital}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  id="hospital-name"
                  label={data.fields.hospitalName}
                  required
                  error={fieldError('hospital.name')}
                >
                  <input
                    id="hospital-name"
                    name="hospital.name"
                    maxLength={160}
                    required
                    disabled={signupLocked}
                    value={form.hospital.name}
                    onChange={(event) => updateTextField('hospital', 'name', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="hospital-country"
                  label={data.fields.country}
                  required
                  error={fieldError('hospital.country')}
                >
                  <input
                    id="hospital-country"
                    name="hospital.country"
                    maxLength={120}
                    required
                    disabled={signupLocked}
                    value={form.hospital.country}
                    onChange={(event) => updateTextField('hospital', 'country', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="hospital-city"
                  label={data.fields.city}
                  required
                  error={fieldError('hospital.city')}
                >
                  <input
                    id="hospital-city"
                    name="hospital.city"
                    maxLength={120}
                    required
                    disabled={signupLocked}
                    value={form.hospital.city}
                    onChange={(event) => updateTextField('hospital', 'city', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="hospital-street"
                  label={data.fields.street}
                  required
                  error={fieldError('hospital.street')}
                >
                  <input
                    id="hospital-street"
                    name="hospital.street"
                    maxLength={200}
                    required
                    disabled={signupLocked}
                    value={form.hospital.street}
                    onChange={(event) => updateTextField('hospital', 'street', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="hospital-phone"
                  label={data.fields.hospitalPhone}
                  required
                  error={fieldError('hospital.phone')}
                >
                  <input
                    id="hospital-phone"
                    name="hospital.phone"
                    dir="ltr"
                    type="tel"
                    maxLength={40}
                    required
                    disabled={signupLocked}
                    value={form.hospital.phone}
                    onChange={(event) => updateTextField('hospital', 'phone', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="hospital-email"
                  label={`${data.fields.hospitalEmail} (${data.optional})`}
                  error={fieldError('hospital.email')}
                >
                  <input
                    id="hospital-email"
                    name="hospital.email"
                    dir="ltr"
                    type="email"
                    maxLength={254}
                    disabled={signupLocked}
                    value={form.hospital.email}
                    onChange={(event) => updateTextField('hospital', 'email', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>
            </section>

            <section aria-labelledby="manager-section-title" className="space-y-5 border-t border-slate-100 pt-6">
              <h2 id="manager-section-title" className="text-lg font-semibold text-slate-900">
                {data.sections.manager}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  id="manager-name"
                  label={data.fields.managerName}
                  required
                  error={fieldError('manager.name')}
                >
                  <input
                    id="manager-name"
                    name="manager.name"
                    maxLength={120}
                    required
                    disabled={signupLocked}
                    value={form.manager.name}
                    onChange={(event) => updateTextField('manager', 'name', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="manager-email"
                  label={data.fields.managerEmail}
                  required
                  error={fieldError('manager.email')}
                >
                  <input
                    id="manager-email"
                    name="manager.email"
                    dir="ltr"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    disabled={signupLocked}
                    value={form.manager.email}
                    onChange={(event) => updateTextField('manager', 'email', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="manager-phone"
                  label={data.fields.managerPhone}
                  required
                  error={fieldError('manager.phone')}
                >
                  <input
                    id="manager-phone"
                    name="manager.phone"
                    dir="ltr"
                    type="tel"
                    maxLength={40}
                    required
                    disabled={signupLocked}
                    value={form.manager.phone}
                    onChange={(event) => updateTextField('manager', 'phone', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField
                  id="manager-national-id"
                  label={data.fields.nationalId}
                  required
                  error={fieldError('manager.nationalId')}
                >
                  <input
                    id="manager-national-id"
                    name="manager.nationalId"
                    dir="ltr"
                    maxLength={100}
                    required
                    disabled={signupLocked}
                    value={form.manager.nationalId}
                    onChange={(event) => updateTextField('manager', 'nationalId', event.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>
            </section>

            <section aria-labelledby="documents-section-title" className="space-y-5 border-t border-slate-100 pt-6">
              <div>
                <h2 id="documents-section-title" className="text-lg font-semibold text-slate-900">
                  {data.sections.documents}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">{data.documents.help}</p>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  id="manager-identity"
                  label={data.fields.managerIdentity}
                  required
                  error={fieldError('managerIdentity')}
                  helper={data.documents.fileHelp}
                >
                  <input
                    id="manager-identity"
                    name="managerIdentity"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    required
                    disabled={signupLocked}
                    onChange={handleManagerIdentityChange}
                    className={fileInputClassName}
                  />
                  {managerIdentityFile && (
                    <p className="mt-2 break-all text-sm text-slate-600">
                      {managerIdentityFile.name}
                    </p>
                  )}
                </FormField>
                <FormField
                  id="ownership-documents"
                  label={`${data.fields.ownershipDocuments} (${data.optional})`}
                  error={fieldError('ownershipDocuments')}
                  helper={`${data.documents.ownershipHelp} ${ownershipLimit}`}
                >
                  <input
                    id="ownership-documents"
                    name="ownershipDocuments"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    multiple
                    disabled={signupLocked}
                    onChange={handleOwnershipFilesChange}
                    className={fileInputClassName}
                  />
                  {ownershipFiles.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm text-slate-600">
                      {ownershipFiles.map((file, index) => (
                        <li key={`${file.name}-${file.lastModified}-${index}`} className="break-all">
                          {file.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </FormField>
              </div>
            </section>

            {signupError && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {signupError}
              </p>
            )}

            <button
              type="submit"
              disabled={signupLocked}
              className="flex w-full items-center justify-center rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signupPending ? data.buttons.submitting : data.buttons.submit}
            </button>
            <p className="text-center text-sm text-slate-600">
              {data.haveAccount}{' '}
              <Link
                to="/login"
                aria-disabled={signupLocked}
                className={`font-semibold text-teal-700 hover:text-teal-800 ${signupLocked ? 'pointer-events-none opacity-50' : ''}`}
              >
                {data.login}
              </Link>
            </p>
          </form>
        )}

        {stage === 'recovery' && (
          <section className="space-y-5 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm sm:p-8">
            <p role="alert" className="text-sm leading-6 text-amber-900">
              {applicantSession?.status === 'signupUnknown'
                ? data.documents.signupOutcomeUnknown
                : data.documents.recoveryExpired}
            </p>
            {applicantSession?.status !== 'signupUnknown' && (
              <button
                type="button"
                onClick={startNewApplication}
                className="w-full rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                {data.documents.startNewApplication}
              </button>
            )}
          </section>
        )}

        {stage === 'documents' && (
          <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {data.documents.stageTitle}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {data.documents.stageDescription}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              {data.documents.tokenWarning}
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{data.fields.managerIdentity}</h3>
                  <span className="text-sm text-slate-600">
                    {statusText('managerIdentity')}
                  </span>
                </div>
                <p className="mt-2 break-all text-sm text-slate-600">
                  {managerIdentityFile?.name}
                </p>
                {['pending', 'failed'].includes(uploadStatuses.managerIdentity)
                  && !managerIdentityFile && (
                  <div className="mt-4">
                    <label htmlFor="retry-manager-identity" className="mb-2 block text-sm font-medium text-slate-700">
                      {data.documents.replaceFile}
                    </label>
                    <input
                      id="retry-manager-identity"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleManagerIdentityChange}
                      className={fileInputClassName}
                    />
                  </div>
                )}
                {uploadErrors.managerIdentity === data.documents.managerStatusError && (
                  <button
                    type="button"
                    onClick={retryManagerStatusCheck}
                    disabled={managerStatusChecking}
                    className="mt-3 text-sm font-semibold text-teal-700 underline disabled:opacity-50"
                  >
                    {data.buttons.retryStatus}
                  </button>
                )}
                {uploadStatuses.managerIdentity === 'unknown' && (
                  <button
                    type="button"
                    onClick={retryManagerStatusCheck}
                    disabled={managerStatusChecking}
                    className="mt-3 text-sm font-semibold text-teal-700 underline disabled:opacity-50"
                  >
                    {managerStatusChecking
                      ? data.documents.checkingStatus
                      : data.buttons.retryStatus}
                  </button>
                )}
                {(uploadErrors.managerIdentity || fieldError('managerIdentity')) && (
                  <p role="alert" className="mt-3 text-sm text-red-600">
                    {uploadErrors.managerIdentity || fieldError('managerIdentity')}
                  </p>
                )}
                {uploadStatuses.managerIdentity === 'uploading' && (
                  <progress
                    className="mt-3 h-2 w-full accent-teal-700"
                    max="100"
                    value={uploadProgress.managerIdentity ?? undefined}
                    aria-label={data.documents.managerProgress}
                  />
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{data.fields.ownershipDocuments}</h3>
                  <span className="text-sm text-slate-600">
                    {statusText('ownershipDocuments')}
                  </span>
                </div>
                {ownershipFiles.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-sm text-slate-600">
                    {ownershipFiles.map((file, index) => (
                      <li key={`${file.name}-${file.lastModified}-${index}`} className="break-all">
                        {file.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">{data.documents.noOwnershipFiles}</p>
                )}
                {['pending', 'failed', 'unknown'].includes(uploadStatuses.ownershipDocuments)
                  && !ownershipFiles.length && (
                  <div className="mt-4">
                    <label htmlFor="retry-ownership-documents" className="mb-2 block text-sm font-medium text-slate-700">
                      {data.documents.replaceFiles}
                    </label>
                    <input
                      id="retry-ownership-documents"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      multiple
                      onChange={handleOwnershipFilesChange}
                      className={fileInputClassName}
                    />
                  </div>
                )}
                {uploadStatuses.ownershipDocuments === 'unknown' && (
                  <p role="alert" className="mt-3 text-sm text-amber-800">
                    {data.documents.ownershipOutcomeUnknown}
                  </p>
                )}
                {(uploadErrors.ownershipDocuments || fieldError('ownershipDocuments')) && (
                  <p role="alert" className="mt-3 text-sm text-red-600">
                    {uploadErrors.ownershipDocuments || fieldError('ownershipDocuments')}
                  </p>
                )}
                {uploadStatuses.ownershipDocuments === 'uploading' && (
                  <progress
                    className="mt-3 h-2 w-full accent-teal-700"
                    max="100"
                    value={uploadProgress.ownershipDocuments ?? undefined}
                    aria-label={data.documents.ownershipProgress}
                  />
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={uploadDocuments}
              disabled={
                uploadPending
                || managerStatusChecking
                || uploadStatuses.managerIdentity === 'unknown'
                || (
                  hasUnknownUpload
                  && uploadStatuses.managerIdentity === 'uploaded'
                  && !canRetryOwnershipSafely
                )
                || Boolean(fieldError('managerIdentity'))
                || Boolean(fieldError('ownershipDocuments'))
              }
              className="flex w-full items-center justify-center rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploadPending
                ? data.buttons.uploading
                : canRetryOwnershipSafely
                  ? data.buttons.retryOwnership
                : uploadStatuses.managerIdentity === 'unknown'
                  || (hasUnknownUpload && uploadStatuses.managerIdentity === 'uploaded')
                  ? canRetryOwnershipSafely
                    ? data.buttons.retryUploads
                    : data.buttons.verificationRequired
                : hasFailedUpload
                  ? data.buttons.retryUploads
                  : data.buttons.uploadDocuments}
            </button>
            {uploadStatuses.managerIdentity === 'uploaded'
              && ['pending', 'failed'].includes(uploadStatuses.ownershipDocuments)
              && !ownershipFiles.length && (
                <button
                  type="button"
                  onClick={continueWithoutOwnership}
                  disabled={uploadPending}
                  className="w-full rounded-xl border border-slate-300 px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {data.documents.continueWithoutOwnership}
                </button>
            )}
          </section>
        )}

        {stage === 'complete' && (
          <section className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm sm:p-10">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <span aria-hidden="true" className="text-2xl">✓</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">{data.success.title}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600">
              {data.success.description}
            </p>
            <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium leading-6 text-amber-900">
              {data.success.pendingReview}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

export default Register;
