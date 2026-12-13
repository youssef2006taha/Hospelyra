const PLATFORM_TOKEN_KEY = "platformToken";
const EMPLOYEE_TOKEN_KEY = "employeeToken";
const ACTIVE_AUTH_CONTEXT_KEY = "activeAuthContext";
export const AUTH_SESSION_EXPIRED_EVENT = "hospelyra:auth-session-expired";

const validateToken = (token, key) => {
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new TypeError(`${key} must be a non-empty string`);
  }
  return token;
};

export const getPlatformToken = () =>
  sessionStorage.getItem(PLATFORM_TOKEN_KEY);

export const setPlatformToken = (token) =>
  sessionStorage.setItem(PLATFORM_TOKEN_KEY, validateToken(token, PLATFORM_TOKEN_KEY));

export const clearPlatformToken = () =>
  sessionStorage.removeItem(PLATFORM_TOKEN_KEY);

export const getEmployeeToken = () =>
  sessionStorage.getItem(EMPLOYEE_TOKEN_KEY);

export const setEmployeeToken = (token) =>
  sessionStorage.setItem(EMPLOYEE_TOKEN_KEY, validateToken(token, EMPLOYEE_TOKEN_KEY));

export const clearEmployeeToken = () =>
  sessionStorage.removeItem(EMPLOYEE_TOKEN_KEY);

export const getActiveAuthContext = () => {
  const context = sessionStorage.getItem(ACTIVE_AUTH_CONTEXT_KEY);
  return context === "platform" || context === "employee" ? context : null;
};

export const setActiveAuthContext = (context) => {
  if (context !== "platform" && context !== "employee") {
    throw new TypeError("activeAuthContext must be platform or employee");
  }
  sessionStorage.setItem(ACTIVE_AUTH_CONTEXT_KEY, context);
};

export const clearActiveAuthContext = () =>
  sessionStorage.removeItem(ACTIVE_AUTH_CONTEXT_KEY);
