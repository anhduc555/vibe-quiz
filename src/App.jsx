// ============================================================
//  App.jsx  —  QuizForge
//  Routing + global providers (Auth, Toast).
// ============================================================

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import DashboardPage from './pages/DashboardPage';
import ManagePage from './pages/ManagePage';
import ExamPage from './pages/ExamPage';
import ReviewPage from './pages/ReviewPage';
import ResultsPage from './pages/ResultsPage';
import HistoryPage from './pages/HistoryPage';
import LoginPage from './pages/LoginPage';

// Hỗ trợ deploy dưới subpath (GitHub Pages). BASE_URL do Vite chèn lúc build.
const BASENAME = import.meta.env.BASE_URL?.replace(/\/$/, '') || '';

export default function App() {
  return (
    <BrowserRouter basename={BASENAME}>
      <ToastProvider>
        <AuthProvider>
          <div className="app-shell">
            <Navbar />
            <Routes>
              {/* Public */}
              <Route path="/" element={<DashboardPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/exam" element={<ExamPage />} />
              <Route path="/review" element={<ReviewPage />} />

              {/* Phase 4: chỉ admin được quản lý câu hỏi */}
              <Route
                path="/manage"
                element={
                  <ProtectedRoute requireAdmin>
                    <ManagePage />
                  </ProtectedRoute>
                }
              />

              {/* Phase 3: kết quả & lịch sử */}
              <Route path="/results/:sessionId" element={<ResultsPage />} />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <HistoryPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}