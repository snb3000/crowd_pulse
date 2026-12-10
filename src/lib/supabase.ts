import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = createClient(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseKey ?? "placeholder-anon-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

export const ROOM = "nyc";

export const EMOJIS = ["🔥", "👏", "😂", "🤯", "❤️", "🚀"] as const;

export type Emoji = (typeof EMOJIS)[number];

const emojiSet: ReadonlySet<string> = new Set(EMOJIS);

export function isEmoji(value: string): value is Emoji {
  return emojiSet.has(value);
}

export function emptyReactionTotals(): Record<Emoji, number> {
  return {
    "🔥": 0,
    "👏": 0,
    "😂": 0,
    "🤯": 0,
    "❤️": 0,
    "🚀": 0,
  };
}
