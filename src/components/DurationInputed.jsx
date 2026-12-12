import { useState } from "react";

export const DEFAULT_DURATION = 15;
export const MIN_DURATION = 5;
export const MAX_DURATION = 60;

function clampDuration(val, min = MIN_DURATION, max = MAX_DURATION) {
  return Math.min(max, Math.max(min, Math.round(val)));
}

export default function DurationInputed({
  value = DEFAULT_DURATION,
  onChange,
  disabled = false,
  min = MIN_DURATION,
  max = MAX_DURATION,
  ariaLabel = "Round duration (seconds)",
}) {
  const [editingDraft, setEditingDraft] = useState(null);
  const draft = editingDraft !== null ? editingDraft : String(value);

  function commitDraft() {
    const parsed = Number.parseInt(draft, 10);
    const next = Number.isNaN(parsed)
      ? clampDuration(value || DEFAULT_DURATION, min, max)
      : clampDuration(parsed, min, max);
    setEditingDraft(null);
    if (next !== value) {
      onChange(next);
    }
  }

  function stepBy(delta) {
    if (disabled) return;
    const next = clampDuration(value + delta, min, max);
    setEditingDraft(null);
    if (next !== value) {
      onChange(next);
    }
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold ${
        disabled ? "opacity-60 cursor-not-allowed" : ""
      }`}
    >
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={draft}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => {
          const raw = e.target.value;
          setEditingDraft(raw);
          const parsed = Number.parseInt(raw, 10);
          if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
            onChange(parsed);
          }
        }}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commitDraft();
            e.currentTarget.blur();
          }
        }}
        className="w-8 bg-transparent text-center font-bold focus:outline-none disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <span className="text-xs text-slate-500 dark:text-slate-400 select-none">
        sec
      </span>
      <div className="flex flex-col justify-center ml-0.5">
        <button
          type="button"
          onClick={() => stepBy(1)}
          disabled={disabled || value >= max}
          aria-label="Increase duration"
          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 disabled:opacity-30 disabled:pointer-events-none transition"
        >
          <svg
            className="w-3 h-3"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 7.5L6 4l3.5 3.5" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => stepBy(-1)}
          disabled={disabled || value <= min}
          aria-label="Decrease duration"
          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 disabled:opacity-30 disabled:pointer-events-none transition"
        >
          <svg
            className="w-3 h-3"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 4.5L6 8l3.5-3.5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
