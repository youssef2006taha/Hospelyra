import { platformApi as api } from "./axios";

export const listPlans = (config = {}) =>
  api.get("/plans/admin", config);

export const getPlan = (planId, config = {}) =>
  api.get(`/plans/admin/${planId}`, config);

export const createPlan = (data, config = {}) =>
  api.post("/plans", data, config);

export const updatePlan = (planId, data, config = {}) =>
  api.patch(`/plans/${planId}`, data, config);

export const setPlanStatus = (planId, isActive, config = {}) =>
  api.patch(`/plans/${planId}/status`, { isActive }, config);

export const deletePlan = (planId, config = {}) =>
  api.delete(`/plans/${planId}`, config);
