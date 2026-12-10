"use client";

import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Floater } from "@/components/Floater";
import { Questions } from "@/components/Questions";
import { RoomPulse } from "@/components/RoomPulse";
import { hypeLevel, pushHypeSample } from "@/lib/hype";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useRoom, type ConnectionStatus, type Reaction } from "@/lib/useRoom";

type FloaterItem = {
  id: string;
  emoji: string;
  x: number;
  size: number;
};

const MAX_FLOATERS = 150;

function subscribeToOrigin(): () => void {
  return () => {};
}

function readOrigin(): string {
  return window.location.origin;
}

function readServerOrigin(): string {
  return "";
}

function screenStatusLabel(status: ConnectionStatus): string {
  switch (status) {
    case "live":
      return "Live";
    case "error":
      return "Reconnecting";
    case "connecting":
      return "Connecting";
    case "unconfigured":
      return "Setup needed";
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function createFloater(reaction: Reaction): FloaterItem {
  return {
    id: crypto.randomUUID(),
    emoji: reaction.emoji,
    x: reaction.x,
    size: 48 + Math.random() * 48,
  };
}

export default function ScreenPage() {
  const origin = useSyncExternalStore(subscribeToOrigin, readOrigin, readServerOrigin);
  const [floaters, setFloaters] = useState<FloaterItem[]>([]);
  const [hype, setHype] = useState(0);
  const hypeSamples = useRef<number[]>([]);

  const spawnFloater = useCallback((reaction: Reaction) => {
    setHype(pushHypeSample(hypeSamples.current));
    const floater = createFloater(reaction);
    setFloaters((current) => {
      const next = [...current, floater];
      return next.length > MAX_FLOATERS ? next.slice(next.length - MAX_FLOATERS) : next;
    });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHype(hypeLevel(hypeSamples.current));
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const { questions, totals, people, status, error } = useRoom({
    trackPhone: false,
    onReaction: spawnFloater,
  });

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#0a0a0a] text-white">
      <header className="relative z-30 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 bg-gradient-to-b from-[#0a0a0a] via-[#0a0a0a]/90 to-transparent px-6 pt-6 sm:px-8 sm:pt-8">
        <div>
          <h1 className="max-w-4xl text-4xl font-black tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Crowd Pulse — scan to react
          </h1>
          <p className="mt-3 text-sm font-semibold tracking-[0.18em] text-white/50 uppercase">
            {screenStatusLabel(status)}
          </p>
        </div>
        <p className="text-3xl font-black text-[#3ECF8E] tabular-nums sm:text-4xl lg:text-5xl">
          👥 {people} in the room
        </p>
      </header>

      {!isSupabaseConfigured ? (
        <p className="relative z-30 mx-6 mt-4 rounded-2xl border border-[#3ECF8E]/40 bg-[#3ECF8E]/10 px-4 py-3 text-base sm:mx-8">
          Supabase env vars are missing. Reactions and questions stay offline until{" "}
          <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are set.
        </p>
      ) : null}
      {error ? <p className="relative z-30 mx-6 mt-4 text-red-300 sm:mx-8">{error}</p> : null}

      <div className="relative z-30 mt-6">
        <RoomPulse totals={totals} hype={hype} />
      </div>

      <div className="relative z-30 grid flex-1 gap-6 px-6 py-6 sm:px-8 lg:grid-cols-[auto_minmax(280px,420px)] lg:items-stretch">
        <aside className="lg:col-start-2 lg:row-start-1">
          <Questions mode="screen" questions={questions} />
        </aside>
        <div className="flex items-end lg:col-start-1 lg:row-start-1">
          <div className="rounded-3xl bg-[#0a0a0a] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.12)]">
            {origin ? (
              <QRCodeSVG
                value={origin}
                size={260}
                bgColor="#0a0a0a"
                fgColor="#ffffff"
                level="M"
                aria-label="QR code linking to Crowd Pulse"
              />
            ) : (
              <div className="size-[260px]" />
            )}
            <p className="mt-3 max-w-[260px] text-center text-sm break-all text-white/70">
              {origin || "Loading link…"}
            </p>
          </div>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {floaters.map((floater) => (
          <Floater
            key={floater.id}
            emoji={floater.emoji}
            x={floater.x}
            size={floater.size}
            variant="screen"
            onDone={() =>
              setFloaters((current) => current.filter((item) => item.id !== floater.id))
            }
          />
        ))}
      </div>
    </main>
  );
}
