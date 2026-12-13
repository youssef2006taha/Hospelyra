import axios from "axios";
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearPlatformToken,
  getApplicantDocumentToken,
  getPlatformToken,
} from "./tokenStorage.js";

const apiInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 10000,
});

const getToken = (authContext) => {
  if (authContext === "platform") return getPlatformToken();
  if (authContext === "applicant") return getApplicantDocumentToken();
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
    if (
      error.response?.status === 401
      && error.config?._authContext === "platform"
      && getPlatformToken() === error.config?._authToken
    ) {
      clearPlatformToken();
      window.dispatchEvent(new CustomEvent(AUTH_SESSION_EXPIRED_EVENT, {
        detail: { context: "platform" },
      }));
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
export const applicantApi = createApiClient("applicant");

export default api;
