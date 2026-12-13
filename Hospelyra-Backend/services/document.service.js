import crypto from "node:crypto";
import mongoose from "mongoose";
import cloudinary, { isCloudinaryConfigured } from "../config/cloudinary.js";
import Hospital from "../models/Hospital.model.js";
import Patient from "../models/Patient.model.js";
import AppError from "../utils/AppError.js";
import { EMPLOYEE_ROLES } from "../middleware/authorization.js";

const MAX_OWNERSHIP_DOCUMENTS = 10;
const MAX_OWNERSHIP_FILES = 5;
const SIGNED_URL_SECONDS = 5 * 60;

const detectDocumentFormat = (file) => {
  if (!file?.buffer?.length) {
    throw new AppError(400, "An empty document cannot be uploaded");
  }

  const bytes = file.buffer;
  let format;
  let mimetype;
  if (
    bytes.length >= 4
    && bytes[0] === 0xff
    && bytes[1] === 0xd8
    && bytes[2] === 0xff
    && bytes[bytes.length - 2] === 0xff
    && bytes[bytes.length - 1] === 0xd9
  ) {
    format = "jpg";
    mimetype = "image/jpeg";
  } else if (
    bytes.length >= 20
    && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    && bytes.subarray(-12).equals(Buffer.from([
      0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]))
  ) {
    format = "png";
    mimetype = "image/png";
  } else if (
    bytes.length >= 20
    && bytes.toString("ascii", 0, 4) === "RIFF"
    && bytes.toString("ascii", 8, 12) === "WEBP"
    && bytes.readUInt32LE(4) === bytes.length - 8
  ) {
    format = "webp";
    mimetype = "image/webp";
  } else if (bytes.length >= 5 && bytes.toString("ascii", 0, 5) === "%PDF-") {
    format = "pdf";
    mimetype = "application/pdf";
  } else {
    throw new AppError(400, "Only JPEG, PNG, WebP, and PDF documents are allowed");
  }

  if (file.mimetype !== mimetype) {
    throw new AppError(400, "Document content does not match its declared file type");
  }
  return { format, resourceType: format === "pdf" ? "raw" : "image" };
};

const requireCloudinary = () => {
  if (!isCloudinaryConfigured) {
    throw new AppError(503, "Document storage is not configured");
  }
};

const uploadToCloudinary = async (file, folder, detected = detectDocumentFormat(file)) => {
  requireCloudinary();
  const { format, resourceType } = detected;
  const publicId = crypto.randomUUID();

  let result;
  try {
    result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: resourceType,
          type: "authenticated",
          overwrite: false,
          unique_filename: false,
          ...(resourceType === "raw" ? { format } : {}),
        },
        (error, uploaded) => (error ? reject(error) : resolve(uploaded))
      );
      stream.end(file.buffer);
    });
  } catch (error) {
    const storageError = new AppError(502, "Document storage upload failed");
    storageError.cause = error;
    throw storageError;
  }

  if (
    !result
    || typeof result.public_id !== "string"
    || !result.public_id
    || typeof result.format !== "string"
    || result.format.toLowerCase() !== format
  ) {
    if (result?.public_id) {
      await removeCloudinaryReference({
        resourceType,
        format,
        publicId: result.public_id,
      });
    }
    throw new AppError(502, "Document storage returned an invalid reference");
  }

  return `cld:v1:${resourceType}:${format}:${result.public_id}`;
};

const parseCloudinaryReference = (reference) => {
  if (typeof reference !== "string") {
    throw new AppError(404, "Private document is unavailable");
  }
  const match = /^cld:v1:(image|raw):(jpg|png|webp|pdf):(.+)$/.exec(reference);
  if (!match || (match[1] === "raw") !== (match[2] === "pdf")) {
    throw new AppError(404, "Private document is unavailable");
  }
  return {
    resourceType: match[1],
    format: match[2],
    publicId: match[3],
  };
};

const removeCloudinaryReference = async (referenceOrParts) => {
  if (!isCloudinaryConfigured) return;
  let parts = referenceOrParts;
  if (typeof referenceOrParts === "string") {
    try {
      parts = parseCloudinaryReference(referenceOrParts);
    } catch {
      return;
    }
  }
  try {
    await cloudinary.uploader.destroy(parts.publicId, {
      resource_type: parts.resourceType,
      type: "authenticated",
      invalidate: true,
    });
  } catch (error) {
    console.error("Cloudinary document cleanup failed:", error.name || "Error");
  }
};

