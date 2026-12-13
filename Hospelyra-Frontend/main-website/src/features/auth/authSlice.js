import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getPlatformMe, loginPlatform, logoutPlatform } from '../../api/auth.api.js';
import {
  clearPlatformToken,
  getPlatformToken,
  setPlatformToken,
} from '../../api/tokenStorage.js';

const platformRoles = ['superAdmin', 'platformAdmin', 'hospitalAccount'];

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Authentication request failed.';

export const restorePlatformSession = createAsyncThunk(
  'auth/restorePlatformSession',
  async (_, { rejectWithValue }) => {
    if (!getPlatformToken()) return null;

    try {
      const response = await getPlatformMe();
      const account = response?.data?.account;
      if (!platformRoles.includes(account?.role)) {
        throw new Error('The server returned an invalid platform account.');
      }
      return {
        account,
        hospital: response?.data?.hospital || null,
      };
    } catch (error) {
      if (error.response?.status === 401) {
        clearPlatformToken();
        return null;
      }
      return rejectWithValue(getErrorMessage(error));
    }
  },
  {
    condition: (_, { getState }) =>
      ['idle', 'error'].includes(getState().auth.status),
  },
);

export const loginPlatformSession = createAsyncThunk(
  'auth/loginPlatformSession',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await loginPlatform(credentials);
      const payload = response?.data;
      if (!payload?.token || !platformRoles.includes(payload.account?.role)) {
        throw new Error('The server returned an invalid platform login response.');
      }
      setPlatformToken(payload.token);
      return {
        account: payload.account,
        hospital: payload.hospital || null,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const logoutPlatformSession = createAsyncThunk(
  'auth/logoutPlatformSession',
  async (_, { rejectWithValue }) => {
    const token = getPlatformToken();
    try {
      const response = await logoutPlatform();
      if (response?.success !== true || response?.data?.loggedOut !== true) {
        throw new Error('The server did not confirm logout.');
      }
      return true;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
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
    hospital: null,
    error: null,
    loginStatus: 'idle',
    logoutStatus: 'idle',
  },
  reducers: {
    platformSessionExpired(state) {
      state.status = 'unauthenticated';
      state.account = null;
      state.hospital = null;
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
        state.account = action.payload?.account || null;
        state.hospital = action.payload?.hospital || null;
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
        state.account = action.payload.account;
        state.hospital = action.payload.hospital;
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
        state.hospital = null;
        state.error = null;
      })
      .addCase(logoutPlatformSession.rejected, (state, action) => {
        state.logoutStatus = 'idle';
        state.status = 'unauthenticated';
        state.account = null;
        state.hospital = null;
        state.error = action.payload;
      });
  },
});

export const { platformSessionExpired } = authSlice.actions;
export default authSlice.reducer;
