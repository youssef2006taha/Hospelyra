import api from "./axios";

export const listActivePlans = (config = {}) =>
  api.get("/plans", config);

export const getActivePlan = (planId, config = {}) =>
  api.get(`/plans/${planId}`, config);
