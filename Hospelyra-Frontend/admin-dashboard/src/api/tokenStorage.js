const PLATFORM_TOKEN_KEY = "platformToken";
export const AUTH_SESSION_EXPIRED_EVENT = "hospelyra:auth-session-expired";

const validateToken = (token) => {
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new TypeError(`${PLATFORM_TOKEN_KEY} must be a non-empty string`);
  }
  return token;
};

export const getPlatformToken = () =>
  sessionStorage.getItem(PLATFORM_TOKEN_KEY);

export const setPlatformToken = (token) =>
  sessionStorage.setItem(PLATFORM_TOKEN_KEY, validateToken(token));

export const clearPlatformToken = () =>
  sessionStorage.removeItem(PLATFORM_TOKEN_KEY);
