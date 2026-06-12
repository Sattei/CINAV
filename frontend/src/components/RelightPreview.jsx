import { useState } from 'react';

function RelightPreview({ originalImageUrl, relitBase64, promptUsed }) {
  const [showRelit, setShowRelit] = useState(true);

  return (
    <div className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-zinc-200">Relight Preview</h3>
        <button
          type="button"
          onClick={() => setShowRelit((prev) => !prev)}
          className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500"
        >
          {showRelit ? 'Show Original' : 'Show Relit'}
        </button>
      </div>

      <div className="relative overflow-hidden rounded-xl bg-zinc-950" style={{ aspectRatio: '16 / 9' }}>
        {originalImageUrl && (
          <img
            src={originalImageUrl}
            alt="Original"
            className="absolute inset-0 h-full w-full object-contain"
            style={{
              opacity: showRelit ? 0 : 1,
              transition: 'opacity 300ms ease-in-out',
            }}
          />
        )}
        <img
          src={`data:image/jpeg;base64,${relitBase64}`}
          alt="Relit"
          className="absolute inset-0 h-full w-full object-contain"
          style={{
            opacity: showRelit ? 1 : 0,
            transition: 'opacity 300ms ease-in-out',
          }}
        />
      </div>

      {promptUsed && (
        <p className="mt-2 text-xs italic text-zinc-500">
          IC-Light prompt: {promptUsed}
        </p>
      )}
    </div>
  );
}

export default RelightPreview;
