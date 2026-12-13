import { employeeApi as api } from "./axios";

export const createSession = (data, config = {}) =>
  api.post("/sessions", data, config);

export const listSessions = (filters = {}, config = {}) =>
  api.get("/sessions", { ...config, params: filters });

export const listAvailableDoctors = (config = {}) =>
  api.get("/sessions/doctors", config);

export const getSession = (sessionId, config = {}) =>
  api.get(`/sessions/${sessionId}`, config);

export const updateSession = (sessionId, data, config = {}) =>
  api.patch(`/sessions/${sessionId}`, data, config);

export const approveSession = (sessionId, data, config = {}) =>
  api.patch(`/sessions/${sessionId}/approve`, data, config);

export const rejectSession = (sessionId, config = {}) =>
  api.patch(`/sessions/${sessionId}/reject`, {}, config);

export const completeSession = (sessionId, config = {}) =>
  api.patch(`/sessions/${sessionId}/complete`, {}, config);

export const cancelSession = (sessionId, config = {}) =>
  api.patch(`/sessions/${sessionId}/cancel`, {}, config);
