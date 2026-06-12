function CompassRose({ azimuth = 0 }) {
  const angle = Number(azimuth) || 0;

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28">
      <circle cx="60" cy="60" r="40" className="fill-zinc-950 stroke-zinc-700" strokeWidth="2" />
      <circle cx="60" cy="60" r="4" className="fill-zinc-400" />
      <line x1="60" y1="14" x2="60" y2="28" className="stroke-zinc-600" strokeWidth="2" />
      <line x1="60" y1="92" x2="60" y2="106" className="stroke-zinc-600" strokeWidth="2" />
      <line x1="14" y1="60" x2="28" y2="60" className="stroke-zinc-600" strokeWidth="2" />
      <line x1="92" y1="60" x2="106" y2="60" className="stroke-zinc-600" strokeWidth="2" />
      <g transform={`rotate(${angle}, 60, 60)`}>
        <line x1="60" y1="60" x2="60" y2="24" className="stroke-zinc-100" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 18 L54 30 H66 Z" className="fill-zinc-100" />
      </g>
      <text x="60" y="12" textAnchor="middle" className="fill-zinc-500 text-[8px] tracking-[0.3em]">N</text>
    </svg>
  );
}

function ColorTempBadge({ kelvin = 4500 }) {
  const min = 2500;
  const max = 7500;
  const clamped = Math.max(min, Math.min(max, kelvin));
  const position = ((clamped - min) / (max - min)) * 100;

  return (
    <div className="space-y-2">
      <div className="relative h-4 rounded-full bg-gradient-to-r from-amber-500 via-zinc-200 to-sky-500">
        <span
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-zinc-950 shadow-lg"
          style={{ left: `${position}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-zinc-500">
        <span>Warm</span>
        <span>{Math.round(clamped)}K</span>
        <span>Cool</span>
      </div>
    </div>
  );
}

function ProfileColumn({ title, profile = {} }) {
  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-zinc-50">{title}</h3>
          <p className="text-sm text-zinc-400">Qualitative and lighting profile snapshot.</p>
        </div>
        <span className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs uppercase tracking-[0.24em] text-zinc-400">
          {profile.scene_type || 'unknown'}
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[auto,1fr]">
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
          <CompassRose azimuth={profile.light_azimuth} />
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Light Direction</p>
            <p className="mt-1 text-sm font-medium text-zinc-200">{Math.round(profile.light_azimuth ?? 0)}° azimuth</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
            <p className="mb-3 text-xs uppercase tracking-[0.24em] text-zinc-500">Color Temperature</p>
            <ColorTempBadge kelvin={profile.color_temp_k} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Mood</p>
              <p className="mt-2 text-sm font-medium capitalize text-zinc-100">{profile.mood || 'unknown'}</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Lighting Style</p>
              <p className="mt-2 text-sm font-medium capitalize text-zinc-100">{profile.lighting_style || 'unknown'}</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Shadow Quality</p>
              <p className="mt-2 text-sm font-medium capitalize text-zinc-100">{profile.shadow_quality || 'unknown'}</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Time Of Day</p>
              <p className="mt-2 text-sm font-medium capitalize text-zinc-100">
                {(profile.time_of_day || 'unknown').replaceAll('_', ' ')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SceneProfiles({ reference, current }) {
  return (
    <section className="grid gap-5 xl:grid-cols-2">
      <ProfileColumn title="Reference" profile={reference} />
      <ProfileColumn title="Your Scene" profile={current} />
    </section>
  );
}

export default SceneProfiles;
