export default function GameControls({
  recordingControl = null,
  onStart,
  startLabel = "Start",
  startDisabled = false,
  hideStart = false,
  accentClass = "bg-emerald-600 hover:bg-emerald-700",
  statusBadge = null,
  badgeClass = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  children,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {!hideStart && (
          <button
            type="button"
            onClick={onStart}
            disabled={startDisabled}
            className={`px-3.5 py-2 rounded-xl ${accentClass} disabled:opacity-40 text-white font-bold shadow-sm transition`}
          >
            {startLabel}
          </button>
        )}

        {recordingControl}

        {children}
      </div>

      {statusBadge && (
        <span
          className={`text-sm font-semibold px-3.5 py-1.5 rounded-full border ${badgeClass}`}
        >
          {statusBadge}
        </span>
      )}
    </div>
  );
}