import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  getEmployeeMe,
  getPlatformMe,
  loginEmployee,
  loginPlatform,
  logoutEmployee,
  logoutPlatform,
} from '../../api/auth.api.js';
import {
  clearActiveAuthContext,
  clearEmployeeToken,
  clearPlatformToken,
  getActiveAuthContext,
  getEmployeeToken,
  getPlatformToken,
  setActiveAuthContext,
  setEmployeeToken,
  setPlatformToken,
} from '../../api/tokenStorage.js';

const employeeRoles = ['admin', 'supervisor', 'receptionist', 'doctor'];

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Authentication request failed.';

const isValidSession = (context, session) =>
  context === 'platform'
    ? session?.role === 'hospitalAccount'
    : employeeRoles.includes(session?.role);

const getStoredToken = (context) =>
  context === 'platform' ? getPlatformToken() : getEmployeeToken();

export const restoreActiveSession = createAsyncThunk(
  'auth/restoreActiveSession',
  async (_, { rejectWithValue }) => {
    const context = getActiveAuthContext();
    if (!context) return null;
    if (!getStoredToken(context)) {
      clearActiveAuthContext();
      return null;
    }

    try {
      const response =
        context === 'platform' ? await getPlatformMe() : await getEmployeeMe();
      const payload = response?.data;
      const session =
        context === 'platform' ? payload?.account : payload?.employee;
      if (!isValidSession(context, session)) {
        if (context === 'platform') clearPlatformToken();
        else clearEmployeeToken();
        clearActiveAuthContext();
        return null;
      }
      return { context, session };
    } catch (error) {
      if (error.response?.status === 401) {
        if (context === 'platform') clearPlatformToken();
        else clearEmployeeToken();
        clearActiveAuthContext();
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

export const loginHospitalAccount = createAsyncThunk(
  'auth/loginHospitalAccount',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await loginPlatform(credentials);
      const payload = response?.data;
      if (!payload?.token || payload.account?.role !== 'hospitalAccount') {
        throw new Error('This account is not a hospital account.');
      }
      setPlatformToken(payload.token);
      try {
        setActiveAuthContext('platform');
      } catch (error) {
        clearPlatformToken();
        throw error;
      }
      return { context: 'platform', session: payload.account };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const loginHospitalEmployee = createAsyncThunk(
  'auth/loginHospitalEmployee',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await loginEmployee(credentials);
      const payload = response?.data;
      if (!payload?.token || !employeeRoles.includes(payload.account?.role)) {
        throw new Error('The server returned an invalid employee login response.');
      }
      setEmployeeToken(payload.token);
      try {
        setActiveAuthContext('employee');
      } catch (error) {
        clearEmployeeToken();
        throw error;
      }
      return { context: 'employee', session: payload.account };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const logoutActiveSession = createAsyncThunk(
  'auth/logoutActiveSession',
  async (_, { getState, rejectWithValue }) => {
    const context = getState().auth.activeContext;
    if (context !== 'platform' && context !== 'employee') {
      return rejectWithValue('There is no active session to sign out.');
    }
    const token = context === 'platform' ? getPlatformToken() : getEmployeeToken();

    try {
      if (context === 'platform') {
        const response = await logoutPlatform();
        if (response?.success !== true || response?.data?.loggedOut !== true) {
          throw new Error('The server did not confirm logout.');
        }
      } else {
        const response = await logoutEmployee();
        if (response?.success !== true || response?.data?.loggedOut !== true) {
          throw new Error('The server did not confirm logout.');
        }
      }
      return context;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    } finally {
      const currentToken = context === 'platform' ? getPlatformToken() : getEmployeeToken();
      if (currentToken === token) {
        if (context === 'platform') clearPlatformToken();
        else clearEmployeeToken();
      }
      if (getActiveAuthContext() === context) clearActiveAuthContext();
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    status: 'idle',
    activeContext: null,
    platformSession: null,
    employeeSession: null,
    logoutContext: null,
    error: null,
    loginStatus: 'idle',
    logoutStatus: 'idle',
  },
  reducers: {
    activeSessionExpired(state, action) {
      const context = action.payload;
      if (
        state.activeContext !== context
        || (context !== 'platform' && context !== 'employee')
      ) return;
      state.status = 'unauthenticated';
      state.activeContext = null;
      state.platformSession = null;
      state.employeeSession = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreActiveSession.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(restoreActiveSession.fulfilled, (state, action) => {
        if (!action.payload) {
          state.status = 'unauthenticated';
          state.activeContext = null;
          state.platformSession = null;
          state.employeeSession = null;
          state.error = null;
          return;
        }
        state.activeContext = action.payload.context;
        state[`${action.payload.context}Session`] = action.payload.session;
        state[`${action.payload.context === 'platform' ? 'employee' : 'platform'}Session`] = null;
        state.status = 'authenticated';
      })
      .addCase(restoreActiveSession.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload;
      })
      .addCase(loginHospitalAccount.pending, (state) => {
        state.loginStatus = 'pending';
        state.error = null;
      })
      .addCase(loginHospitalAccount.fulfilled, (state, action) => {
        state.loginStatus = 'idle';
        state.status = 'authenticated';
        state.activeContext = action.payload.context;
        state.platformSession = action.payload.session;
        state.employeeSession = null;
        state.error = null;
      })
      .addCase(loginHospitalAccount.rejected, (state, action) => {
        state.loginStatus = 'idle';
        state.error = action.payload;
      })
      .addCase(loginHospitalEmployee.pending, (state) => {
        state.loginStatus = 'pending';
        state.error = null;
      })
      .addCase(loginHospitalEmployee.fulfilled, (state, action) => {
        state.loginStatus = 'idle';
        state.status = 'authenticated';
        state.activeContext = action.payload.context;
        state.employeeSession = action.payload.session;
        state.platformSession = null;
        state.error = null;
      })
      .addCase(loginHospitalEmployee.rejected, (state, action) => {
        state.loginStatus = 'idle';
        state.error = action.payload;
      })
      .addCase(logoutActiveSession.pending, (state) => {
        state.logoutStatus = 'pending';
        state.logoutContext = state.activeContext;
      })
      .addCase(logoutActiveSession.fulfilled, (state) => {
        state.logoutStatus = 'idle';
        if (state.activeContext === state.logoutContext) {
          state.status = 'unauthenticated';
          state.activeContext = null;
          state.platformSession = null;
          state.employeeSession = null;
          state.error = null;
        }
        state.logoutContext = null;
      })
      .addCase(logoutActiveSession.rejected, (state, action) => {
        state.logoutStatus = 'idle';
        if (state.activeContext === state.logoutContext) {
          state.status = 'unauthenticated';
          state.activeContext = null;
          state.platformSession = null;
          state.employeeSession = null;
        }
        state.error = action.payload;
        state.logoutContext = null;
      });
  },
});

export const { activeSessionExpired } = authSlice.actions;
export default authSlice.reducer;
