import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './store/AuthContext';
import Sidebar from './components/common/Sidebar';
import { Spinner } from './components/common/UI';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import CreateProject from './pages/CreateProject';
import { Requests, RequestDetail } from './pages/Requests';
import { Capacity, Departments, UsersPage } from './pages/Misc';

function AppLayout() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="prms-main" style={{ flex: 1, padding: '28px 32px', minWidth: 0, minHeight: '100vh' }}>
        <Outlet />
      </main>
    </div>
  );
}

function ProtectedRoute({ roles }) {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <Spinner />
    </div>
  );
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function PublicRoute() {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'var(--bg-card)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              fontSize: 13,
              borderRadius: 10,
              boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            },
            success: { iconTheme: { primary: '#4ade80', secondary: 'var(--bg-card)' } },
            error:   { iconTheme: { primary: '#f87171', secondary: 'var(--bg-card)' } },
          }}
        />
        <Routes>
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/projects" element={<Projects />} />

              <Route element={<ProtectedRoute roles={['pmo']} />}>
                <Route path="/projects/new" element={<CreateProject />} />
                <Route path="/departments" element={<Departments />} />
                <Route path="/users" element={<UsersPage />} />
              </Route>

              <Route path="/projects/:id" element={<ProjectDetail />} />

              <Route element={<ProtectedRoute roles={['pmo', 'department_head']} />}>
                <Route path="/requests" element={<Requests />} />
                <Route path="/requests/:id" element={<RequestDetail />} />
                <Route path="/capacity" element={<Capacity />} />
              </Route>
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
