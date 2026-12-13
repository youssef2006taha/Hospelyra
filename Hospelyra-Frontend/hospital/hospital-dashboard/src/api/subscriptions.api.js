import { platformApi as api } from "./axios";

export const subscribeToPlan = (planId, config = {}) =>
  api.post("/subscriptions", { planId }, config);

export const getCurrentSubscription = (config = {}) =>
  api.get("/subscriptions/me", config);
