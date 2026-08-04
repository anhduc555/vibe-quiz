// ============================================================
//  auth-context.js  —  Context object tách riêng
//  Tách khỏi AuthContext.jsx để file provider chỉ export component
//  (giúp React Fast Refresh hoạt động chính xác).
// ============================================================

import { createContext } from 'react';

export const AuthContext = createContext(null);