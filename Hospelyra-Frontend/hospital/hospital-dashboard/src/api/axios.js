import axios from "axios";
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearActiveAuthContext,
  clearEmployeeToken,
  clearPlatformToken,
  getActiveAuthContext,
  getEmployeeToken,
  getPlatformToken,
} from "./tokenStorage.js";

const apiInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 10000,
});

const getToken = (authContext) => {
  if (authContext === "platform") return getPlatformToken();
  if (authContext === "employee") return getEmployeeToken();
  if (authContext === "public") return null;
  throw new Error(`Unsupported API authentication context: ${authContext}`);
};

apiInstance.interceptors.request.use((config) => {
  const { authContext } = config;
  delete config.authContext;
  config._authContext = authContext;

  if (authContext === "public") {
    config.headers.delete("Authorization");
    return config;
  }

  const token = getToken(authContext);
  if (!token) {
    throw new Error(`Missing ${authContext} token for authenticated API request`);
  }

  config._authToken = token;
  config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

apiInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const authContext = error.config?._authContext;
    if (
      error.response?.status === 401
      && (authContext === "platform" || authContext === "employee")
      && (authContext === "platform"
        ? getPlatformToken() === error.config?._authToken
        : getEmployeeToken() === error.config?._authToken)
    ) {
      if (authContext === "platform") clearPlatformToken();
      else clearEmployeeToken();

      if (getActiveAuthContext() === authContext) {
        clearActiveAuthContext();
        window.dispatchEvent(new CustomEvent(AUTH_SESSION_EXPIRED_EVENT, {
          detail: { context: authContext },
        }));
      }
    }
    return Promise.reject(error);
  },
);

const createApiClient = (authContext) => ({
  get: (url, config = {}) =>
    apiInstance.get(url, { ...config, authContext }).then((res) => res.data),
  post: (url, data, config = {}) =>
    apiInstance.post(url, data, { ...config, authContext }).then((res) => res.data),
  patch: (url, data, config = {}) =>
    apiInstance.patch(url, data, { ...config, authContext }).then((res) => res.data),
  delete: (url, config = {}) =>
    apiInstance.delete(url, { ...config, authContext }).then((res) => res.data),
});

const api = createApiClient("public");

export const platformApi = createApiClient("platform");
export const employeeApi = createApiClient("employee");

export default api;
