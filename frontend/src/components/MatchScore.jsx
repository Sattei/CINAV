import { useEffect, useState } from 'react';

const BREAKDOWN = [
  { key: 'lighting_direction', label: 'Lighting Direction', weight: '35% weight' },
  { key: 'color_temperature', label: 'Color Temperature', weight: '25% weight' },
  { key: 'intensity', label: 'Intensity', weight: '20% weight' },
  { key: 'camera_position', label: 'Camera Position', weight: '10% weight' },
  { key: 'shadow_quality', label: 'Shadow Quality', weight: '10% weight' },
];

function clampScore(value) {
  return Math.max(0, Math.min(100, Number(value ?? 0)));
}

function scoreColor(value) {
  if (value >= 80) {
    return 'bg-green-500';
  }
  if (value >= 60) {
    return 'bg-yellow-500';
  }
  return 'bg-red-500';
}

function MatchScore({ scores }) {
  const [animateIn, setAnimateIn] = useState(false);

  useEffect(() => {
    setAnimateIn(false);
    const frame = requestAnimationFrame(() => setAnimateIn(true));
    return () => cancelAnimationFrame(frame);
  }, [scores]);

  const overall = clampScore(scores?.overall);
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (overall / 100) * circumference;

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-zinc-50">Match Score</h2>
        <p className="text-sm text-zinc-400">How closely your lighting and framing matches the reference.</p>
      </div>

      <div className="mx-auto mb-6 flex w-full max-w-xs flex-col items-center justify-center">
        <div className="relative h-40 w-40">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
            <circle cx="80" cy="80" r={radius} className="fill-none stroke-zinc-800" strokeWidth="12" />
            <circle
              cx="80"
              cy="80"
              r={radius}
              className="fill-none stroke-zinc-100 transition-all duration-1000 ease-out"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={animateIn ? dashOffset : circumference}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs uppercase tracking-[0.35em] text-zinc-500">Overall Match</span>
            <span className="mt-2 text-4xl font-semibold text-white">{Math.round(overall)}%</span>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {BREAKDOWN.map(({ key, label, weight }) => {
          const value = clampScore(scores?.[key]);

          return (
            <div key={key} className="space-y-2">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-zinc-100">{label}</p>
                  <p className="text-xs text-zinc-500">({weight})</p>
                </div>
                <span className="text-sm font-medium text-zinc-300">{Math.round(value)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-[width] duration-1000 ease-out ${scoreColor(value)}`}
                  style={{ width: animateIn ? `${value}%` : '0%' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default MatchScore;
