"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Floater } from "@/components/Floater";
import { Questions } from "@/components/Questions";
import { EMOJIS, isSupabaseConfigured, type Emoji } from "@/lib/supabase";
import { useRoom } from "@/lib/useRoom";

type Burst = {
  id: string;
  emoji: Emoji;
  x: number;
  size: number;
};

const MAX_BURSTS = 40;
const MAX_TAPS_PER_SECOND = 5;

function allowTap(tapTimes: number[]): boolean {
  const now = Date.now();
  const recent = tapTimes.filter((tappedAt) => now - tappedAt < 1000);
  if (recent.length >= MAX_TAPS_PER_SECOND) {
    tapTimes.splice(0, tapTimes.length, ...recent);
    return false;
  }
  tapTimes.splice(0, tapTimes.length, ...recent, now);
  return true;
}

function createBurst(emoji: Emoji): Burst {
  return {
    id: crypto.randomUUID(),
    emoji,
    x: 18 + Math.random() * 64,
    size: 36 + Math.random() * 28,
  };
}

export default function PhonePage() {
  const tapTimes = useRef<number[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const { questions, votedIds, status, error, sendReaction, submitQuestion, upvoteQuestion } =
    useRoom({
      trackPhone: true,
    });

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-8 px-4 py-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.22em] text-[#3ECF8E] uppercase">Live room</p>
          <h1 className="text-4xl font-black tracking-tight">Crowd Pulse</h1>
        </div>
        <ConnectionLabel status={status} />
      </header>

      {!isSupabaseConfigured ? <SetupNotice /> : null}
      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <div className="grid grid-cols-2 gap-3">
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => {
              if (!allowTap(tapTimes.current)) return;
              navigator.vibrate?.(10);
              sendReaction(emoji);
              const burst = createBurst(emoji);
              setBursts((current) => {
                const next = [...current, burst];
                return next.length > MAX_BURSTS ? next.slice(next.length - MAX_BURSTS) : next;
              });
            }}
            className="flex min-h-28 items-center justify-center rounded-3xl border border-white/10 bg-white/5 text-6xl transition active:scale-95 active:border-[#3ECF8E] active:bg-[#3ECF8E]/15"
            aria-label={`React with ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>

      <Questions
        mode="phone"
        questions={questions}
        votedIds={votedIds}
        onSubmit={submitQuestion}
        onUpvote={upvoteQuestion}
      />

      <Link href="/screen" className="pb-4 text-center text-sm font-semibold text-white/40">
        Open the big screen
      </Link>

      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {bursts.map((burst) => (
          <Floater
            key={burst.id}
            emoji={burst.emoji}
            x={burst.x}
            size={burst.size}
            variant="burst"
            onDone={() => setBursts((current) => current.filter((item) => item.id !== burst.id))}
          />
        ))}
      </div>
    </main>
  );
}

function ConnectionLabel({ status }: { status: "unconfigured" | "connecting" | "live" | "error" }) {
  const label = connectionLabel(status);
  const color = status === "live" ? "bg-[#3ECF8E]" : status === "error" ? "bg-red-400" : "bg-white/30";

  return (
    <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-white/60 uppercase">
      <span className={`size-2 rounded-full ${color}`} />
      {label}
    </p>
  );
}

function connectionLabel(status: "unconfigured" | "connecting" | "live" | "error"): string {
  switch (status) {
    case "live":
      return "Live";
    case "connecting":
      return "Connecting";
    case "error":
      return "Offline";
    case "unconfigured":
      return "Setup";
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function SetupNotice() {
  return (
    <p className="rounded-2xl border border-[#3ECF8E]/40 bg-[#3ECF8E]/10 px-4 py-3 text-sm leading-relaxed text-white/80">
      Add <code className="text-[#3ECF8E]">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
      <code className="text-[#3ECF8E]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
      <code className="text-[#3ECF8E]">.env.local</code>, then restart the dev server.
    </p>
  );
}
