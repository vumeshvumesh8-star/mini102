import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { envConfig } from '@/config/env';
import { supabase } from '@/lib/supabase';
import {
  AuthContext,
  type AuthActionResult,
  type AuthContextValue,
} from './useAuth';

const MISSING_CONFIG_MESSAGE =
  'Supabase is not configured. Copy .env.example to .env and provide VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';

/**
 * Provides persistent Supabase authentication state, sign-up/login/logout,
 * and forgot/reset password flows without ever faking user sessions.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase));
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [isLocalPreview, setIsLocalPreview] = useState<boolean>(envConfig.allowLocalPreview);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error) {
          setAuthError(error.message);
        } else {
          setSession(data.session);
        }
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setAuthError(
          err instanceof Error ? err.message : 'Failed to verify authentication session.'
        );
        setIsLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setAuthError(null);
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setIsPasswordRecovery(false);
      }
    });

    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      isLoading,
      isSupabaseConfigured: envConfig.isSupabaseConfigured,
      isPasswordRecovery,
      isLocalPreview,
      authError,
      signIn: async (email: string, password: string): Promise<AuthActionResult> => {
        if (!supabase) return { error: MISSING_CONFIG_MESSAGE };
        try {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          return error ? { error: error.message } : { error: null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Failed to fetch' };
        }
      },
      signUp: async (
        email: string,
        password: string,
        businessName: string
      ): Promise<AuthActionResult> => {
        if (!supabase) return { error: MISSING_CONFIG_MESSAGE };
        try {
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { business_name: businessName },
            },
          });
          if (error) return { error: error.message };
          const isObfuscatedExistingUser =
            !data.session &&
            Array.isArray(data.user?.identities) &&
            data.user.identities.length === 0;
          if (isObfuscatedExistingUser) {
            return { error: 'User already registered' };
          }
          return {
            error: null,
            requiresEmailConfirmation: !data.session,
          };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Failed to fetch' };
        }
      },
      requestPasswordReset: async (email: string): Promise<AuthActionResult> => {
        if (!supabase) return { error: MISSING_CONFIG_MESSAGE };
        const redirectTo = `${window.location.origin}/reset-password`;
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        return error ? { error: error.message } : { error: null };
      },
      updatePassword: async (newPassword: string): Promise<AuthActionResult> => {
        if (!supabase) return { error: MISSING_CONFIG_MESSAGE };
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) return { error: error.message };
        setIsPasswordRecovery(false);
        return { error: null };
      },
      enterLocalPreview: () => {
        if (envConfig.allowLocalPreview) {
          setIsLocalPreview(true);
        }
      },
      exitLocalPreview: () => {
        setIsLocalPreview(false);
      },
      signOut: async (): Promise<void> => {
        setIsLocalPreview(false);
        if (!supabase) return;
        await supabase.auth.signOut();
      },
    }),
    [session, isLoading, isPasswordRecovery, isLocalPreview, authError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
