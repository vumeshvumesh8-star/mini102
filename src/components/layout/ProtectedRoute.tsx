import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingIndicator } from '@/components/ui';
import { envConfig } from '@/config/env';
import { useAuth } from '@/context/useAuth';

export interface ProtectedRouteProps {
  children: ReactNode;
}

/**
 * Guards authenticated application routes.
 * Waits for persistent session restoration before deciding whether to redirect
 * unauthenticated visitors to /login.
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, isLoading, isLocalPreview } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md">
          <LoadingIndicator
            title="Verifying authentication session..."
            description="Checking persistent Supabase session credentials."
          />
        </div>
      </div>
    );
  }

  const allowOfflinePreview = envConfig.allowLocalPreview && isLocalPreview;

  if (!user && !allowOfflinePreview) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
