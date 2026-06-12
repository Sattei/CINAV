import { useCallback, useState } from 'react';

import { useWebSocket } from '../hooks/useWebSocket';

const EXAMPLES = [
  'Warm coffee shop window light',
  'Film noir detective interrogation',
  'Golden hour beach portrait',
  'Corporate interview neutral setup',
];

const MAX_CHARS = 500;

function stripHtml(str) {
  const div = document.createElement('div');
  div.innerHTML = str;
  return div.textContent ?? div.innerText ?? '';
}

function sanitize(str) {
  return stripHtml(str).slice(0, MAX_CHARS);
}

function Spinner() {
  return (
    <span className="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
  );
}

function ProfileGrid({ profile }) {
  const rows = [
    { label: 'Light Dir', value: `${Math.round(profile.light_azimuth ?? 0)}° az` },
    { label: 'Elevation', value: `${Math.round(profile.light_elevation ?? 0)}°` },
    { label: 'Color Temp', value: `${Math.round(profile.color_temp_k ?? 5500)}K` },
    { label: 'Intensity', value: `${Math.round((profile.intensity ?? 0.6) * 100)}%` },
    {
      label: 'Shadow',
      value:
        (profile.shadow_hardness ?? 0.5) > 0.65
          ? 'hard'
          : (profile.shadow_hardness ?? 0.5) > 0.35
            ? 'medium'
            : 'soft',
    },
    { label: 'Mood', value: profile.mood ?? 'neutral' },
    { label: 'Style', value: profile.lighting_style ?? 'unknown' },
    { label: 'Scene', value: profile.scene_type ?? 'unknown' },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {rows.map(({ label, value }) => (
        <div key={label} className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
          <p className="text-[10px] uppercase tracking-widest text-zinc-500">{label}</p>
          <p className="mt-1 truncate text-xs font-medium capitalize text-zinc-200">{value}</p>
        </div>
      ))}
    </div>
  );
}

function TextToShot({ currentProfile, onUseAsReference, onOpenInSandbox }) {
  const [description, setDescription] = useState('');
  const [jobId, setJobId] = useState(null);
  const [t2sProfile, setT2sProfile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchProfile = useCallback(async (id) => {
    const res = await fetch(`${import.meta.env.VITE_API_URL}/text-to-shot/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch profile.');
    return data;
  }, []);

  const handleSocketMessage = useCallback(
    async (data) => {
      if (data.status === 'done' && data.job_id) {
        try {
          const payload = await fetchProfile(data.job_id);
          setT2sProfile(payload.profile);
        } catch (err) {
          setError(err.message);
        } finally {
          setIsSubmitting(false);
          setJobId(null);
        }
        return;
      }

      if (data.status === 'error') {
        setError(data.error || 'Generation failed.');
        setIsSubmitting(false);
        setJobId(null);
      }
    },
    [fetchProfile]
  );

  useWebSocket(jobId, handleSocketMessage);

  const isLoading = isSubmitting || jobId !== null;
  const hasCurrentProfile =
    currentProfile && Object.keys(currentProfile).length > 0;

  const handleSubmit = async () => {
    const sanitized = sanitize(description);
    if (!sanitized) {
      setError('Please enter a description.');
      return;
    }

    setError('');
    setT2sProfile(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/text-to-shot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: sanitized }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit.');
      setJobId(data.job_id);
    } catch (err) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* Input section */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <p className="mb-3 text-sm font-medium text-zinc-200">Describe your desired shot</p>

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, MAX_CHARS))}
          placeholder="Describe your desired shot..."
          rows={3}
          className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-zinc-500 focus:outline-none"
        />
        <div className="mt-1 flex justify-end">
          <span className="text-xs text-zinc-600">
            {description.length}/{MAX_CHARS}
          </span>
        </div>

        {/* Example chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setDescription(ex)}
              className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
            >
              {ex}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={isLoading || !description.trim()}
          className={[
            'mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition',
            !isLoading && description.trim()
              ? 'border-zinc-100 bg-zinc-100 text-zinc-950 hover:bg-white'
              : 'cursor-not-allowed border-zinc-700 bg-zinc-800 text-zinc-500',
          ].join(' ')}
        >
          {isLoading && <Spinner />}
          {isLoading ? 'Generating...' : 'Generate Target Profile'}
        </button>

        {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      </div>

      {/* Generated profile */}
      {t2sProfile && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-medium text-zinc-200">Generated Profile</h3>
            <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs uppercase tracking-widest text-zinc-400">
              {t2sProfile.scene_type ?? 'studio'}
            </span>
          </div>

          <ProfileGrid profile={t2sProfile} />

          {t2sProfile.reasoning && (
            <p className="mt-3 text-xs italic text-zinc-500">{t2sProfile.reasoning}</p>
          )}

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => onUseAsReference(t2sProfile)}
              disabled={!hasCurrentProfile}
              title={!hasCurrentProfile ? 'Complete an analysis first' : undefined}
              className={[
                'flex-1 rounded-full border px-4 py-2 text-sm font-medium transition',
                hasCurrentProfile
                  ? 'border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-500'
                  : 'cursor-not-allowed border-zinc-700 bg-zinc-800 text-zinc-500',
              ].join(' ')}
            >
              Use This as Reference
            </button>

            <button
              type="button"
              onClick={() => onOpenInSandbox(t2sProfile)}
              className="flex-1 rounded-full border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-300 transition hover:border-zinc-500"
            >
              Open in 3D Sandbox
            </button>
          </div>

          {!hasCurrentProfile && (
            <p className="mt-2 text-center text-xs text-zinc-600">
              Upload and analyze an image to enable scene comparison.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default TextToShot;
