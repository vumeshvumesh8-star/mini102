import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { ErrorBoundary, LoadingIndicator } from '@/components/ui';
import { useAuth } from '@/context/useAuth';
import { AuthProvider } from '@/context/AuthContext';
import { WorkspaceProvider } from '@/context/WorkspaceContext';
import { ConnectionTestPage } from '@/pages/ConnectionTestPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const DataUploadPage = lazy(() =>
  import('@/pages/DataUploadPage').then((m) => ({ default: m.DataUploadPage }))
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const PerformancePage = lazy(() =>
  import('@/pages/PerformancePage').then((m) => ({ default: m.PerformancePage }))
);
const ForecastingPage = lazy(() =>
  import('@/pages/ForecastingPage').then((m) => ({ default: m.ForecastingPage }))
);
const WhatIfPage = lazy(() =>
  import('@/pages/WhatIfPage').then((m) => ({ default: m.WhatIfPage }))
);
const AiAssistantPage = lazy(() =>
  import('@/pages/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage }))
);
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const CalculationDocsPage = lazy(() =>
  import('@/pages/CalculationDocsPage').then((m) => ({ default: m.CalculationDocsPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto max-w-2xl py-12">
      <LoadingIndicator
        title="Loading workspace view..."
        description="Preparing analytical components and verified metrics."
      />
    </div>
  );
}

function RootEntryRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <RouteLoadingFallback />;
  }
  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                {/* Public authentication & connection diagnostic routes */}
                <Route path="/" element={<RootEntryRoute />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/connection-test" element={<ConnectionTestPage />} />

                {/* Protected workspace routes inside responsive AppShell */}
                <Route
                  element={
                    <ProtectedRoute>
                      <AppShell />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/data-upload" element={<DataUploadPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/performance" element={<PerformancePage />} />
                  <Route path="/forecasting" element={<ForecastingPage />} />
                  <Route path="/what-if" element={<WhatIfPage />} />
                  <Route path="/ai-assistant" element={<AiAssistantPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/calculations" element={<CalculationDocsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                </Route>

                {/* Fallback 404 route */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </WorkspaceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
