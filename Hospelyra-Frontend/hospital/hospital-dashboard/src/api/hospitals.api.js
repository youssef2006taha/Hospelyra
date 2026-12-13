import { platformApi as api } from "./axios";

export const listPendingHospitals = (config = {}) =>
  api.get("/hospitals/pending", config);

export const approveHospital = (hospitalId, config = {}) =>
  api.patch(`/hospitals/${hospitalId}/approve`, undefined, config);

export const rejectHospital = (hospitalId, config = {}) =>
  api.patch(`/hospitals/${hospitalId}/reject`, undefined, config);
