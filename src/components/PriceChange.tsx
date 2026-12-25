type PriceChangeProps = {
  changePct24h: number;
};

export default function PriceChange({ changePct24h }: PriceChangeProps) {
  const isUp = changePct24h >= 0;
  return (
    <span
      className={
        isUp
          ? "tabular-nums rounded px-1.5 py-0.5 text-xs font-medium bg-green-500/15 text-green-600 dark:text-green-400"
          : "tabular-nums rounded px-1.5 py-0.5 text-xs font-medium bg-red-500/15 text-red-600 dark:text-red-400"
      }
      title="24h change"
    >
      {isUp ? "▲ +" : "▼ "}
      {changePct24h.toFixed(2)}%
    </span>
  );
}
