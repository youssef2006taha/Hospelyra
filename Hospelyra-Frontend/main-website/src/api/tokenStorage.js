const PLATFORM_TOKEN_KEY = "platformToken";
const APPLICANT_DOCUMENT_SESSION_KEY = "applicantDocumentSession";
const APPLICANT_DOCUMENT_STATE_KEY = "applicantDocumentState";
export const AUTH_SESSION_EXPIRED_EVENT = "hospelyra:auth-session-expired";

const objectIdPattern = /^[a-f\d]{24}$/i;
const uuidPattern = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const uploadStatuses = new Set([
  "pending",
  "uploading",
  "uploaded",
  "failed",
  "unknown",
  "skipped",
]);

const validateToken = (token, key) => {
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new TypeError(`${key} must be a non-empty string`);
  }
  return token;
};

export const getPlatformToken = () =>
  sessionStorage.getItem(PLATFORM_TOKEN_KEY);

export const setPlatformToken = (token) =>
  sessionStorage.setItem(PLATFORM_TOKEN_KEY, validateToken(token, PLATFORM_TOKEN_KEY));

export const clearPlatformToken = () =>
  sessionStorage.removeItem(PLATFORM_TOKEN_KEY);

const decodeTokenPayload = (token) => {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    return JSON.parse(payload);
  } catch {
    return null;
  }
};

const invalidApplicantSession = () => {
  sessionStorage.removeItem(APPLICANT_DOCUMENT_SESSION_KEY);
  sessionStorage.setItem(APPLICANT_DOCUMENT_STATE_KEY, "expired");
  return { status: "expired" };
};

const readApplicantDocumentSession = () => {
  const rawSession = sessionStorage.getItem(APPLICANT_DOCUMENT_SESSION_KEY);
  if (!rawSession) {
    const status = sessionStorage.getItem(APPLICANT_DOCUMENT_STATE_KEY);
    return status ? { status } : null;
  }

  try {
    const stored = JSON.parse(rawSession);
    const token = validateToken(stored.token, "applicantDocumentToken");
    const payload = decodeTokenPayload(token);
    const now = Math.floor(Date.now() / 1000);
    if (
      !objectIdPattern.test(stored.hospitalId || "")
      || !objectIdPattern.test(stored.accountId || "")
      || payload?.purpose !== "hospitalApplicationDocuments"
      || payload.role !== "hospitalAccount"
      || payload.hospitalId !== stored.hospitalId
      || payload._id !== stored.accountId
      || !Number.isSafeInteger(payload.exp)
      || payload.exp <= now
      || !stored.uploads
      || !uploadStatuses.has(stored.uploads.managerIdentity)
      || !uploadStatuses.has(stored.uploads.ownershipDocuments)
      || (
        stored.ownershipRequestId !== null
        && stored.ownershipRequestId !== undefined
        && !uuidPattern.test(stored.ownershipRequestId)
      )
    ) {
      return invalidApplicantSession();
    }

    const uploads = { ...stored.uploads };
    for (const key of Object.keys(uploads)) {
      if (uploads[key] === "uploading") uploads[key] = "unknown";
    }
    if (JSON.stringify(uploads) !== JSON.stringify(stored.uploads)) {
      sessionStorage.setItem(
        APPLICANT_DOCUMENT_SESSION_KEY,
        JSON.stringify({ ...stored, uploads }),
      );
    }

    return {
      status: "active",
      hospitalId: stored.hospitalId,
      expiresAt: payload.exp,
      uploads,
      ownershipRequestId: stored.ownershipRequestId || null,
    };
  } catch {
    return invalidApplicantSession();
  }
};

export const getApplicantDocumentSession = () => readApplicantDocumentSession();

export const getApplicantDocumentToken = () => {
  const session = readApplicantDocumentSession();
  if (session?.status !== "active") return null;
  const stored = JSON.parse(sessionStorage.getItem(APPLICANT_DOCUMENT_SESSION_KEY));
  return stored.token;
};

export const setApplicantDocumentToken = (token, hospitalId) => {
  const validToken = validateToken(token, "applicantDocumentToken");
  const payload = decodeTokenPayload(validToken);
  if (
    !objectIdPattern.test(hospitalId || "")
    || payload?.purpose !== "hospitalApplicationDocuments"
    || payload.role !== "hospitalAccount"
    || payload.hospitalId !== hospitalId
    || !objectIdPattern.test(payload._id || "")
    || !Number.isSafeInteger(payload.exp)
    || payload.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new TypeError("Invalid hospital application document token");
  }
  sessionStorage.setItem(APPLICANT_DOCUMENT_SESSION_KEY, JSON.stringify({
    token: validToken,
    hospitalId,
    accountId: payload._id,
    uploads: { managerIdentity: "pending", ownershipDocuments: "pending" },
    ownershipRequestId: null,
  }));
  sessionStorage.removeItem(APPLICANT_DOCUMENT_STATE_KEY);
};

export const updateApplicantDocumentSession = (updates) => {
  const current = readApplicantDocumentSession();
  if (current?.status !== "active") return current;
  const stored = JSON.parse(sessionStorage.getItem(APPLICANT_DOCUMENT_SESSION_KEY));
  const next = {
    ...stored,
    uploads: { ...stored.uploads, ...(updates.uploads || {}) },
    ...(updates.ownershipRequestId !== undefined
      ? { ownershipRequestId: updates.ownershipRequestId }
      : {}),
  };
  if (
    !uploadStatuses.has(next.uploads.managerIdentity)
    || !uploadStatuses.has(next.uploads.ownershipDocuments)
  ) {
    throw new TypeError("Invalid applicant document upload status");
  }
  sessionStorage.setItem(APPLICANT_DOCUMENT_SESSION_KEY, JSON.stringify(next));
  return readApplicantDocumentSession();
};

export const clearApplicantDocumentToken = (status = null) => {
  sessionStorage.removeItem(APPLICANT_DOCUMENT_SESSION_KEY);
  if (status) sessionStorage.setItem(APPLICANT_DOCUMENT_STATE_KEY, status);
  else sessionStorage.removeItem(APPLICANT_DOCUMENT_STATE_KEY);
};
