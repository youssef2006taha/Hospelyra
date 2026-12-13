import { applicantApi as api } from "./axios";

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

export const uploadApplicationManagerIdentity = (file, config = {}) =>
  api.post(
    "/documents/applications/me/manager-identity",
    singleFileForm(file),
    config,
  );

export const uploadApplicationOwnershipDocuments = (files, config = {}) =>
  api.post(
    "/documents/applications/me/ownership",
    multipleFilesForm(files),
    config,
  );

export const getApplicationManagerIdentity = (config = {}) =>
  api.get("/documents/applications/me/manager-identity", config);

export const getApplicationOwnershipDocument = (index, config = {}) =>
  api.get(`/documents/applications/me/ownership/${index}`, config);
