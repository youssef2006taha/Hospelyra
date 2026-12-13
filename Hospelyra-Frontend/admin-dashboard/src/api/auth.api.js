import api, { platformApi } from "./axios";

export const loginPlatform = (credentials, config = {}) =>
  api.post("/auth/platform/login", credentials, config);

export const getPlatformMe = (config = {}) =>
  platformApi.get("/auth/platform/me", config);

export const logoutPlatform = (config = {}) =>
  platformApi.post("/auth/platform/logout", undefined, config);
