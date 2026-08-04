// ============================================================
//  useToast.js  —  Hook truy cập ToastContext
//  Dùng: const { showToast } = useToast();
//        showToast('Đã lưu!', 'success');
// ============================================================

import { useContext } from 'react';
import { ToastContext } from '../context/toast-context';

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}