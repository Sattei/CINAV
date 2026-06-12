import { useMemo, useState } from 'react';

function HeatmapOverlay({ currentImageUrl, heatmapBase64 }) {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [opacity, setOpacity] = useState(70);

  const heatmapSrc = useMemo(
    () => (heatmapBase64 ? `data:image/png;base64,${heatmapBase64}` : null),
    [heatmapBase64]
  );

  return (
    <section className="flex h-full min-h-[22rem] flex-col rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-50">Heatmap Overlay</h2>
          <p className="text-sm text-zinc-400">See where your scene matches the reference and where it drifts.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowHeatmap((value) => !value)}
          className="rounded-full border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:border-zinc-500"
        >
          {showHeatmap ? 'Hide Heatmap' : 'Show Heatmap'}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-3 text-sm text-zinc-300">
          <span>Opacity</span>
          <input
            type="range"
            min="0"
            max="100"
            value={opacity}
            onChange={(event) => setOpacity(Number(event.target.value))}
            className="h-2 w-40 cursor-pointer appearance-none rounded-full bg-zinc-800 accent-zinc-100"
          />
          <span className="text-zinc-500">{opacity}%</span>
        </label>

        <div className="flex items-center gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-green-500" />
            <span>Matches reference</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-red-500" />
            <span>Needs adjustment</span>
          </div>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
        {currentImageUrl ? (
          <>
            <img
              src={currentImageUrl}
              alt="Current scene"
              className="absolute inset-0 h-full w-full object-contain"
            />
            {heatmapSrc && showHeatmap ? (
              <img
                src={heatmapSrc}
                alt="Heatmap overlay"
                className="absolute inset-0 h-full w-full object-contain"
                style={{ opacity: opacity / 100 }}
              />
            ) : null}
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-zinc-500">
            Upload and analyze a scene to preview the overlay.
          </div>
        )}
      </div>
    </section>
  );
}

export default HeatmapOverlay;
