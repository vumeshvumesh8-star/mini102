import { z } from 'zod';

/**
 * Validated client-safe environment configuration.
 * Only VITE_* public keys are read here; secret / service-role keys never belong on the client.
 */
const envSchema = z.object({
  VITE_APP_NAME: z
    .string()
    .trim()
    .min(1)
    .default('ClarionBI'),
  VITE_APP_ENV: z
    .enum(['development', 'staging', 'production'])
    .default('development'),
  VITE_SUPABASE_URL: z.string().trim().optional().default(''),
  VITE_SUPABASE_ANON_KEY: z.string().trim().optional().default(''),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional().default(''),
});

const parsed = envSchema.safeParse({
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME || undefined,
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV || undefined,
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL ?? '',
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
});

export interface AppEnvConfig {
  appName: string;
  appEnv: 'development' | 'staging' | 'production';
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
  allowLocalPreview: boolean;
  configIssues: string[];
}

export function resolveSupabasePublicConfig(values: {
  appName?: string;
  appEnv?: 'development' | 'staging' | 'production';
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabasePublishableKey?: string;
}): AppEnvConfig {
  const appName = values.appName?.trim() || 'ClarionBI';
  const appEnv = values.appEnv ?? 'development';
  const supabaseUrl = (values.supabaseUrl ?? '').trim().replace(/\/+$/, '');
  const resolvedKey = (
    values.supabasePublishableKey?.trim() ||
    values.supabaseAnonKey?.trim() ||
    ''
  );
  const issues: string[] = [];

  if (!supabaseUrl) {
    issues.push('VITE_SUPABASE_URL is not set in .env or .env.local');
  } else {
    try {
      new URL(supabaseUrl);
    } catch {
      issues.push('VITE_SUPABASE_URL is not a valid URL');
    }
  }

  if (!resolvedKey) {
    issues.push(
      'Missing public Supabase key: set VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY in .env.local'
    );
  } else if (resolvedKey.startsWith('sb_secret_')) {
    issues.push(
      'Refused secret key (sb_secret_*) in client VITE_* environment. Use only your public Publishable/Anon key.'
    );
  }

  const isSupabaseConfigured = issues.length === 0;

  return {
    appName,
    appEnv,
    supabaseUrl,
    supabaseAnonKey: resolvedKey.startsWith('sb_secret_') ? '' : resolvedKey,
    isSupabaseConfigured,
    allowLocalPreview: appEnv !== 'production',
    configIssues: issues,
  };
}

function buildEnvConfig(): AppEnvConfig {
  if (!parsed.success) {
    return {
      appName: 'ClarionBI',
      appEnv: 'development',
      supabaseUrl: '',
      supabaseAnonKey: '',
      isSupabaseConfigured: false,
      allowLocalPreview: true,
      configIssues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    };
  }

  const {
    VITE_APP_NAME,
    VITE_APP_ENV,
    VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY,
    VITE_SUPABASE_PUBLISHABLE_KEY,
  } = parsed.data;

  return resolveSupabasePublicConfig({
    appName: VITE_APP_NAME,
    appEnv: VITE_APP_ENV,
    supabaseUrl: VITE_SUPABASE_URL,
    supabaseAnonKey: VITE_SUPABASE_ANON_KEY,
    supabasePublishableKey: VITE_SUPABASE_PUBLISHABLE_KEY,
  });
}

export const envConfig: AppEnvConfig = buildEnvConfig();
