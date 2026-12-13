import api, { employeeApi, platformApi } from "./axios";

export const loginPlatform = (credentials, config = {}) =>
  api.post("/auth/platform/login", credentials, config);

export const getPlatformMe = (config = {}) =>
  platformApi.get("/auth/platform/me", config);

export const logoutPlatform = (config = {}) =>
  platformApi.post("/auth/platform/logout", undefined, config);

export const loginEmployee = (credentials, config = {}) =>
  api.post("/auth/employee/login", credentials, config);

export const getEmployeeMe = (config = {}) =>
  employeeApi.get("/auth/employee/me", config);

export const logoutEmployee = (config = {}) =>
  employeeApi.post("/auth/employee/logout", undefined, config);
