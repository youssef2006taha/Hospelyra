import { platformApi as api } from "./axios";

export const getHospitalManagerIdentity = (hospitalId, config = {}) =>
  api.get(`/documents/hospitals/${hospitalId}/manager-identity`, config);

export const getHospitalOwnershipDocument = (
  hospitalId,
  index,
  config = {},
) => api.get(
  `/documents/hospitals/${hospitalId}/ownership/${index}`,
  config,
);
