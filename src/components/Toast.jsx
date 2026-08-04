// ============================================================
//  Toast.jsx  —  Provider của hệ thống thông báo toàn cục
//  Hook dùng ở: src/hooks/useToast.js
// ============================================================

import { useState, useCallback, useEffect, useRef } from 'react';
import { ToastContext, TOAST_ICONS } from '../context/toast-context';
import './Toast.css';

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef([]);

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type, exiting: false }]);

    const exitTimer = setTimeout(() => {
      setToasts(prev => prev.map(t => (t.id === id ? { ...t, exiting: true } : t)));
      const removeTimer = setTimeout(() => dismiss(id), 350);
      timersRef.current.push(removeTimer);
    }, duration);

    timersRef.current.push(exitTimer);
  }, [dismiss]);

  // Dọn timer khi unmount
  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`toast toast-${t.type} ${t.exiting ? 'toast-exit' : ''}`}
            role="alert"
          >
            <span className="toast-icon">{TOAST_ICONS[t.type]}</span>
            <span className="toast-msg">{t.message}</span>
            <button
              className="toast-close"
              onClick={() => dismiss(t.id)}
              aria-label="Đóng thông báo"
            >×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}