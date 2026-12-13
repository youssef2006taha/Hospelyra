import { configureStore } from '@reduxjs/toolkit';
import layoutReducer from '../features/app/layout/layoutSlice.js';
import langReducer from '../features/app/lang/langSlice.js';
import uiReducer from '../features/app/ui/uiSlice.js';
import toastReducer from '../features/app/ui/toast/toastSlice.js';
import authReducer from '../features/auth/authSlice.js';

export const store = configureStore({
  reducer: {
    layout: layoutReducer,
    ui: uiReducer,
    lang: langReducer,
    toast: toastReducer,
    auth: authReducer,
  },
});