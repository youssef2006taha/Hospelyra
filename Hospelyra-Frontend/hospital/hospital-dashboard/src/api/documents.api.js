import { employeeApi, platformApi } from "./axios";

const singleFileForm = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return formData;
};

const multipleFilesForm = (files) => {
  const formData = new FormData();
  Array.from(files).forEach((file) => formData.append("files", file));
  return formData;
};

export const uploadMyHospitalManagerIdentity = (file, config = {}) =>
  platformApi.post(
    "/documents/hospitals/me/manager-identity",
    singleFileForm(file),
    config,
  );

export const uploadMyHospitalOwnershipDocuments = (files, config = {}) =>
  platformApi.post(
    "/documents/hospitals/me/ownership",
    multipleFilesForm(files),
    config,
  );

export const getMyHospitalManagerIdentity = (config = {}) =>
  platformApi.get("/documents/hospitals/me/manager-identity", config);

export const getMyHospitalOwnershipDocument = (index, config = {}) =>
  platformApi.get(`/documents/hospitals/me/ownership/${index}`, config);

export const uploadPatientGuardianIdentity = (
  patientId,
  file,
  config = {},
) => employeeApi.post(
  `/documents/patients/${patientId}/guardian-identity`,
  singleFileForm(file),
  config,
);

export const getPatientGuardianIdentity = (patientId, config = {}) =>
  employeeApi.get(`/documents/patients/${patientId}/guardian-identity`, config);
