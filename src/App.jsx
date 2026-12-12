import { lazy, Suspense, useEffect, useRef, useState } from "react";
import GameIcon from "./components/GameIcon";

const BambooMaster = lazy(() => import("./components/BambooMaster"));
const CatCatch = lazy(() => import("./components/CatCatch"));
const DuckRace = lazy(() => import("./components/DuckRace"));
const FrogHop = lazy(() => import("./components/FrogHop"));
const MinkClimb = lazy(() => import("./components/MinkClimb"));
const PenguinSkate = lazy(() => import("./components/PenguinSkate"));
const PieSpin = lazy(() => import("./components/PieSpin"));
const PizzaToss = lazy(() => import("./components/PizzaToss"));
const PoutineMaster = lazy(() => import("./components/PoutineMaster"));
import DurationInputed, { DEFAULT_DURATION } from "./components/DurationInputed";
import { createCircularAvatar } from "./utils/createCircularAvatar";
import {
  createCanvasRecorder,
  downloadMediaFile,
  shareMediaFile,
} from "./utils/createCanvasRecorder";

let nextId = 1;
function makeParticipant(name = "", avatar = null, previewUrl = null) {
  return { id: nextId++, name, avatar, previewUrl };
}

const MAX_PARTICIPANTS = 50;
const MAX_NAME_LENGTH = 40;

function sanitizeParticipantName(raw) {
  return String(raw ?? "")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, MAX_NAME_LENGTH);
}

const STORAGE_KEYS = {
  participants: "rosterParticipants",
  durationSec: "roundDurationSec",
  removeWinner: "removeWinnerAfterPick",
};

function parseNamesList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((item) => sanitizeParticipantName(item).trim())
    .filter(Boolean)
    .slice(0, MAX_PARTICIPANTS);
}

const DEFAULT_PARTICIPANTS = [
  makeParticipant("Alice"),
  makeParticipant("Bob"),
  makeParticipant("Charlie"),
  makeParticipant("Diana"),
];

const GAME_COMPONENTS = {
  bamboo: BambooMaster,
  cat: CatCatch,
  duck: DuckRace,
  frog: FrogHop,
  mink: MinkClimb,
  penguin: PenguinSkate,
  pie: PieSpin,
  pizza: PizzaToss,
  poutine: PoutineMaster,
};

function getInitialMode() {
  if (typeof window === "undefined") return null;
  const gameParam = new URLSearchParams(window.location.search).get("game");
  return gameParam && GAME_COMPONENTS[gameParam] ? gameParam : null;
}

