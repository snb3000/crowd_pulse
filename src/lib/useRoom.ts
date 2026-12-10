"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyQuestionChange,
  isQuestion,
  mergeQuestions,
  sortQuestions,
  upsertQuestion,
  type Question,
} from "@/lib/questions";
import { isEmoji, isSupabaseConfigured, ROOM, supabase } from "@/lib/supabase";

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

    const channel = supabase.channel(`room:${ROOM}`);
    channelRef.current = channel;

    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "questions", filter: `room=eq.${ROOM}` },
      (payload) => {
        setQuestions((current) => applyQuestionChange(current, payload));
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

  const sendReaction = useCallback((emoji: string) => {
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
    const { error: voteError } = await supabase.rpc("upvote", { qid: id });
    if (voteError) return voteError.message;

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
    people,
    status,
    error,
    sendReaction,
    submitQuestion,
    upvoteQuestion,
  };
}
