type FloaterProps = {
  emoji: string;
  x: number;
  size: number;
  variant: "screen" | "burst";
  onDone: () => void;
};

export function Floater({ emoji, x, size, variant, onDone }: FloaterProps) {
  const placement = floaterPlacement(variant);

  return (
    <span
      className={placement}
      style={{ left: `${x}%`, fontSize: size }}
      onAnimationEnd={onDone}
    >
      {emoji}
    </span>
  );
}

function floaterPlacement(variant: FloaterProps["variant"]): string {
  switch (variant) {
    case "screen":
      return "float-up pointer-events-none absolute bottom-0 select-none leading-none";
    case "burst":
      return "burst-up pointer-events-none absolute top-[38%] select-none leading-none";
    default: {
      const unreachable: never = variant;
      return unreachable;
    }
  }
}