function getInitialParticipants() {
  if (typeof window !== "undefined") {
    const namesParam = new URLSearchParams(window.location.search).get("names");
    if (namesParam !== null) {
      const urlNames = parseNamesList(namesParam.split(","));
      if (urlNames.length > 0) {
        return urlNames.map((name) => makeParticipant(name));
      }
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.participants);
      if (saved) {
        const parsed = JSON.parse(saved);
        const storedNames = parseNamesList(parsed);
        if (storedNames.length > 0) {
          return storedNames.map((name) => makeParticipant(name));
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
  }
  return DEFAULT_PARTICIPANTS;
}

const GAME_OPTIONS = [
  {
    id: "bamboo",
    title: "Bamboo Master",
    winningTag: "First to break through their bamboo",
    badge: "Chomp",
    clipSrc: "./clips/bamboo-master.mp4",
    previewBg:
      "from-emerald-100 via-green-100 to-lime-100 dark:from-emerald-950/80 dark:via-slate-900 dark:to-green-950/80",
    accentBorder: "hover:border-emerald-500 dark:hover:border-emerald-400",
    pillClass:
      "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300",
    ctaClass: "bg-emerald-600 group-hover:bg-emerald-700",
    startButtonClass: "bg-emerald-600 hover:bg-emerald-700",
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
  {
    id: "cat",
    title: "Cat & Mouse",
    winningTag: "First cat to catch the mouse",
    badge: "Chase",
    clipSrc: "./clips/cat-mouse.mp4",
    previewBg:
      "from-orange-100 via-amber-100 to-rose-100 dark:from-orange-950/80 dark:via-slate-900 dark:to-rose-950/80",
    accentBorder: "hover:border-orange-400 dark:hover:border-orange-500",
    pillClass:
      "bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300",
    ctaClass: "bg-orange-600 group-hover:bg-orange-700",
    startButtonClass: "bg-orange-600 hover:bg-orange-700",
    iconClass: "text-orange-600 dark:text-orange-400",
  },
  {
    id: "duck",
    title: "Duck Race",
    winningTag: "Fastest duck across",
    badge: "Classic",
    clipSrc: "./clips/duck-race.mp4",
    previewBg:
      "from-yellow-100 via-amber-100 to-yellow-200 dark:from-yellow-950/80 dark:via-slate-900 dark:to-amber-950/80",
    accentBorder: "hover:border-yellow-400 dark:hover:border-yellow-500",
    pillClass:
      "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/80 dark:text-yellow-300",
    ctaClass: "bg-yellow-600 group-hover:bg-yellow-700",
    startButtonClass: "bg-yellow-600 hover:bg-yellow-700",
    iconClass: "text-yellow-600 dark:text-yellow-400",
  },
  {
    id: "frog",
    title: "Frog Hop",
    winningTag: "First to hop on the golden lily",
    badge: "Pond Fun",
    clipSrc: "./clips/frog-hop.mp4",
    previewBg:
      "from-emerald-100 via-teal-100 to-green-100 dark:from-emerald-950/80 dark:via-slate-900 dark:to-green-950/80",
    accentBorder: "hover:border-emerald-400 dark:hover:border-emerald-500",
    pillClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300",
    ctaClass: "bg-emerald-600 group-hover:bg-emerald-700",
    startButtonClass: "bg-emerald-600 hover:bg-emerald-700",
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
  {
    id: "mink",
    title: "Mink Climb",
    winningTag: "Top of the canopy",
    badge: "Canopy",
    clipSrc: "./clips/mink-climb.mp4",
    previewBg:
      "from-[#EFE3D5] via-[#E3CEB6] to-[#D4B494] dark:from-[#3B2618] dark:via-stone-900 dark:to-[#26180F]",
    accentBorder: "hover:border-[#8B5E3C] dark:hover:border-[#A67B5B]",
    pillClass:
      "bg-[#EAD8C5] text-[#5C3A21] dark:bg-[#3B2618]/90 dark:text-[#E6C9A8]",
    ctaClass: "bg-[#7C4D2B] group-hover:bg-[#633B1F]",
    startButtonClass: "bg-[#7C4D2B] hover:bg-[#633B1F]",
    iconClass: "text-[#7C4D2B] dark:text-[#E6C9A8]",
  },
  {
    id: "penguin",
    title: "Penguin Skate",
    winningTag: "Fastest skater on the ice",
    badge: "Ice Race",
    clipSrc: "./clips/penguin-skate.mp4",
    previewBg:
      "from-slate-200 via-slate-300 to-slate-200 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950",
    accentBorder: "hover:border-slate-500 dark:hover:border-slate-400",
    pillClass:
      "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
    ctaClass: "bg-slate-700 group-hover:bg-slate-800",
    startButtonClass: "bg-slate-700 hover:bg-slate-800",
    iconClass: "text-slate-700 dark:text-slate-300",
  },
  {
    id: "pie",
    title: "Pie Spin",
    winningTag: "Luckiest pie slice",
    badge: "Instant",
    clipSrc: "./clips/pie-spin.mp4",
    previewBg:
      "from-[#FAF0DC] via-[#F3DEBA] to-[#E8C891] dark:from-[#3D2C14] dark:via-stone-900 dark:to-[#2B1E0D]",
    accentBorder: "hover:border-[#C99145] dark:hover:border-[#D9A75E]",
    pillClass:
      "bg-[#F5E6CB] text-[#7A531E] dark:bg-[#3D2C14]/90 dark:text-[#ECC78E]",
    ctaClass: "bg-[#C99145] group-hover:bg-[#AE7A35]",
    startButtonClass: "bg-[#C99145] hover:bg-[#AE7A35]",
    iconClass: "text-[#C99145] dark:text-[#ECC78E]",
  },
  {
    id: "pizza",
    title: "Pizza Toss",
    winningTag: "Highest pizza toss",
    badge: "Showdown",
    clipSrc: "./clips/pizza-toss.mp4",
    previewBg:
      "from-[#FCE8EA] via-[#F7CFD3] to-[#EEB2B8] dark:from-[#42070C] dark:via-stone-900 dark:to-[#2B0407]",
    accentBorder: "hover:border-[#B40614] dark:hover:border-[#E03543]",
    pillClass:
      "bg-[#FADADD] text-[#8A040F] dark:bg-[#42070C]/90 dark:text-[#F5A3AA]",
    ctaClass: "bg-[#B40614] group-hover:bg-[#900410]",
    startButtonClass: "bg-[#B40614] hover:bg-[#900410]",
    iconClass: "text-[#B40614] dark:text-[#F5A3AA]",
  },
  {
    id: "poutine",
    title: "Poutine Master",
    winningTag: "Best poutine made",
    badge: "Kitchen",
    clipSrc: "./clips/poutine-master.mp4",
    previewBg:
      "from-amber-100 via-yellow-100 to-orange-100 dark:from-amber-950/80 dark:via-slate-900 dark:to-orange-950/80",
    accentBorder: "hover:border-amber-500 dark:hover:border-amber-400",
    pillClass:
      "bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300",
    ctaClass: "bg-amber-700 group-hover:bg-amber-800",
    startButtonClass: "bg-amber-700 hover:bg-amber-800",
    iconClass: "text-amber-700 dark:text-amber-400",
  },
];

function GameClipPreview({
  id,
  clipSrc,
  title,
  iconClass,
  previewBg,
  autoplayEnabled,
}) {
  const videoRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [tappedPreview, setTappedPreview] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(hover: none)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: none)");
    const update = () => setIsTouchDevice(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const isPlaying =
    Boolean(clipSrc) && (autoplayEnabled || hovered || tappedPreview);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !clipSrc) return;

    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
      el.currentTime = 0;
    }
  }, [isPlaying, clipSrc]);

  const showStaticCard = !isPlaying;

  return (
    <div
      onMouseEnter={() => {
        if (!isTouchDevice) setHovered(true);
      }}
      onMouseLeave={() => {
        if (!isTouchDevice) setHovered(false);
      }}
      onClick={(e) => {
        if (isTouchDevice && clipSrc && !autoplayEnabled) {
          e.stopPropagation();
          setTappedPreview((prev) => !prev);
        }
      }}
      className="relative h-44 w-full bg-slate-900 overflow-hidden"
    >
      {showStaticCard ? (
        <div
          className={`h-full w-full bg-gradient-to-br ${
            previewBg ||
            "from-slate-100 via-slate-200 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900"
          } flex flex-col items-center justify-center gap-2`}
        >
          <GameIcon
            id={id}
            className={`w-16 h-16 drop-shadow-sm group-hover:scale-110 group-hover:-translate-y-1 transition-transform ${
              iconClass || "text-slate-700 dark:text-slate-200"
            }`}
          />
          {clipSrc ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTappedPreview(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 dark:bg-slate-900/85 hover:bg-white dark:hover:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700 shadow-xs transition"
            >
              <svg
                className="w-3 h-3 fill-current"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
              <span>{isTouchDevice ? "Tap to preview" : "Hover to preview"}</span>
            </button>
          ) : (
            <span className="px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900/80 text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700">
              Interactive Stage
            </span>
          )}
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            src={clipSrc}
            aria-label={`${title} gameplay preview`}
            muted
            loop
            playsInline
            preload="metadata"
            autoPlay={isPlaying}
            className="w-full h-full object-cover"
          />
          {tappedPreview && !autoplayEnabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTappedPreview(false);
              }}
              aria-label={`Stop ${title} preview`}
              className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-xs font-bold backdrop-blur-xs hover:bg-slate-900 transition"
            >
              Stop
            </button>
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState(getInitialMode);
  const [participants, setParticipants] = useState(getInitialParticipants);
  const [bulkText, setBulkText] = useState(() =>
    participants.map((p) => p.name).join("\n")
  );
  const [removeWinnerAfterPick, setRemoveWinnerAfterPick] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(STORAGE_KEYS.removeWinner) === "true";
  });
  const [copiedLink, setCopiedLink] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(null);

  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("soundEnabled");
    return saved !== null ? saved === "true" : true;
  });

  useEffect(() => {
    localStorage.setItem("soundEnabled", String(soundEnabled));
  }, [soundEnabled]);

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("theme");
    if (saved) return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("theme", darkMode ? "dark" : "light");

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", darkMode ? "#020617" : "#f8fafc");
    }
  }, [darkMode]);

  const [autoplayClips, setAutoplayClips] = useState(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("autoplayClips");
    if (saved !== null) return saved === "true";
    return !window.matchMedia("(max-width: 767px)").matches;
  });

  useEffect(() => {
    localStorage.setItem("autoplayClips", String(autoplayClips));
  }, [autoplayClips]);

  useEffect(() => {
    if (!settingsOpen) return;

    function handleClickOutside(event) {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setSettingsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSettingsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [settingsOpen]);

  const stageRef = useRef(null);
  const gameControlRef = useRef(null);
  const recorderRef = useRef(null);
  const autoStopTimerRef = useRef(null);
  const removeWinnerTimerRef = useRef(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingRecording, setIsProcessingRecording] = useState(false);
  const [pendingMedia, setPendingMedia] = useState(null);
  const [recordingFormat, setRecordingFormat] = useState("video");
  const [durationSec, setDurationSec] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_DURATION;
    const saved = Number.parseInt(
      localStorage.getItem(STORAGE_KEYS.durationSec),
      10
    );
    return Number.isFinite(saved) && saved >= 5 && saved <= 60
      ? saved
      : DEFAULT_DURATION;
  });
  const [isGameBusy, setIsGameBusy] = useState(false);
  const [showScrollToGame, setShowScrollToGame] = useState(false);
  const MAX_GIF_DURATION = 19;
  const gifDisabled = durationSec > MAX_GIF_DURATION;

  useEffect(() => {
    const names = participants.map((p) => p.name.trim()).filter(Boolean);
    try {
      localStorage.setItem(STORAGE_KEYS.participants, JSON.stringify(names));
    } catch {
      // Ignore storage quota errors
    }
  }, [participants]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.durationSec, String(durationSec));
  }, [durationSec]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.removeWinner, String(removeWinnerAfterPick));
  }, [removeWinnerAfterPick]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (mode) {
      url.searchParams.set("game", mode);
    } else {
      url.searchParams.delete("game");
    }
    const names = participants.map((p) => p.name.trim()).filter(Boolean);
    if (names.length > 0) {
      url.searchParams.set("names", names.join(","));
    } else {
      url.searchParams.delete("names");
    }
    window.history.replaceState({}, "", url.toString());
  }, [mode, participants]);

  useEffect(() => {
    return () => {
      if (autoStopTimerRef.current) clearTimeout(autoStopTimerRef.current);
      if (removeWinnerTimerRef.current) clearTimeout(removeWinnerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (mode === null) return;

    function updateScrollButton() {
      const stageEl = stageRef.current;
      if (!stageEl) {
        setShowScrollToGame(false);
        return;
      }
      const rect = stageEl.getBoundingClientRect();
      setShowScrollToGame(rect.bottom < 80);
    }

    updateScrollButton();
    window.addEventListener("scroll", updateScrollButton, { passive: true });
    window.addEventListener("resize", updateScrollButton);
    return () => {
      window.removeEventListener("scroll", updateScrollButton);
      window.removeEventListener("resize", updateScrollButton);
    };
  }, [mode]);

  const activeRecordingFormat =
    gifDisabled && recordingFormat === "gif" ? "video" : recordingFormat;
  const isRosterLocked = isRecording || isGameBusy;

  const validCount = participants.filter((p) => p.name.trim()).length;
  const activeGame = GAME_OPTIONS.find((g) => g.id === mode);

  useEffect(() => {
    document.title = activeGame
      ? `${activeGame.title} — One Lucky Name`
      : "One Lucky Name - 9 Free Random Name Picker Mini-Games";
  }, [activeGame]);

  function selectGame(nextMode) {
    handleCancelRecording();
    setIsProcessingRecording(false);
    setPendingMedia(null);
    setMode(nextMode);
    setIsGameBusy(false);
    setSettingsOpen(false);
  }

  function syncFromBulkText(text) {
    const lines = text
      .split("\n")
      .slice(0, MAX_PARTICIPANTS)
      .map((line) => sanitizeParticipantName(line).trimStart());

    setBulkText(lines.join("\n"));
    setParticipants((prev) => {
      const remaining = [...prev];
      return lines.map((line) => {
        const key = line.trim();
        const matchIdx = key
          ? remaining.findIndex((p) => p.name.trim() === key)
          : -1;
        if (matchIdx !== -1) {
          const [matched] = remaining.splice(matchIdx, 1);
          return { ...matched, name: line };
        }
        return makeParticipant(line);
      });
    });
  }

  function updateName(id, newName) {
    const cleanName = sanitizeParticipantName(newName).trimStart();
    setParticipants((prev) => {
      const updated = prev.map((p) =>
        p.id === id ? { ...p, name: cleanName } : p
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

  function shuffleParticipants() {
    setParticipants((prev) => {
      const updated = [...prev];
      for (let i = updated.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [updated[i], updated[j]] = [updated[j], updated[i]];
      }
      setBulkText(updated.map((p) => p.name).join("\n"));
      return updated;
    });
  }

  function clearParticipants() {
    if (removeWinnerTimerRef.current) {
      clearTimeout(removeWinnerTimerRef.current);
      removeWinnerTimerRef.current = null;
    }
    setParticipants([]);
    setBulkText("");
  }

  async function handleCopyShareLink() {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (mode) {
      url.searchParams.set("game", mode);
    } else {
      url.searchParams.delete("game");
    }
    const names = participants.map((p) => p.name.trim()).filter(Boolean);
    if (names.length > 0) {
      url.searchParams.set("names", names.join(","));
    } else {
      url.searchParams.delete("names");
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt("Copy shareable link:", url.toString());
    }
  }

  async function handleAvatarUpload(id, file) {
    if (!file) return;
    try {
      const avatarCanvas = await createCircularAvatar(file, 96, "#FFFFFF");
      const previewUrl = avatarCanvas.toDataURL("image/png");

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, avatar: avatarCanvas, previewUrl } : p
        )
      );
    } catch {
      alert("Could not load that image file. Please try a different image.");
    }
  }

  async function handleApplyImageToAll(file) {
    if (!file) return;
    try {
      const avatarCanvas = await createCircularAvatar(file, 96, "#FFFFFF");
      const previewUrl = avatarCanvas.toDataURL("image/png");

      setParticipants((prev) =>
        prev.map((p) => ({ ...p, avatar: avatarCanvas, previewUrl }))
      );
    } catch {
      alert("Could not load that image file. Please try a different image.");
    }
  }

  function handleWinnerPicked(chosenParticipant) {
    if (removeWinnerAfterPick && chosenParticipant?.id) {
      if (removeWinnerTimerRef.current) {
        clearTimeout(removeWinnerTimerRef.current);
      }
      removeWinnerTimerRef.current = setTimeout(() => {
        removeWinnerTimerRef.current = null;
        removeParticipant(chosenParticipant.id);
      }, 1200);
    }
    if (chosenParticipant && recorderRef.current) {
      if (autoStopTimerRef.current) clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = setTimeout(() => {
        autoStopTimerRef.current = null;
        handleStopRecording();
      }, 2600);
    }
  }

  function handleStartRecording() {
    const canvas = stageRef.current?.querySelector("canvas");
    if (!canvas || isRecording || isProcessingRecording || validCount === 0) return;
    if (activeRecordingFormat === "gif" && durationSec > MAX_GIF_DURATION) return;

    setPendingMedia(null);
    try {
      recorderRef.current = createCanvasRecorder(canvas, activeRecordingFormat, {
        fileBaseName: `one-lucky-name-${mode}`,
      });
      setIsRecording(true);
      gameControlRef.current?.start();
    } catch (err) {
      alert(err.message || "Recording failed.");
    }
  }

  function handleCancelRecording() {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (removeWinnerTimerRef.current) {
      clearTimeout(removeWinnerTimerRef.current);
      removeWinnerTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (!recorder) return;
    recorderRef.current = null;
    setIsRecording(false);
    recorder.cancel?.();
  }

  async function handleStopRecording() {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (!recorder) return;
    recorderRef.current = null;
    setIsRecording(false);
    setIsProcessingRecording(true);
    try {
      const result = await recorder.stop();
      if (result?.blob) {
        setPendingMedia(result);
      }
    } catch (err) {
      alert(err?.message || "Failed to save recording.");
    } finally {
      setIsProcessingRecording(false);
    }
  }

  function handleSharePendingMedia() {
    if (!pendingMedia) return;
    const { file, blob, filename, title } = pendingMedia;
    shareMediaFile(file, title)
      .then(() => {
        setPendingMedia(null);
      })
      .catch((err) => {
        if (err && err.name === "AbortError") {
          return;
        }
        downloadMediaFile(blob, filename);
        setPendingMedia(null);
      });
  }

  function handleDownloadPendingMedia() {
    if (!pendingMedia) return;
    downloadMediaFile(pendingMedia.blob, pendingMedia.filename);
    setPendingMedia(null);
  }

  const recordingControl = isRecording ? (
    <button
      type="button"
      disabled
      className="px-3.5 py-2 rounded-xl bg-red-600 text-white font-bold shadow-sm animate-pulse opacity-90 cursor-not-allowed transition"
    >
      Recording…
    </button>
  ) : isProcessingRecording ? (
    <button
      type="button"
      disabled
      className="px-3.5 py-2 rounded-xl bg-amber-600 text-white font-bold shadow-sm animate-pulse opacity-90 cursor-not-allowed transition"
    >
      Saving…
    </button>
  ) : !isGameBusy ? (
    <button
      type="button"
      onClick={handleStartRecording}
      disabled={validCount === 0}
      className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-bold shadow-sm transition"
    >
      Play & Record
    </button>
  ) : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-2 sm:p-4 md:p-8 transition-colors">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => selectGame(null)}
              title="Back to game selector"
              className="relative inline-flex items-center text-left group"
            >
              <svg
                className="pointer-events-none absolute -inset-3 w-[calc(100%+24px)] h-[calc(100%+24px)] overflow-visible"
                viewBox="0 0 244 76"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {/* Top-left cluster */}
                <rect x="6" y="8" width="8.5" height="3.2" rx="1" transform="rotate(-38 6 8)" fill="#f43f5e" />
                <circle cx="19" cy="4" r="2.1" fill="#38bdf8" />
                <rect x="26" y="10" width="5.5" height="3" rx="1" transform="rotate(24 26 10)" fill="#facc15" />
                <circle cx="3" cy="24" r="1.7" fill="#a78bfa" />

                {/* Upper-right stray burst */}
                <rect x="148" y="6" width="7.5" height="2.8" rx="1" transform="rotate(14 148 6)" fill="#22c55e" />
                <circle cx="163" cy="10" r="2.7" fill="#ec4899" />
                <rect x="218" y="3" width="6" height="3.4" rx="1" transform="rotate(-52 218 3)" fill="#fb923c" />
                <circle cx="233" cy="15" r="2.4" fill="#38bdf8" />
                <rect x="229" y="26" width="8" height="2.6" rx="1" transform="rotate(68 229 26)" fill="#a78bfa" />

                {/* Bottom-right cluster */}
                <circle cx="236" cy="51" r="1.8" fill="#facc15" />
                <rect x="214" y="61" width="9" height="3" rx="1" transform="rotate(-24 214 61)" fill="#22c55e" />
                <circle cx="198" cy="68" r="2.5" fill="#f43f5e" />

                {/* Bottom-left / mid-left strays */}
                <rect x="92" y="63" width="6.5" height="3.2" rx="1" transform="rotate(42 92 63)" fill="#38bdf8" />
                <circle cx="44" cy="69" r="1.9" fill="#ec4899" />
                <rect x="14" y="59" width="7.5" height="2.8" rx="1" transform="rotate(-16 14 59)" fill="#a78bfa" />
              </svg>
              <div className="relative z-10 rounded-2xl bg-slate-900 border-2 border-yellow-400 px-4 py-2 sm:px-5 sm:py-2.5 shadow-sm transition-transform group-hover:scale-[1.02]">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-none">
                  One Lucky Name
                </h1>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {mode !== null && (
              <>
                <button
                  type="button"
                  onClick={() => selectGame(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold transition"
                >
                  ← All Games
                </button>

                <div className="relative inline-block">
                  <select
                    value={mode}
                    onChange={(e) => selectGame(e.target.value)}
                    aria-label="Game mode"
                    className="appearance-none pl-3.5 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold transition"
                  >
                    {GAME_OPTIONS.map((game) => (
                      <option key={game.id} value={game.id}>
                        {game.title}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500 dark:text-slate-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>
                </div>
              </>
            )}

            <div ref={settingsRef} className="relative">
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-expanded={settingsOpen}
                aria-haspopup="menu"
                aria-label="Preferences and settings"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold transition"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span>Settings</span>
              </button>

              {settingsOpen && (
                <div
                  role="menu"
                  className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto mt-2 sm:w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-2 z-40 space-y-1"
                >
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={soundEnabled}
                    onClick={() => setSoundEnabled((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span>Sound Effects</span>
                    <span
                      title={soundEnabled ? "Sound On" : "Sound Muted"}
                      className={`inline-flex items-center justify-center w-8 h-7 rounded-lg ${
                        soundEnabled
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {soundEnabled ? (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M11 5L6 9H3v6h3l5 4V5z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"
                          />
                        </svg>
                      ) : (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M11 5L6 9H3v6h3l5 4V5z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M22 9l-6 6M16 9l6 6"
                          />
                        </svg>
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={darkMode}
                    onClick={() => setDarkMode((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span>Dark Mode</span>
                    <span
                      title={darkMode ? "Dark Mode" : "Light Mode"}
                      className={`inline-flex items-center justify-center w-8 h-7 rounded-lg ${
                        darkMode
                          ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                          : "bg-amber-100 text-amber-600 dark:bg-slate-700 dark:text-amber-300"
                      }`}
                    >
                      {darkMode ? (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z"
                          />
                        </svg>
                      ) : (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="4" />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"
                          />
                        </svg>
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={autoplayClips}
                    onClick={() => setAutoplayClips((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span>Autoplay Clips</span>
                    <span
                      title={autoplayClips ? "Autoplay Clips (Movie)" : "Static Game Cards (Picture)"}
                      className={`inline-flex items-center justify-center w-8 h-7 rounded-lg ${
                        autoplayClips
                          ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                          : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {autoplayClips ? (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <rect x="3" y="5" width="18" height="14" rx="2" />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"
                          />
                        </svg>
                      ) : (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <rect x="3" y="5" width="18" height="14" rx="2" />
                          <circle cx="8.5" cy="10" r="1.5" />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M21 16l-5-5-4 4-2-2-7 6"
                          />
                        </svg>
                      )}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {mode === null ? (
          <section className="space-y-6">
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Pick a game to get your one lucky name.
                </h2>
                <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">
                  Pick a random winner for giveaways, classrooms, or raffles. Choose a game below, customize your roster with avatars, and export as MP4/GIF.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="relative inline-block">
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) selectGame(e.target.value);
                    }}
                    aria-label="Select a game"
                    className="appearance-none pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold shadow-sm transition cursor-pointer"
                  >
                    <option value="" disabled>
                      Jump to a game...
                    </option>
                    {GAME_OPTIONS.map((game) => (
                      <option key={game.id} value={game.id}>
                        {game.title}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500 dark:text-slate-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {GAME_OPTIONS.map((game) => (
                <div
                  key={game.id}
                  onClick={() => selectGame(game.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectGame(game.id);
                    }
                  }}
                  className={`group cursor-pointer text-left bg-white dark:bg-slate-900 rounded-2xl border-2 border-slate-200 dark:border-slate-800 ${game.accentBorder} shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col justify-between`}
                >
                  <div>
                    <GameClipPreview
                      id={game.id}
                      clipSrc={game.clipSrc}
                      title={game.title}
                      iconClass={game.iconClass}
                      previewBg={game.previewBg}
                      autoplayEnabled={autoplayClips}
                    />

                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
                          <GameIcon
                            id={game.id}
                            className={`w-6 h-6 shrink-0 ${game.iconClass}`}
                          />
                          <span>{game.title}</span>
                        </h3>
                        <span
                          className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${game.pillClass}`}
                        >
                          {game.badge}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-500 pt-1">
                        {game.winningTag}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2">
                    <div
                      className={`w-full py-2.5 px-4 rounded-xl ${game.ctaClass} text-white text-sm font-extrabold text-center transition`}
                    >
                      Play {game.title} →
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                One Lucky Name - 9 Free Random Name Picker Mini-Games
              </h2>
              <p>
                One Lucky Name is a free browser-based random name picker for giveaways, classrooms, team standups, and raffles. Launch an animated Duck Race, Pie Spin name wheel, Frog Hop, Bamboo Master (a panda contest), Cat &amp; Mouse chase, Mink Climb, Penguin Skate, Pizza Toss, or Poutine Master (a poutine-making contest). Upload custom avatars, remove winners between rounds, share a pre-filled roster link, and record as MP4 or GIF.
              </p>
            </div>
          </section>
        ) : (
          <>
            <div className="lg:hidden space-y-2">
              <a
                href="#game-options-panel"
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 transition"
              >
                <span>Game Options</span>
                <span className="text-sky-600 dark:text-sky-400 font-bold">
                  Edit Options ↓
                </span>
              </a>

              <a
                href="#participants-panel"
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 transition"
              >
                <span>
                  Participants ({validCount}/{MAX_PARTICIPANTS})
                </span>
                <span className="text-sky-600 dark:text-sky-400 font-bold">
                  Edit Names ↓
                </span>
              </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-start gap-6">
              <div className="lg:col-span-8 space-y-4">
                {isProcessingRecording && !pendingMedia && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 shadow-sm">
                    <div className="text-sm font-semibold text-amber-900 dark:text-amber-200 animate-pulse">
                      Finalizing your recording…
                    </div>
                  </div>
                )}

                {pendingMedia && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 shadow-sm">
                    <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                      {pendingMedia.canShare
                        ? "Recording ready! Save / Share allows you to add to camera roll or share."
                        : "Recording ready! If your download didn't start, click Download."}
                    </div>
                    <div className="flex items-center gap-2">
                      {pendingMedia.canShare && (
                        <button
                          type="button"
                          onClick={handleSharePendingMedia}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-xs transition"
                        >
                          Save / Share
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleDownloadPendingMedia}
                        className={
                          pendingMedia.canShare
                            ? "px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-slate-800 text-sm font-semibold transition"
                            : "px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-xs transition"
                        }
                      >
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingMedia(null)}
                        aria-label="Dismiss save prompt"
                        className="px-2 py-1 text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-white font-bold"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                )}

                <div
                  ref={stageRef}
                  className="scroll-mt-4 bg-white dark:bg-slate-900 p-3 sm:p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800"
                >
                {(() => {
                  const ActiveGame = GAME_COMPONENTS[mode];
                  return ActiveGame ? (
                    <Suspense
                      fallback={
                        <div className="h-[360px] flex items-center justify-center text-sm font-semibold text-slate-500 dark:text-slate-400">
                          Loading game…
                        </div>
                      }
                    >
                      <ActiveGame
                        ref={gameControlRef}
                        participants={participants}
                        onWinner={handleWinnerPicked}
                        darkMode={darkMode}
                        soundEnabled={soundEnabled}
                        startButtonClass={activeGame?.startButtonClass}
                        winningTag={activeGame?.winningTag}
                        recordingControl={recordingControl}
                        durationSec={durationSec}
                        onBusyChange={setIsGameBusy}
                        onReset={handleCancelRecording}
                        isRecording={isRecording}
                      />
                    </Suspense>
                  ) : null;
                })()}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-6">
                <div
                  id="game-options-panel"
                  className="scroll-mt-6 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-4"
                >
                  <h2 className="font-bold text-lg">Game Options</h2>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Round Duration
                    </span>
                    <DurationInputed
                      value={durationSec}
                      onChange={setDurationSec}
                      disabled={isRecording || isGameBusy}
                      ariaLabel="Round duration"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="recording-format"
                      className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Video Type
                    </label>
                    <div className="relative">
                      <select
                        id="recording-format"
                        value={activeRecordingFormat}
                        onChange={(e) => setRecordingFormat(e.target.value)}
                        disabled={isRosterLocked}
                        className="w-full appearance-none pl-3 pr-10 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-sm font-semibold disabled:opacity-60"
                      >
                        <option value="video">Record Video (MP4/WebM)</option>
                        <option value="gif" disabled={gifDisabled}>
                          {gifDisabled
                            ? `Record Animated GIF (max ${MAX_GIF_DURATION}s)`
                            : "Record Animated GIF"}
                        </option>
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-slate-500 dark:text-slate-400">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.5"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </div>
                    </div>
                    {gifDisabled && (
                      <small className="block text-xs text-amber-600 dark:text-amber-400">
                        Animated GIFs are limited to rounds of{" "}
                        {MAX_GIF_DURATION}s or less.
                      </small>
                    )}
                  </div>
                </div>

                <div
                  id="participants-panel"
                  className="scroll-mt-6 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-5"
                >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-lg">
                    Participants ({validCount}/{MAX_PARTICIPANTS})
                  </h2>

                  <label
                    className={`text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-3 py-1.5 rounded-lg ${
                      isRosterLocked
                        ? "opacity-50 cursor-not-allowed"
                        : "hover:bg-sky-100 dark:hover:bg-sky-900/60 cursor-pointer"
                    }`}
                  >
                    Set Image for All
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isRosterLocked}
                      className="hidden"
                      onChange={(e) =>
                        handleApplyImageToAll(e.target.files?.[0])
                      }
                    />
                  </label>
                </div>

                <label
                  className={`flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 ${
                    isRosterLocked ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={removeWinnerAfterPick}
                    disabled={isRosterLocked}
                    onChange={(e) =>
                      setRemoveWinnerAfterPick(e.target.checked)
                    }
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Remove winner&apos;s name after each round
                </label>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {participants.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70"
                    >
                      <label
                        title="Upload custom image for this racer"
                        className={`w-9 h-9 rounded-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 flex items-center justify-center overflow-hidden shrink-0 ${
                          isRosterLocked
                            ? "opacity-60 cursor-not-allowed"
                            : "hover:border-sky-500 cursor-pointer"
                        }`}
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
                          disabled={isRosterLocked}
                          className="hidden"
                          onChange={(e) =>
                            handleAvatarUpload(p.id, e.target.files?.[0])
                          }
                        />
                      </label>

                      <input
                        type="text"
                        value={p.name}
                        disabled={isRosterLocked}
                        placeholder="Enter name..."
                        onChange={(e) => updateName(p.id, e.target.value)}
                        className="w-full bg-transparent text-sm font-medium focus:outline-none disabled:opacity-60 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />

                      <button
                        type="button"
                        disabled={isRosterLocked}
                        onClick={() => removeParticipant(p.id)}
                        className="text-slate-400 hover:text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed px-1.5 font-bold"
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
                  disabled={isRosterLocked || participants.length >= MAX_PARTICIPANTS}
                  className="w-full py-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-bold"
                >
                  {participants.length >= MAX_PARTICIPANTS
                    ? `Maximum ${MAX_PARTICIPANTS} Participants Reached`
                    : "+ Add Participant"}
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={shuffleParticipants}
                    disabled={isRosterLocked || validCount < 2}
                    className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition"
                  >
                    Shuffle
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    disabled={isRosterLocked}
                    className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition"
                  >
                    {copiedLink ? "Copied!" : "Copy Link"}
                  </button>
                  <button
                    type="button"
                    onClick={clearParticipants}
                    disabled={isRosterLocked || participants.length === 0}
                    className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition"
                  >
                    Clear
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Or Paste List (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={bulkText}
                    disabled={isRosterLocked}
                    onChange={(e) => syncFromBulkText(e.target.value)}
                    placeholder="Paste names here..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-sm focus:outline-none focus:border-sky-500 disabled:opacity-60"
                  />
                </div>

                <small className="block text-slate-500 dark:text-slate-400">
                  <strong>+Img</strong> adds an avatar to that player.
                </small>

                <small className="block text-slate-500 dark:text-slate-400">
                  <strong>Copy Link</strong> provides a link to reload or share your current roster.
                </small>
              </div>
              </div>
            </div>
          </>
        )}
      </div>

      {mode !== null && showScrollToGame && (
        <button
          type="button"
          onClick={() =>
            stageRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            })
          }
          aria-label="Scroll up to game"
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-bold shadow-lg hover:bg-slate-800 dark:hover:bg-white transition"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 15l7-7 7 7"
            />
          </svg>
          <span>Back to Game</span>
        </button>
      )}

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
      </footer>
    </div>
  );
}