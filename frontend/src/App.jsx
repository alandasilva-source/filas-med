import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import SevereAlertBanner from './components/SevereAlertBanner';
import PrivacyModal from './components/PrivacyModal';
import ProtectedRoute from './components/ProtectedRoute';

import PublicPanelPage from './pages/PublicPanelPage';
import LoginPage from './pages/LoginPage';
import QueueManagementPage from './pages/QueueManagementPage';
import DashboardPage from './pages/DashboardPage';
import HistoryPage from './pages/HistoryPage';
import AuditLogsPage from './pages/AuditLogsPage';
import UsersPage from './pages/UsersPage';

export default function App() {
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Navbar onOpenPrivacy={() => setPrivacyOpen(true)} />
          <SevereAlertBanner />

          <main className="pb-12">
            <Routes>
              <Route path="/" element={<PublicPanelPage />} />
              <Route path="/painel" element={<PublicPanelPage />} />
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/operacao"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'PROFESSIONAL']}>
                    <QueueManagementPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/historico"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <HistoryPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/auditoria"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/usuarios"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/painel" replace />} />
            </Routes>
          </main>

          <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
