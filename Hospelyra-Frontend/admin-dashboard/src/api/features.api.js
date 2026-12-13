import { platformApi as api } from "./axios";

export const listFeatures = (config = {}) =>
  api.get("/features", config);
