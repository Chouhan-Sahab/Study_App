import { Link } from "react-router-dom";
import { formatDuration } from "../api";

export function VideoCard({
  id,
  title,
  thumbnailUrl,
  durationSec,
  subject,
  progress,
}: {
  id: string;
  title: string;
  thumbnailUrl?: string | null;
  durationSec?: number | null;
  subject?: { title?: string } | null;
  progress?: { percent: number } | null;
}) {
  return (
    <Link
      to={`/watch/${id}`}
      className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="relative aspect-video bg-slate-200 dark:bg-slate-800">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">No thumbnail</div>
        )}
        <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-xs text-white">
          {formatDuration(durationSec)}
        </span>
        {progress ? (
          <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-300">
            <div className="h-full bg-blue-500" style={{ width: `${progress.percent}%` }} />
          </div>
        ) : null}
      </div>
      <div className="p-3">
        <div className="line-clamp-2 font-medium group-hover:text-blue-600">{title}</div>
        {subject?.title ? <div className="mt-1 text-xs text-slate-500">{subject.title}</div> : null}
      </div>
    </Link>
  );
}