const cleanupUploaded = async (references) => {
  await Promise.all(references.map(removeCloudinaryReference));
};

const signedDocumentUrl = (reference) => {
  requireCloudinary();
  const { resourceType, format, publicId } = parseCloudinaryReference(reference);
  try {
    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType,
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + SIGNED_URL_SECONDS,
      attachment: true,
    });
  } catch (error) {
    const storageError = new AppError(502, "Could not create a private document link");
    storageError.cause = error;
    throw storageError;
  }
};

const requireHospitalOwner = (account, hospital) => {
  if (
    account?.role !== "hospitalAccount"
    || !hospital?._id
    || String(hospital.userId) !== String(account._id)
  ) {
    throw new AppError(403, "Hospital document access is not permitted");
  }
};

const uploadHospitalFiles = async (hospital, account, files, operation) => {
  requireHospitalOwner(account, hospital);
  if (!Array.isArray(files) || files.length === 0) {
    throw new AppError(400, "At least one document is required");
  }

  const uploadedReferences = [];
  try {
    const detectedFiles = files.map((file) => detectDocumentFormat(file));
    for (const file of files) {
      uploadedReferences.push(await uploadToCloudinary(
        file,
        `hospelyra-private/hospitals/${hospital._id}`,
        detectedFiles[uploadedReferences.length]
      ));
    }
  } catch (error) {
    await cleanupUploaded(uploadedReferences);
    throw error;
  }

  let operationResult;
  try {
    operationResult = await operation(uploadedReferences);
  } catch (error) {
    if (Number.isInteger(error?.statusCode) && error.statusCode < 500) {
      await cleanupUploaded(uploadedReferences);
    }
    // A write may have committed even when its acknowledgement failed.
    throw error;
  }
  if (!operationResult) {
    await cleanupUploaded(uploadedReferences);
    throw new AppError(409, "Hospital document record changed; please retry");
  }
  if (operationResult.replayed) {
    await cleanupUploaded(uploadedReferences);
  }
  return operationResult;
};

const uploadHospitalManagerIdentityForStatus = async (hospital, account, file, status) => (
  uploadHospitalFiles(hospital, account, [file], async ([reference]) => {
    const oldReference = hospital.manager?.identityDocument;
    const updated = await Hospital.findOneAndUpdate(
      {
        _id: hospital._id,
        userId: account._id,
        status,
      },
      { $set: { "manager.identityDocument": reference } },
      { new: true, runValidators: true }
    );
    if (updated && oldReference !== reference) {
      await removeCloudinaryReference(oldReference);
    }
    return updated;
  })
);

export const uploadHospitalManagerIdentity = async (hospital, account, file) => (
  uploadHospitalManagerIdentityForStatus(hospital, account, file, "approved")
);

export const uploadHospitalApplicationManagerIdentity = async (hospital, account, file) => (
  uploadHospitalManagerIdentityForStatus(hospital, account, file, "pending")
);

const ownershipPayloadDigest = (files) => {
  const hash = crypto.createHash("sha256");
  hash.update(`${files.length}:`);
  files.forEach((file) => {
    hash.update(`${file.buffer.length}:`);
    hash.update(file.buffer);
  });
  return hash.digest("hex");
};

const ownershipReceipt = (hospital, requestId) => (
  hospital.manager?.ownershipUploadReceipts?.find((receipt) => receipt.requestId === requestId)
);

const ownershipReceiptResult = (hospital, receipt, digest) => {
  if (receipt.payloadDigest !== digest) {
    throw new AppError(409, "This ownership upload request ID was already used for different files");
  }
  return {
    hospital,
    documentReferences: [...receipt.documentReferences],
    replayed: true,
  };
};

