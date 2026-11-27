import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

type Quality = { quality: string; mimeType: string; isSource: boolean; streamUrl: string };
type Sub = { id: string; language: string; label: string; url: string };

export function Player({
  qualities,
  subtitles,
  startAt = 0,
  speed = 1,
  seekTo,
  onProgress,
  onEnded,
  onBookmark,
}: {
  qualities: Quality[];
  subtitles: Sub[];
  startAt?: number;
  speed?: number;
  seekTo?: number | null;
  onProgress: (position: number, duration: number, flush?: boolean) => void;
  onEnded: () => void;
  onBookmark: (t: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [d, setD] = useState(0);
  const [vol, setVol] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(speed);
  const [quality, setQuality] = useState(qualities[0]?.quality ?? "source");
  const [fs, setFs] = useState(false);
  const [subsOn, setSubsOn] = useState(false);
  const [subId, setSubId] = useState(subtitles[0]?.id ?? "");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const boxRef = useRef<HTMLDivElement>(null);

  const current = qualities.find((q) => q.quality === quality) ?? qualities[0];

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = rate;
    sessionStorage.setItem("playbackSpeed", String(rate));
  }, [rate]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => {
      setT(v.currentTime);
      if (v.duration) onProgress(v.currentTime, v.duration);
    };
    const onMeta = () => {
      setD(v.duration || 0);
      if (startAt > 1 && startAt < (v.duration || Infinity) - 2) v.currentTime = startAt;
      v.playbackRate = rate;
    };
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("play", () => setPlaying(true));
    v.addEventListener("pause", () => {
      setPlaying(false);
      if (v.duration) onProgress(v.currentTime, v.duration, true);
    });
    v.addEventListener("waiting", () => setLoading(true));
    v.addEventListener("playing", () => setLoading(false));
    v.addEventListener("ended", onEnded);
    v.addEventListener("error", () => setErr("This lecture could not be played. Try another quality or re-upload the file."));
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
    };
  }, [current?.streamUrl, startAt]);

  useEffect(() => {
    if (seekTo == null || !videoRef.current) return;
    videoRef.current.currentTime = seekTo;
  }, [seekTo]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const v = videoRef.current;
      if (!v || (e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "TEXTAREA") return;
      if (e.key === " " || e.key === "k") {
        e.preventDefault();
        v.paused ? v.play() : v.pause();
      }
      if (e.key === "ArrowRight" || e.key === "l") v.currentTime += 10;
      if (e.key === "ArrowLeft" || e.key === "j") v.currentTime -= 10;
      if (e.key === "f") toggleFs();
      if (e.key === "m") setMuted((m) => !m);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleFs() {
    const el = boxRef.current;
    if (!el) return;
    if (!document.fullscreenElement) el.requestFullscreen().then(() => setFs(true));
    else document.exitFullscreen().then(() => setFs(false));
  }

  function seekFromClientX(clientX: number, target: HTMLDivElement) {
    const v = videoRef.current;
    if (!v || !d) return;
    const rect = target.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    v.currentTime = ratio * d;
  }

  function seekBar(e: React.MouseEvent<HTMLDivElement>) {
    seekFromClientX(e.clientX, e.currentTarget);
  }

  function dragBar(e: React.MouseEvent<HTMLDivElement>) {
    const bar = e.currentTarget;
    seekFromClientX(e.clientX, bar);
    function move(ev: MouseEvent) {
      seekFromClientX(ev.clientX, bar);
    }
    function up() {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    }
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  if (!current) {
    return <div className="rounded-2xl bg-slate-900 p-10 text-center text-slate-300">No playable video file yet.</div>;
  }

  return (
    <div ref={boxRef} className="overflow-hidden rounded-2xl bg-black text-white">
      <div className="relative">
        <video
          ref={videoRef}
          className="aspect-video w-full"
          src={current.streamUrl}
          playsInline
          muted={muted}
          onVolumeChange={(e) => setVol((e.target as HTMLVideoElement).volume)}
        >
          {subsOn && subtitles.find((s) => s.id === subId) ? (
            <track default kind="subtitles" srcLang={subtitles.find((s) => s.id === subId)?.language} src={subtitles.find((s) => s.id === subId)?.url} label={subtitles.find((s) => s.id === subId)?.label} />
          ) : null}
        </video>
        {loading ? (
          <div className="absolute inset-0 grid place-items-center bg-black/20">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          </div>
        ) : null}
        {err ? <div className="absolute inset-x-0 bottom-16 px-4 text-center text-sm text-rose-300">{err}</div> : null}
      </div>
      <div className="space-y-2 p-3">
        <div className="h-2 cursor-pointer rounded-full bg-white/20" onClick={seekBar} onMouseDown={dragBar}>
          <div className="h-2 rounded-full bg-blue-500" style={{ width: d ? `${(t / d) * 100}%` : "0%" }} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button aria-label={playing ? "Pause" : "Play"} onClick={() => (playing ? videoRef.current?.pause() : videoRef.current?.play())}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button aria-label="Back 10 seconds" onClick={() => videoRef.current && (videoRef.current.currentTime -= 10)}>
            <RotateCcw size={16} />
          </button>
          <button aria-label="Forward 10 seconds" onClick={() => videoRef.current && (videoRef.current.currentTime += 10)}>
            <RotateCw size={16} />
          </button>
          <span className="tabular-nums text-xs text-white/80">
            {fmt(t)} / {fmt(d)}
          </span>
          <button aria-label="Mute" onClick={() => setMuted((m) => !m)}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            aria-label="Volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : vol}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVol(v);
              setMuted(v === 0);
              if (videoRef.current) videoRef.current.volume = v;
            }}
          />
          <label className="ml-auto flex items-center gap-1">
            Speed
            <select className="rounded bg-white/10 px-1" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Quality
            <select className="rounded bg-white/10 px-1" value={quality} onChange={(e) => {
              const v = videoRef.current;
              const pos = v?.currentTime ?? 0;
              setQuality(e.target.value);
              requestAnimationFrame(() => {
                if (videoRef.current) videoRef.current.currentTime = pos;
              });
            }}>
              {qualities.map((q) => (
                <option key={q.quality} value={q.quality}>
                  {q.quality === "source" ? "Original" : q.quality}
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="Subtitles"
            onClick={() => setSubsOn((s) => !s)}
            className={subsOn ? "text-blue-400" : ""}
            title={subtitles.length ? "Toggle subtitles" : "No subtitles uploaded"}
          >
            <Subtitles size={16} />
          </button>
          {subtitles.length ? (
            <select className="rounded bg-white/10 px-1" value={subId} onChange={(e) => setSubId(e.target.value)}>
              {subtitles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-white/50">No captions</span>
          )}
          <button aria-label="Bookmark timestamp" onClick={() => onBookmark(t)}>
            <BookmarkPlus size={16} />
          </button>
          <button
            aria-label="Picture in picture"
            onClick={() => videoRef.current?.requestPictureInPicture?.()}
          >
            <PictureInPicture2 size={16} />
          </button>
          <button aria-label="Fullscreen" onClick={toggleFs}>
            {fs ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}

function fmt(n: number) {
  const m = Math.floor(n / 60);
  const s = Math.floor(n % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
