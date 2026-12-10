import { EMOJIS, type Emoji } from "@/lib/supabase";

type RoomPulseProps = {
  totals: Record<Emoji, number>;
  hype: number;
};

export function RoomPulse({ totals, hype }: RoomPulseProps) {
  const percent = Math.round(hype * 100);

  return (
    <section className="relative z-30 px-6 sm:px-8" aria-label="Room energy">
      <div className="mb-2 flex items-center justify-between text-xs font-bold tracking-[0.18em] text-white/50 uppercase">
        <span>Hype</span>
        <span className="tabular-nums">{percent}</span>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-white/10"
        role="meter"
        aria-label="Hype from reactions in the last 10 seconds"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className="h-full rounded-full bg-[#3ECF8E] transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ul className="mt-4 flex flex-wrap gap-2">
        {EMOJIS.map((emoji) => (
          <li
            key={emoji}
            className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-lg font-bold"
            aria-label={`${emoji} ${totals[emoji]}`}
          >
            <span aria-hidden="true">{emoji}</span>
            <span className="tabular-nums text-[#3ECF8E]">{totals[emoji]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