const uploadHospitalOwnershipDocumentsForStatus = async (
  hospital,
  account,
  files,
  status,
  requestId,
) => {
  requireHospitalOwner(account, hospital);
  if (!Array.isArray(files) || files.length === 0) {
    throw new AppError(400, "At least one document is required");
  }
  if (files.length > MAX_OWNERSHIP_FILES) {
    throw new AppError(400, `A maximum of ${MAX_OWNERSHIP_FILES} ownership documents can be uploaded per request`);
  }
  files.forEach((file) => detectDocumentFormat(file));
  let digest = null;
  if (requestId !== undefined) {
    if (typeof requestId !== "string" || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(requestId)) {
      throw new AppError(400, "Invalid ownership upload request ID");
    }
    digest = ownershipPayloadDigest(files);
    const previousReceipt = ownershipReceipt(hospital, requestId);
    if (previousReceipt) {
      return ownershipReceiptResult(hospital, previousReceipt, digest);
    }
  }
  const currentCount = hospital.manager?.ownershipDocuments?.length || 0;
  if (currentCount + files.length > MAX_OWNERSHIP_DOCUMENTS) {
    throw new AppError(400, `A hospital can have at most ${MAX_OWNERSHIP_DOCUMENTS} ownership documents`);
  }

  const uploadResult = await uploadHospitalFiles(hospital, account, files, async (references) => {
    if (requestId === undefined) {
      const updated = await Hospital.findOneAndUpdate(
        {
          _id: hospital._id,
          userId: account._id,
          status,
          $expr: {
            $lte: [
              {
                $add: [
                  { $size: { $ifNull: ["$manager.ownershipDocuments", []] } },
                  references.length,
                ],
              },
              MAX_OWNERSHIP_DOCUMENTS,
            ],
          },
        },
        {
          $push: { "manager.ownershipDocuments": { $each: references } },
          $inc: { "manager.ownershipVersion": 1 },
        },
        { new: true, runValidators: true }
      );
      if (updated) return updated;
      const currentHospital = await Hospital.findOne({
        _id: hospital._id,
        userId: account._id,
        status,
      }).select("manager.ownershipDocuments");
      const currentDocuments = currentHospital?.manager?.ownershipDocuments || [];
      if (currentHospital && currentDocuments.length + references.length > MAX_OWNERSHIP_DOCUMENTS) {
        throw new AppError(400, `A hospital can have at most ${MAX_OWNERSHIP_DOCUMENTS} ownership documents`);
      }
      return null;
    }

    let current = hospital;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const documents = current.manager?.ownershipDocuments || [];
      if (documents.length + references.length > MAX_OWNERSHIP_DOCUMENTS) {
        throw new AppError(400, `A hospital can have at most ${MAX_OWNERSHIP_DOCUMENTS} ownership documents`);
      }
      const version = Number(current.manager?.ownershipVersion) || 0;
      const updated = await Hospital.findOneAndUpdate(
        {
          _id: hospital._id,
          userId: account._id,
          status,
          $and: [
            {
              $or: [
                { "manager.ownershipVersion": version },
                { "manager.ownershipVersion": { $exists: false } },
              ],
            },
            { "manager.ownershipUploadReceipts.requestId": { $ne: requestId } },
          ],
          $expr: {
            $lte: [
              {
                $add: [
                  { $size: { $ifNull: ["$manager.ownershipDocuments", []] } },
                  references.length,
                ],
              },
              MAX_OWNERSHIP_DOCUMENTS,
            ],
          },
        },
        {
          $push: {
            "manager.ownershipDocuments": { $each: references },
            "manager.ownershipUploadReceipts": {
              requestId,
              payloadDigest: digest,
              documentReferences: [...documents, ...references],
            },
          },
          $inc: { "manager.ownershipVersion": 1 },
        },
        { new: true, runValidators: true }
      );
      if (updated) return updated;

      current = await Hospital.findOne({
        _id: hospital._id,
        userId: account._id,
        status,
      }).select("manager.ownershipDocuments manager.ownershipVersion manager.ownershipUploadReceipts");
      if (!current) return null;
      const previousReceipt = ownershipReceipt(current, requestId);
      if (previousReceipt) return ownershipReceiptResult(current, previousReceipt, digest);
    }
    throw new AppError(409, "Ownership documents changed repeatedly; please retry");
  });

  if (uploadResult?.replayed) return uploadResult;
  return {
    hospital: uploadResult,
    documentReferences: [...(uploadResult.manager?.ownershipDocuments || [])],
    replayed: false,
  };
};

