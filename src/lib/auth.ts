"use client";

import { isSupabaseConfigured, supabase } from "@/lib/supabase";

let pendingSignIn: Promise<string | null> | null = null;

export function ensureAnonymousUser(): Promise<string | null> {
  if (!isSupabaseConfigured) return Promise.resolve(null);
  if (pendingSignIn) return pendingSignIn;

  pendingSignIn = signIn().catch((error: unknown) => {
    pendingSignIn = null;
    throw error;
  });

  return pendingSignIn;
}

async function signIn(): Promise<string | null> {
  const { data: existing, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const existingId = existing.session?.user.id;
  if (existingId) return existingId;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return data.user?.id ?? null;
}
