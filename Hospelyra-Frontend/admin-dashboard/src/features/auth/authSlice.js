import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getPlatformMe, loginPlatform, logoutPlatform } from '../../api/auth.api.js';
import {
  clearPlatformToken,
  getPlatformToken,
  setPlatformToken,
} from '../../api/tokenStorage.js';

const platformAdminRoles = ['superAdmin', 'platformAdmin'];

export const restorePlatformSession = createAsyncThunk(
  'auth/restorePlatformSession',
  async ({ failedMessage } = {}, { rejectWithValue }) => {
    if (!getPlatformToken()) return null;

    try {
      const response = await getPlatformMe();
      const account = response?.data?.account;
      if (response?.success !== true || !account) {
        throw new Error(failedMessage);
      }
      if (!platformAdminRoles.includes(account?.role)) {
        clearPlatformToken();
        return null;
      }
      return account;
    } catch (error) {
      if (error.response?.status === 401) {
        clearPlatformToken();
        return null;
      }
      return rejectWithValue(failedMessage);
    }
  },
  {
    condition: (_, { getState }) =>
      ['idle', 'error'].includes(getState().auth.status),
  },
);

export const loginPlatformSession = createAsyncThunk(
  'auth/loginPlatformSession',
  async ({ email, password, messages }, { rejectWithValue }) => {
    try {
      const response = await loginPlatform({ email, password });
      const payload = response?.data;
      if (
        response?.success !== true
        || !payload?.token
        || !payload.account
        || !platformAdminRoles.includes(payload.account.role)
      ) {
        return rejectWithValue(messages.unauthorized);
      }
      setPlatformToken(payload.token);
      return payload.account;
    } catch (error) {
      const fallback = error.response?.status === 401
        ? messages.invalidCredentials
        : error.response?.status === 429
          ? messages.rateLimited
          : messages.failed;
      return rejectWithValue(fallback);
    }
  },
);

export const logoutPlatformSession = createAsyncThunk(
  'auth/logoutPlatformSession',
  async (failedMessage, { rejectWithValue }) => {
    const token = getPlatformToken();
    try {
      const response = await logoutPlatform();
      if (response?.success !== true || response.data?.loggedOut !== true) {
        return rejectWithValue(failedMessage);
      }
      return true;
    } catch {
      return rejectWithValue(failedMessage);
    } finally {
      if (getPlatformToken() === token) clearPlatformToken();
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    status: 'idle',
    account: null,
    error: null,
    loginStatus: 'idle',
    logoutStatus: 'idle',
  },
  reducers: {
    platformSessionExpired(state) {
      state.status = 'unauthenticated';
      state.account = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restorePlatformSession.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(restorePlatformSession.fulfilled, (state, action) => {
        state.account = action.payload;
        state.status = action.payload ? 'authenticated' : 'unauthenticated';
      })
      .addCase(restorePlatformSession.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload;
      })
      .addCase(loginPlatformSession.pending, (state) => {
        state.loginStatus = 'pending';
        state.error = null;
      })
      .addCase(loginPlatformSession.fulfilled, (state, action) => {
        state.loginStatus = 'idle';
        state.status = 'authenticated';
        state.account = action.payload;
        state.error = null;
      })
      .addCase(loginPlatformSession.rejected, (state, action) => {
        state.loginStatus = 'idle';
        state.error = action.payload;
      })
      .addCase(logoutPlatformSession.pending, (state) => {
        state.logoutStatus = 'pending';
      })
      .addCase(logoutPlatformSession.fulfilled, (state) => {
        state.logoutStatus = 'idle';
        state.status = 'unauthenticated';
        state.account = null;
        state.error = null;
      })
      .addCase(logoutPlatformSession.rejected, (state, action) => {
        state.logoutStatus = 'idle';
        state.status = 'unauthenticated';
        state.account = null;
        state.error = action.payload;
      });
  },
});

export const { platformSessionExpired } = authSlice.actions;
export default authSlice.reducer;
