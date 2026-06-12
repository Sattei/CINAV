import { useCallback, useEffect, useMemo, useState } from 'react';

import HeatmapOverlay from '../components/HeatmapOverlay';
import LightingRig3D from '../components/LightingRig3D';
import MatchScore from '../components/MatchScore';
import RecommendationList from '../components/RecommendationList';
import RelightPreview from '../components/RelightPreview';
import SceneProfiles from '../components/SceneProfiles';
import TextToShot from '../components/TextToShot';
import UploadPanel from '../components/UploadPanel';
import { useWebSocket } from '../hooks/useWebSocket';

const INITIAL_MATCH_SCORE = {
  overall: 0,
  lighting_direction: 0,
  color_temperature: 0,
  intensity: 0,
  camera_position: 0,
  shadow_quality: 0,
};

const INITIAL_RESULT = {
  profiles: { reference: {}, current: {} },
  heatmap_base64: null,
};

function Spinner() {
  return (
    <span className="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-zinc-700 border-t-zinc-100" />
  );
}

function Toast({ message, onClose }) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 4000);
    return () => window.clearTimeout(timeout);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div className="fixed right-6 top-6 z-50 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200 shadow-xl shadow-black/30">
      {message}
    </div>
  );
}

function Analyzer() {
  // Analysis job state
  const [jobId, setJobId] = useState(null);
  const [analysisJobId, setAnalysisJobId] = useState(null);
  const [result, setResult] = useState(INITIAL_RESULT);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentImageFile, setCurrentImageFile] = useState(null);

  // Sidebar scores — lifted so text-to-shot can update them independently
  const [matchScore, setMatchScore] = useState(INITIAL_MATCH_SCORE);
  const [recommendations, setRecommendations] = useState([]);
  const [activeRefIsTextToShot, setActiveRefIsTextToShot] = useState(false);

  // UI state
  const [activeTab, setActiveTab] = useState('analysis');
  const [errorMessage, setErrorMessage] = useState('');
  const [sandboxParams, setSandboxParams] = useState(null);

  // Relight state
  const [relightJobId, setRelightJobId] = useState(null);
  const [relightResult, setRelightResult] = useState(null);
  const [isRelighting, setIsRelighting] = useState(false);

  const currentImageUrl = useMemo(
    () => (currentImageFile ? URL.createObjectURL(currentImageFile) : null),
    [currentImageFile]
  );

  useEffect(
    () => () => {
      if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
    },
    [currentImageUrl]
  );

  // Sync sandbox defaults from analysis result
  useEffect(() => {
    const cur = result.profiles?.current;
    if (cur && Object.keys(cur).length > 0) {
      setSandboxParams({
        light_azimuth: cur.light_azimuth,
        light_elevation: cur.light_elevation,
        color_temp_k: cur.color_temp_k,
        intensity: cur.intensity,
      });
    }
  }, [result]);

  // ── Fetch helpers ──────────────────────────────────────────────────────────

  const fetchJobResult = useCallback(async (id) => {
    const res = await fetch(`${import.meta.env.VITE_API_URL}/jobs/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch job result.');
    return data;
  }, []);

  const fetchRelightResult = useCallback(async (id) => {
    const res = await fetch(`${import.meta.env.VITE_API_URL}/relight/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch relight result.');
    return data;
  }, []);

  // ── WebSocket handlers ─────────────────────────────────────────────────────

  const handleSocketMessage = useCallback(
    async (data) => {
      if (data.status === 'done' && data.job_id) {
        try {
          const payload = await fetchJobResult(data.job_id);
          setResult(payload);
          setMatchScore(payload.match_score ?? INITIAL_MATCH_SCORE);
          setRecommendations(payload.recommendations ?? []);
          setActiveRefIsTextToShot(false);
          setJobId(null);
        } catch (err) {
          setErrorMessage(err.message);
        }
        return;
      }
      if (data.status === 'error') {
        setErrorMessage(data.error || 'Analysis failed.');
        setJobId(null);
      }
    },
    [fetchJobResult]
  );

  const handleRelightSocketMessage = useCallback(
    async (data) => {
      if (data.status === 'done' && data.job_id) {
        try {
          const payload = await fetchRelightResult(data.job_id);
          setRelightResult(payload);
        } catch (err) {
          setErrorMessage(err.message);
        } finally {
          setIsRelighting(false);
          setRelightJobId(null);
        }
        return;
      }
      if (data.status === 'error') {
        setErrorMessage(data.error || 'Relight failed.');
        setIsRelighting(false);
        setRelightJobId(null);
      }
    },
    [fetchRelightResult]
  );

  const { status: socketStatus } = useWebSocket(jobId, handleSocketMessage);
  useWebSocket(relightJobId, handleRelightSocketMessage);

  // ── Derived state ──────────────────────────────────────────────────────────

  const isProcessing =
    isSubmitting || socketStatus === 'connecting' || socketStatus === 'running';

  const analysisComplete =
    !jobId &&
    result.profiles?.current &&
    Object.keys(result.profiles.current).length > 0;

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleSubmit = async (referenceFile, sceneFile) => {
    if (!referenceFile || !sceneFile) return;

    setErrorMessage('');
    setResult(INITIAL_RESULT);
    setMatchScore(INITIAL_MATCH_SCORE);
    setRecommendations([]);
    setActiveRefIsTextToShot(false);
    setCurrentImageFile(sceneFile);
    setRelightResult(null);
    setAnalysisJobId(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('reference', referenceFile);
      formData.append('current', sceneFile);

      const res = await fetch(`${import.meta.env.VITE_API_URL}/analyze`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit analysis job.');

      setJobId(data.job_id);
      setAnalysisJobId(data.job_id);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Called from TextToShot: run /match with t2sProfile as reference
  const handleUseAsReference = useCallback(
    async (t2sProfile) => {
      const cur = result.profiles?.current;
      if (!t2sProfile || !cur) return;

      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference: t2sProfile, current: cur }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Match scoring failed.');
        setMatchScore(data.match_score ?? INITIAL_MATCH_SCORE);
        setRecommendations(data.recommendations ?? []);
        setActiveRefIsTextToShot(true);
      } catch (err) {
        setErrorMessage(err.message);
      }
    },
    [result.profiles]
  );

  // Called from TextToShot: load profile into sandbox and switch tab
  const handleOpenInSandbox = useCallback((profile) => {
    setSandboxParams({
      light_azimuth: profile.light_azimuth,
      light_elevation: profile.light_elevation,
      color_temp_k: profile.color_temp_k,
      intensity: profile.intensity,
    });
    setActiveTab('sandbox');
  }, []);

  const handleApplyRelight = async () => {
    if (!analysisComplete || !sandboxParams) return;

    setErrorMessage('');
    setRelightResult(null);
    setIsRelighting(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/relight`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_job_id: analysisJobId,
          light_azimuth: sandboxParams.light_azimuth ?? 0,
          light_elevation: sandboxParams.light_elevation ?? 45,
          color_temp_k: sandboxParams.color_temp_k ?? 5500,
          intensity: sandboxParams.intensity ?? 0.7,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit relight job.');
      setRelightJobId(data.relight_job_id);
    } catch (err) {
      setErrorMessage(err.message);
      setIsRelighting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  const tabs = [
    { id: 'analysis', label: 'Analysis' },
    { id: 'sandbox', label: '3D Sandbox' },
    { id: 'text-to-shot', label: 'Text-to-Shot' },
  ];

  return (
    <>
      <Toast message={errorMessage} onClose={() => setErrorMessage('')} />

      <div className="mx-auto flex min-h-screen max-w-[1800px] flex-col gap-6 px-4 py-6 xl:flex-row xl:px-6">
        {/* ── Sidebar ── */}
        <aside className="flex w-full flex-col gap-5 xl:w-80 xl:flex-shrink-0">
          <UploadPanel onSubmit={handleSubmit} isLoading={isProcessing} />
          <MatchScore scores={matchScore} />
          <RecommendationList recommendations={recommendations} />
        </aside>

        {/* ── Main canvas ── */}
        <main className="flex min-h-[calc(100vh-3rem)] flex-1 flex-col rounded-[2rem] border border-zinc-800 bg-zinc-900/60 p-5">
          {/* Status bar */}
          <div className="mb-5 flex min-h-14 items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-zinc-500">
                {activeRefIsTextToShot ? 'CINAV Text-to-Shot Reference' : 'CINAV Phase 1'}
              </p>
              <p className="mt-1 text-sm text-zinc-300">
                {isProcessing
                  ? 'Analyzing your scene against the reference.'
                  : activeRefIsTextToShot
                    ? 'Scoring against generated text-to-shot profile.'
                    : 'Upload two images to begin.'}
              </p>
            </div>
            {isProcessing ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200">
                <Spinner />
                <span>Analyzing...</span>
              </div>
            ) : (
              <span className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-400">
                Ready
              </span>
            )}
          </div>

          {/* Tab bar */}
          <div className="mb-5 flex gap-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'rounded-full border px-4 py-2 text-sm font-medium transition',
                  activeTab === tab.id
                    ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          {activeTab === 'analysis' && (
            <div className="grid flex-1 gap-5 xl:grid-rows-[minmax(0,1fr)_minmax(0,0.9fr)]">
              <SceneProfiles
                reference={result.profiles?.reference ?? {}}
                current={result.profiles?.current ?? {}}
              />
              {!activeRefIsTextToShot && (
                <HeatmapOverlay
                  currentImageUrl={currentImageUrl}
                  heatmapBase64={result.heatmap_base64}
                />
              )}
            </div>
          )}

          {activeTab === 'sandbox' && (
            <div className="flex flex-1 flex-col">
              <LightingRig3D
                initialParams={sandboxParams ?? result.profiles?.current ?? {}}
                onParamsChange={setSandboxParams}
              />

              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleApplyRelight}
                  disabled={!analysisComplete || isRelighting}
                  className={[
                    'inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition',
                    analysisComplete && !isRelighting
                      ? 'border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-500'
                      : 'cursor-not-allowed border-zinc-700 bg-zinc-800 text-zinc-500',
                  ].join(' ')}
                >
                  {isRelighting && <Spinner />}
                  {isRelighting ? 'IC-Light processing...' : 'Apply & Relight'}
                </button>

                {!analysisComplete && (
                  <span className="text-xs text-zinc-500">
                    Complete an analysis first to enable relighting.
                  </span>
                )}
              </div>

              {relightResult?.relit_base64 && (
                <RelightPreview
                  originalImageUrl={currentImageUrl}
                  relitBase64={relightResult.relit_base64}
                  promptUsed={relightResult.prompt_used}
                />
              )}
            </div>
          )}

          {activeTab === 'text-to-shot' && (
            <TextToShot
              currentProfile={result.profiles?.current}
              onUseAsReference={handleUseAsReference}
              onOpenInSandbox={handleOpenInSandbox}
            />
          )}
        </main>
      </div>
    </>
  );
}

export default Analyzer;
