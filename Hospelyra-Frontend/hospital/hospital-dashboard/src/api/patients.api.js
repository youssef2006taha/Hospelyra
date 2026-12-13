import { employeeApi as api } from "./axios";

export const createPatient = (data, config = {}) =>
  api.post("/patients", data, config);

export const listPatients = (filters = {}, config = {}) =>
  api.get("/patients", { ...config, params: filters });

export const getPatient = (patientId, config = {}) =>
  api.get(`/patients/${patientId}`, config);

export const updatePatient = (patientId, data, config = {}) =>
  api.patch(`/patients/${patientId}`, data, config);
