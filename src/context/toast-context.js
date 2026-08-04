// ============================================================
//  toast-context.js  —  Context object cho hệ thống thông báo
// ============================================================

import { createContext } from 'react';

export const ToastContext = createContext(null);

export const TOAST_ICONS = {
  success: '✓',
  error:   '✕',
  info:    'ℹ',
  warning: '⚠',
};