const PRIORITY_STYLES = {
  1: {
    dot: 'bg-red-500',
    card: 'bg-zinc-800',
  },
  2: {
    dot: 'bg-yellow-500',
    card: 'bg-zinc-900',
  },
  3: {
    dot: 'bg-green-500',
    card: 'bg-zinc-900',
  },
};

function RecommendationList({ recommendations = [] }) {
  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-zinc-50">Navigation Instructions</h2>
        <p className="text-sm text-zinc-400">Follow these cues to bring the scene closer to the reference.</p>
      </div>

      {recommendations.length === 0 ? (
        <div className="rounded-2xl border border-green-500/20 bg-green-500/10 px-4 py-5 text-sm font-medium text-green-400">
          Perfect match! No adjustments needed.
        </div>
      ) : (
        <div className="space-y-3">
          {recommendations.map((recommendation, index) => {
            const styles = PRIORITY_STYLES[recommendation.priority] ?? PRIORITY_STYLES[3];

            return (
              <div
                key={`${recommendation.parameter}-${index}`}
                className={`flex items-center gap-4 rounded-2xl border border-zinc-800 px-4 py-4 ${styles.card}`}
              >
                <span className={`h-3 w-3 flex-shrink-0 rounded-full ${styles.dot}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white">{recommendation.action}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.24em] text-zinc-400">
                    {recommendation.parameter.replaceAll('_', ' ')}
                  </p>
                </div>
                <span className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs font-medium text-zinc-200">
                  {recommendation.delta}
                  {recommendation.unit}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default RecommendationList;
