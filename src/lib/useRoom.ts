"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { ensureAnonymousUser } from "@/lib/auth";
import {
  applyQuestionChange,
  isQuestion,
  mergeQuestions,
  sortQuestions,
  upsertQuestion,
  type Question,
} from "@/lib/questions";
import {
  emptyReactionTotals,
  isEmoji,
  isSupabaseConfigured,
  ROOM,
  supabase,
  type Emoji,
} from "@/lib/supabase";

export type Reaction = {
  emoji: string;
  x: number;
};

export type ConnectionStatus = "unconfigured" | "connecting" | "live" | "error";

type PresenceMeta = {
  role: "phone";
  joined_at: string;
};

const QUESTION_COLUMNS = "id, room, body, votes, created_at";

type ReactionTotal = {
  emoji: string;
  total: number;
};

function isReactionTotal(value: unknown): value is ReactionTotal {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.emoji === "string" && isEmoji(row.emoji) && typeof row.total === "number";
}

function withTotals(
  current: Record<Emoji, number>,
  rows: ReactionTotal[],
): Record<Emoji, number> {
  const next = { ...current };
  for (const row of rows) {
    if (!isEmoji(row.emoji)) continue;
    next[row.emoji] = Math.max(next[row.emoji], row.total);
  }
  return next;
}

function isReaction(value: unknown): value is Reaction {
  if (!value || typeof value !== "object") return false;
  const payload = value as Record<string, unknown>;
  return (
    typeof payload.emoji === "string" &&
    isEmoji(payload.emoji) &&
    typeof payload.x === "number" &&
    payload.x >= 0 &&
    payload.x <= 100
  );
}

export function useRoom(options: {
  trackPhone: boolean;
  onReaction?: (reaction: Reaction) => void;
}) {
  const { trackPhone, onReaction } = options;
  const onReactionRef = useRef(onReaction);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [totals, setTotals] = useState(emptyReactionTotals);
  const [votedIds, setVotedIds] = useState<ReadonlySet<string>>(new Set());
  const [people, setPeople] = useState(0);
  const [status, setStatus] = useState<ConnectionStatus>(
    isSupabaseConfigured ? "connecting" : "unconfigured",
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onReactionRef.current = onReaction;
  }, [onReaction]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;

    void supabase
      .from("questions")
      .select(QUESTION_COLUMNS)
      .eq("room", ROOM)
      .order("votes", { ascending: false })
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) {
          setError(loadError.message);
          return;
        }
        const rows = (data ?? []).filter(isQuestion);
        setQuestions((current) => mergeQuestions(rows, current));
      });

    void supabase
      .from("reaction_totals")
      .select("emoji, total")
      .eq("room", ROOM)
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) {
          setError(loadError.message);
          return;
        }
        const rows = (data ?? []).filter(isReactionTotal);
        setTotals((current) => withTotals(current, rows));
      });

    const channel = supabase.channel(`room:${ROOM}`);
    channelRef.current = channel;

    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "questions", filter: `room=eq.${ROOM}` },
      (payload) => {
        setQuestions((current) => applyQuestionChange(current, payload));
      },
    );

    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "reaction_totals", filter: `room=eq.${ROOM}` },
      (payload) => {
        const row = "new" in payload ? payload.new : null;
        if (!isReactionTotal(row)) return;
        setTotals((current) => withTotals(current, [row]));
      },
    );

    channel.on("broadcast", { event: "react" }, ({ payload }) => {
      if (!isReaction(payload)) return;
      onReactionRef.current?.(payload);
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<PresenceMeta>();
      const count = Object.values(state)
        .flat()
        .filter((presence) => presence.role === "phone").length;
      setPeople(count);
    });

    channel.subscribe((nextStatus) => {
      if (!active) return;
      if (nextStatus === "SUBSCRIBED") {
        setStatus("live");
        setError(null);
        if (trackPhone) {
          void channel.track({
            role: "phone",
            joined_at: new Date().toISOString(),
          } satisfies PresenceMeta);
        }
        return;
      }
      if (nextStatus === "CHANNEL_ERROR" || nextStatus === "TIMED_OUT") {
        setStatus("error");
        setError("Live connection dropped. Refresh to rejoin.");
        return;
      }
      setStatus("connecting");
    });

    return () => {
      active = false;
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [trackPhone]);

  useEffect(() => {
    if (!isSupabaseConfigured || !trackPhone) return;

    let active = true;

    void ensureAnonymousUser()
      .then(async (userId) => {
        if (!active || !userId) return;
        const { data, error: voteError } = await supabase
          .from("question_votes")
          .select("question_id")
          .eq("user_id", userId);
        if (!active) return;
        if (voteError) {
          setError(voteError.message);
          return;
        }
        const ids = (data ?? [])
          .map((row) => row.question_id)
          .filter((id): id is string => typeof id === "string");
        setVotedIds(new Set(ids));
      })
      .catch(() => {
        if (!active) return;
        setError("This phone isn't signed in, so votes won't count until you refresh.");
      });

    return () => {
      active = false;
    };
  }, [trackPhone]);

  const sendReaction = useCallback((emoji: string) => {
    if (!isEmoji(emoji)) return false;
    // PostgREST builders only send when something attaches to the promise.
    void supabase.rpc("react", { p_emoji: emoji }).then(({ error: reactError }) => {
      if (reactError) setError(reactError.message);
    });
    const channel = channelRef.current;
    if (!channel) return false;
    const x = 5 + Math.random() * 90;
    void channel.send({
      type: "broadcast",
      event: "react",
      payload: { emoji, x },
    });
    return true;
  }, []);

  const submitQuestion = useCallback(async (body: string) => {
    if (!isSupabaseConfigured) return "Supabase isn't configured yet.";
    const trimmed = body.trim();
    if (trimmed.length < 1 || trimmed.length > 200) {
      return "Questions need to be 1–200 characters.";
    }

    const { data, error: insertError } = await supabase
      .from("questions")
      .insert({ room: ROOM, body: trimmed, votes: 0 })
      .select(QUESTION_COLUMNS)
      .single();

    if (insertError) return insertError.message;
    if (isQuestion(data)) setQuestions((current) => upsertQuestion(current, data));
    return null;
  }, []);

  const upvoteQuestion = useCallback(async (id: string) => {
    if (!isSupabaseConfigured) return "Supabase isn't configured yet.";
    try {
      const userId = await ensureAnonymousUser();
      if (!userId) return "Sign in failed. Refresh and try the vote again.";
    } catch {
      return "Sign in failed. Refresh and try the vote again.";
    }

    const { error: voteError } = await supabase.rpc("upvote", { qid: id });
    if (voteError) return voteError.message;
    setVotedIds((current) => new Set(current).add(id));

    const { data, error: loadError } = await supabase
      .from("questions")
      .select(QUESTION_COLUMNS)
      .eq("id", id)
      .single();

    if (loadError) return loadError.message;
    if (isQuestion(data)) setQuestions((current) => upsertQuestion(current, data));
    return null;
  }, []);

  return {
    questions: sortQuestions(questions),
    totals,
    votedIds,
    people,
    status,
    error,
    sendReaction,
    submitQuestion,
    upvoteQuestion,
  };
}
