import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

let client: SupabaseClient | null = null;

if (isSupabaseConfigured && supabaseUrl && supabaseAnonKey) {
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase = client;

export async function isGoogleAuthEnabled(signal: AbortSignal): Promise<boolean> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return false;

  try {
    const url = new URL('/auth/v1/settings', supabaseUrl);
    const response = await fetch(url, {
      headers: { apikey: supabaseAnonKey },
      signal,
    });
    if (!response.ok) return false;
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}

export function getGoogleRedirectError(): string | null {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const error = url.searchParams.get('error') ?? hash.get('error');
  const code = url.searchParams.get('error_code') ?? hash.get('error_code');
  if (code === 'identity_already_exists') {
    return 'This Google account is already linked to another Pennywise account.';
  }
  return error || code ? 'Google sign-in could not be completed. Please try again.' : null;
}

