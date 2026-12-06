import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { envConfig } from '@/config/env';

/**
 * Shared Supabase client instance.
 * Remains `null` until valid VITE_SUPABASE_URL and a public key
 * (`VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY`) are provided.
 * Explicitly sets `global.headers.apikey` so every PostgREST, Auth, and Edge request sends `apikey`.
 */
export const supabase: SupabaseClient | null = envConfig.isSupabaseConfigured
  ? createClient(envConfig.supabaseUrl, envConfig.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: {
          apikey: envConfig.supabaseAnonKey,
        },
      },
    })
  : null;
