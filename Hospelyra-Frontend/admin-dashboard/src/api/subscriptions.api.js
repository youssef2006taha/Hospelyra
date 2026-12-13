import { platformApi as api } from "./axios";

export const listSubscriptions = (config = {}) =>
  api.get("/subscriptions", config);

export const getSubscription = (subscriptionId, config = {}) =>
  api.get(`/subscriptions/${subscriptionId}`, config);

export const activateSubscription = (subscriptionId, config = {}) =>
  api.patch(`/subscriptions/${subscriptionId}/activate`, undefined, config);

export const cancelSubscription = (subscriptionId, config = {}) =>
  api.patch(`/subscriptions/${subscriptionId}/cancel`, undefined, config);
