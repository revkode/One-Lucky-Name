import { useEffect, useRef, useState } from "react";
import DuckRace from "./components/DuckRace";
import MinkHop from "./components/MinkHop";
import FrogHop from "./components/FrogHop";
import NameWheel from "./components/NameWheel";
import { createCircularAvatar } from "./utils/createCircularAvatar";
import { createCanvasRecorder } from "./utils/createCanvasRecorder";

let nextId = 1;
function makeParticipant(name = "", avatar = null, previewUrl = null) {
  return { id: nextId++, name, avatar, previewUrl };
}

const MAX_PARTICIPANTS = 50;

const DEFAULT_PARTICIPANTS = [
  makeParticipant("Alice"),
  makeParticipant("Bob"),
  makeParticipant("Charlie"),
  makeParticipant("Diana"),
];

export default function App() {
  const [mode, setMode] = useState("duck"); // "duck" | "mink" | "wheel"
  const [participants, setParticipants] = useState(DEFAULT_PARTICIPANTS);
  const [bulkText, setBulkText] = useState("Alice\nBob\nCharlie\nDiana");
  const [winner, setWinner] = useState(null);
  const [removeWinnerAfterPick, setRemoveWinnerAfterPick] = useState(false);

  // Sound state (persisted)
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("soundEnabled");
    return saved !== null ? saved === "true" : true;
  });

  useEffect(() => {
    localStorage.setItem("soundEnabled", String(soundEnabled));
  }, [soundEnabled]);

  // Dark mode state
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("theme");
    if (saved) return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  // Canvas recording & imperative game start ref
  const stageRef = useRef(null);
  const gameControlRef = useRef(null);
  const recorderRef = useRef(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingFormat, setRecordingFormat] = useState("video");

  const validCount = participants.filter((p) => p.name.trim()).length;

  function syncFromBulkText(text) {
    const lines = text.split("\n").slice(0, MAX_PARTICIPANTS);
    setBulkText(lines.join("\n"));
    setParticipants((prev) =>
      lines.map((line, idx) => {
        const existing = prev[idx];
        return existing ? { ...existing, name: line } : makeParticipant(line);
      })
    );
  }

  function updateName(id, newName) {
    setParticipants((prev) => {
      const updated = prev.map((p) =>
        p.id === id ? { ...p, name: newName } : p
      );
      setBulkText(updated.map((p) => p.name).join("\n"));
      return updated;
    });
  }

  function addParticipant() {
    setParticipants((prev) => {
      if (prev.length >= MAX_PARTICIPANTS) return prev;
      const updated = [...prev, makeParticipant("")];
      setBulkText(updated.map((p) => p.name).join("\n"));
      return updated;
    });
  }

  function removeParticipant(id) {
    setParticipants((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      setBulkText(updated.map((p) => p.name).join("\n"));
      return updated;
    });
  }

  async function handleAvatarUpload(id, file) {
    if (!file) return;
    const avatarCanvas = await createCircularAvatar(file, 96, "#FFFFFF");
    const previewUrl = avatarCanvas.toDataURL("image/png");

    setParticipants((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, avatar: avatarCanvas, previewUrl } : p
      )
    );
  }

  async function handleApplyImageToAll(file) {
    if (!file) return;
    const avatarCanvas = await createCircularAvatar(file, 96, "#FFFFFF");
    const previewUrl = avatarCanvas.toDataURL("image/png");

    setParticipants((prev) =>
      prev.map((p) => ({ ...p, avatar: avatarCanvas, previewUrl }))
    );
  }

  function handleWinnerPicked(chosenParticipant) {
    setWinner(chosenParticipant);
    if (removeWinnerAfterPick && chosenParticipant?.id) {
      setTimeout(() => {
        removeParticipant(chosenParticipant.id);
      }, 1200);
    }
  }

  function handleStartRecording() {
    const canvas = stageRef.current?.querySelector("canvas");
    if (!canvas || isRecording || validCount === 0) return;

    try {
      recorderRef.current = createCanvasRecorder(canvas, recordingFormat, {
        fileBaseName: `one-lucky-name-${mode}`,
      });
      setIsRecording(true);
      // Immediately start the active game mode
      gameControlRef.current?.start();
    } catch (err) {
      alert(err.message || "Recording failed.");
    }
  }

  async function handleStopRecording() {
    if (!recorderRef.current) return;
    await recorderRef.current.stop();
    recorderRef.current = null;
    setIsRecording(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 md:p-8 transition-colors">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3.5">
            <img
              src="./favicon.svg"
              alt=""
              className="w-16 h-16"
            />
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight">
                One Lucky Name
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Turn any roster into a customizable game of luck.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Game Selector */}
            <div className="relative inline-block">
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  setWinner(null);
                }}
                aria-label="Game mode"
                className="appearance-none pl-3.5 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold transition"
              >
                <option value="duck">Duck Race</option>
                <option value="mink">Mink Hop</option>
                <option value="frog">Frog Hop</option>
                <option value="wheel">Spin Wheel</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500 dark:text-slate-400">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Sound On / Mute */}
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? "Mute sound" : "Unmute sound"}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold transition"
            >
              {soundEnabled ? "Sound On" : "Muted"}
            </button>

            {/* Light / Dark Mode */}
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle dark mode"
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold transition"
            >
              {darkMode ? "Light Mode" : "Dark Mode"}
            </button>
          </div>
        </header>

        <div className="lg:hidden">
          <a
            href="#participants-panel"
            className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 transition"
          >
            <span>Participants ({validCount}/{MAX_PARTICIPANTS})</span>
            <span className="text-sky-600 dark:text-sky-400 font-bold">
              Edit Names ↓
            </span>
          </a>
        </div>

        {/* Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Stage: Active Game */}
          <div
            ref={stageRef}
            className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between"
          >
            {mode === "duck" && (
              <DuckRace
                ref={gameControlRef}
                participants={participants}
                onWinner={handleWinnerPicked}
                darkMode={darkMode}
                soundEnabled={soundEnabled}
              />
            )}
            {mode === "mink" && (
              <MinkHop
                ref={gameControlRef}
                participants={participants}
                onWinner={handleWinnerPicked}
                darkMode={darkMode}
                soundEnabled={soundEnabled}
              />
            )}
            {mode === "frog" && (
              <FrogHop
                ref={gameControlRef}
                participants={participants}
                onWinner={handleWinnerPicked}
                darkMode={darkMode}
                soundEnabled={soundEnabled}
              />
            )}
            {mode === "wheel" && (
              <NameWheel
                ref={gameControlRef}
                participants={participants}
                onWinner={handleWinnerPicked}
                darkMode={darkMode}
                soundEnabled={soundEnabled}
              />
            )}

            {/* Recording Bar */}
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center items-stretch gap-2">
                <div className="relative inline-block">
                  <select
                    value={recordingFormat}
                    onChange={(e) => setRecordingFormat(e.target.value)}
                    disabled={isRecording}
                    className="w-full appearance-none pl-3 pr-10 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 font-semibold"
                  >
                    <option value="video">Record Video (MP4/WebM)</option>
                    <option value="gif">Record Animated GIF</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-slate-500 dark:text-slate-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                {!isRecording ? (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    disabled={validCount === 0}
                    className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold"
                  >
                    Start Recording
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-bold animate-pulse"
                  >
                    Stop &amp; Download
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={removeWinnerAfterPick}
                  onChange={(e) => setRemoveWinnerAfterPick(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                Remove winner after round
              </label>

              <small className="text-slate-500 dark:text-slate-400">
                The round auto-starts when the recording is started. Click <strong>Stop &amp; Download</strong> when finished.
              </small>
            </div>
          </div>

          {/* Right Sidebar: Names & Custom Duck Images */}
          <div
            id="participants-panel"
            className="scroll-mt-6 lg:col-span-4 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg">
                Participants ({validCount}/{MAX_PARTICIPANTS})
              </h2>

              <label className="text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 px-3 py-1.5 rounded-lg">
                Set Image for All
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleApplyImageToAll(e.target.files?.[0])}
                />
              </label>
            </div>

            {/* Individual rows with image uploaders */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {participants.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70"
                >
                  <label
                    title="Upload custom image for this racer"
                    className="w-9 h-9 rounded-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 flex items-center justify-center overflow-hidden shrink-0 hover:border-sky-500"
                  >
                    {p.previewUrl ? (
                      <img
                        src={p.previewUrl}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-slate-400 font-bold">
                        +Img
                      </span>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleAvatarUpload(p.id, e.target.files?.[0])
                      }
                    />
                  </label>

                  <input
                    type="text"
                    value={p.name}
                    placeholder="Enter name..."
                    onChange={(e) => updateName(p.id, e.target.value)}
                    className="w-full bg-transparent text-sm font-medium focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />

                  <button
                    type="button"
                    onClick={() => removeParticipant(p.id)}
                    className="text-slate-400 hover:text-rose-600 px-1.5 font-bold"
                    title="Remove"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addParticipant}
              disabled={participants.length >= MAX_PARTICIPANTS}
              className="w-full py-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-bold"
            >
              {participants.length >= MAX_PARTICIPANTS
                ? `Maximum ${MAX_PARTICIPANTS} Participants Reached`
                : "+ Add Participant"}
            </button>

            {/* Quick Bulk Paste */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Or Paste List (One per line)
              </label>
              <textarea
                rows={4}
                value={bulkText}
                onChange={(e) => syncFromBulkText(e.target.value)}
                placeholder="Paste names here..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-sm focus:outline-none focus:border-sky-500"
              />
              <small className="text-slate-500 dark:text-slate-400">
                Pressing &apos;+Img&apos; allows you to append a icon to the duck.
              </small>
            </div>
          </div>
        </div>

        {/* Winner Celebration Banner */}
        {winner && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-4 bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-xl border border-slate-700">
            {winner.previewUrl && (
              <img
                src={winner.previewUrl}
                alt={winner.name}
                className="w-12 h-12 rounded-full border-2 border-amber-400 object-cover"
              />
            )}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Selected Winner
              </div>
              <div className="text-xl font-extrabold">{winner.name}</div>
            </div>
            <button
              type="button"
              onClick={() => setWinner(null)}
              className="ml-2 text-slate-400 hover:text-white font-bold"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      <footer className="mt-8 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
        <a
          href="https://buymeacoffee.com/revkode"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          Buy Me A Coffee
        </a>
        <span className="mx-2">•</span>
        <a
          href="https://github.com/revkode/One-Lucky-Name/discussions/1"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          Feedback &amp; Bugs
        </a>
        <span className="mx-2">•</span>
        <span>Made with the help of Gemini ✨</span>
      </footer>
    </div>
  );
}