export const uploadHospitalOwnershipDocuments = async (hospital, account, files, requestId) => (
  uploadHospitalOwnershipDocumentsForStatus(hospital, account, files, "approved", requestId)
);

export const uploadHospitalApplicationOwnershipDocuments = async (hospital, account, files, requestId) => (
  uploadHospitalOwnershipDocumentsForStatus(hospital, account, files, "pending", requestId)
);

const requireEmployeeDocumentAccess = (employee) => {
  if (
    !employee?._id
    || !EMPLOYEE_ROLES.includes(employee.role)
    || employee.isActive !== true
    || !employee.hospitalId
    || !["admin", "supervisor"].includes(employee.role)
  ) {
    throw new AppError(403, "Guardian document access is not permitted");
  }
  if (!mongoose.isObjectIdOrHexString(employee.hospitalId)) {
    throw new AppError(403, "A valid employee hospital context is required");
  }
  return employee.hospitalId;
};

export const uploadPatientGuardianIdentity = async (patientId, employee, file) => {
  const hospitalId = requireEmployeeDocumentAccess(employee);
  if (!mongoose.isObjectIdOrHexString(patientId)) {
    throw new AppError(400, "Invalid patient ID");
  }

  const patient = await Patient.findOne({ _id: patientId, hospitalId })
    .select("_id hospitalId guardianIdImage");
  if (!patient) {
    throw new AppError(404, "Patient not found");
  }

  const detected = detectDocumentFormat(file);
  const reference = await uploadToCloudinary(
    file,
    `hospelyra-private/patients/${hospitalId}/${patient._id}`,
    detected
  );
  try {
    const updatedPatient = await Patient.findOneAndUpdate(
      { _id: patient._id, hospitalId },
      { $set: { guardianIdImage: reference } },
      { new: true, runValidators: true }
    );
    if (!updatedPatient) {
      throw new AppError(409, "Patient document record changed; please retry");
    }
    await removeCloudinaryReference(patient.guardianIdImage);
    return updatedPatient;
  } catch (error) {
    await removeCloudinaryReference(reference);
    throw error;
  }
};

const getPrivateUrl = (reference) => ({ url: signedDocumentUrl(reference) });

export const getHospitalPrivateDocument = async (
  hospitalId,
  documentType,
  index,
  account,
  authenticatedHospital
) => {
  if (!mongoose.isObjectIdOrHexString(hospitalId)) {
    throw new AppError(400, "Invalid hospital ID");
  }
  if (!["manager-identity", "ownership"].includes(documentType)) {
    throw new AppError(400, "Invalid hospital document type");
  }

  const hospital = await Hospital.findById(hospitalId)
    .select("_id userId status manager.identityDocument manager.ownershipDocuments");
  if (!hospital) {
    throw new AppError(404, "Hospital not found");
  }

  if (account?.role === "hospitalAccount") {
    requireHospitalOwner(account, authenticatedHospital?._id?.toString() === String(hospital._id)
      ? authenticatedHospital
      : null);
    if (hospital.status !== authenticatedHospital?.status) {
      throw new AppError(403, "Hospital document access is not permitted");
    }
  } else if (
    !["superAdmin", "platformAdmin"].includes(account?.role)
    || hospital.status !== "pending"
  ) {
    throw new AppError(403, "Hospital document access is not permitted");
  }

  if (documentType === "manager-identity") {
    return getPrivateUrl(hospital.manager?.identityDocument);
  }
  if (!Number.isInteger(index) || index < 0) {
    throw new AppError(400, "Invalid ownership document index");
  }
  return getPrivateUrl(hospital.manager?.ownershipDocuments?.[index]);
};

export const getPatientPrivateDocument = async (patientId, employee) => {
  const hospitalId = requireEmployeeDocumentAccess(employee);
  if (!mongoose.isObjectIdOrHexString(patientId)) {
    throw new AppError(400, "Invalid patient ID");
  }
  const patient = await Patient.findOne({ _id: patientId, hospitalId })
    .select("_id guardianIdImage");
  if (!patient) {
    throw new AppError(404, "Patient not found");
  }
  return getPrivateUrl(patient.guardianIdImage);
};
