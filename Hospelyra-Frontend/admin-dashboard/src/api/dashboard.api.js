import { platformApi as api } from "./axios";

export const getPlatformDashboard = (config = {}) =>
  api.get("/dashboard/platform", config);
