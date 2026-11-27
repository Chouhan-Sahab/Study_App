import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, formatDuration, type User } from "../api";
import { useAuth } from "../auth";
import { SubjectIcon } from "../components/Icons";
import { VideoCard } from "../components/VideoCard";
import { Player } from "../components/Player";
import { useToast } from "../toast";

export function HomePage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.get("/me/dashboard").then(setData).catch((e) => setErr(e.message));
  }, []);
  if (err) return <ErrorState message={err} />;
  if (!data) return <Skeleton />;
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-3xl font-semibold">Welcome back, {user?.name.split(" ")[0]}</h1>
        <p className="mt-1 text-slate-500">Continue where you left off, or pick a subject to study.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Completed" value={data.stats.completedLectures} />
          <Stat label="In progress" value={data.stats.inProgress} />
          <Stat label="Daily goal" value={`${data.stats.dailyGoalMin} min`} />
        </div>
      </section>
      {data.announcements?.[0] ? (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-900 dark:bg-blue-950/40">
          <div className="font-medium">{data.announcements[0].title}</div>
          <p className="text-slate-600 dark:text-slate-300">{data.announcements[0].body}</p>
          <Link className="mt-2 inline-block text-blue-700" to="/announcements">All announcements</Link>
        </div>
      ) : null}
      <Rail title="Continue watching" items={data.continueWatching} />
      <Rail title="Recently watched" items={data.recentlyWatched} />
      {data.courses?.length ? (
        <section>
          <h2 className="mb-3 text-xl font-semibold">My courses</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {data.courses.map((c: any) => (
              <Link key={c.id} to={`/courses/${c.slug}`} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="font-medium">{c.title}</div>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">{c.description}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <div>
        <h2 className="mb-3 text-xl font-semibold">Subjects</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.subjects.map((s: any) => (
            <Link
              key={s.id}
              to={`/subjects/${s.slug}`}
              className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: s.color }}>
                <SubjectIcon name={s.icon} className="h-6 w-6" />
              </div>
              <div>
                <div className="font-medium">{s.title}</div>
                <div className="line-clamp-2 text-sm text-slate-500">{s.description}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <Rail title="Recently added" items={data.recentlyAdded} />
      <Rail title="Favourites" items={data.favourites} />
    </div>
  );
}

function Rail({ title, items }: { title: string; items: any[] }) {
  if (!items?.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((v) => (
          <VideoCard key={v.id} {...v} />
        ))}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}

export function SubjectsPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get("/catalog/subjects").then(setData);
  }, []);
  if (!data) return <Skeleton />;
  return (
    <div>
      <h1 className="mb-6 text-3xl font-semibold">Subjects</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.subjects.map((s: any) => (
          <Link key={s.id} to={`/subjects/${s.slug}`} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: s.color }}>
              <SubjectIcon name={s.icon} className="h-6 w-6" />
            </div>
            <h2 className="font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{s.description}</p>
            <p className="mt-3 text-xs text-slate-400">
              {s.lectureCount} lectures · {formatDuration(s.totalDurationSec)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SubjectDetailPage() {
  const { slug } = useParams();
  const [data, setData] = useState<any>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    api.get(`/catalog/subjects/${slug}`).then(setData).catch(() => setData({ missing: true }));
  }, [slug]);
  if (!data) return <Skeleton />;
  if (data.missing) return <ErrorState message="Subject not found" />;
  const s = data.subject;
  const total = s.chapters.flatMap((ch: any) => ch.videos).length;
  const done = s.chapters.flatMap((ch: any) => ch.videos).filter((v: any) => v.progress?.completed).length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="space-y-6">
      <nav className="text-sm text-slate-500">
        {s.course ? <><Link to={`/courses/${s.course.slug}`}>{s.course.title}</Link> / </> : null}
        <Link to="/subjects">Subjects</Link> / {s.title}
      </nav>
      <div className="flex items-start gap-4">
        <div className="grid h-14 w-14 place-items-center rounded-2xl text-white" style={{ background: s.color }}>
          <SubjectIcon name={s.icon} className="h-7 w-7" />
        </div>
        <div className="flex-1">
          <h1 className="text-3xl font-semibold">{s.title}</h1>
          <p className="text-slate-500">{s.description}</p>
          <p className="mt-1 text-sm text-slate-400">
            {s.lectureCount} lectures · {formatDuration(s.totalDurationSec)} · {percent}% complete
          </p>
          <div className="mt-2 h-2 max-w-md rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-2 rounded-full bg-blue-600" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>
      {s.recentlyAdded?.length ? (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Recently added</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {s.recentlyAdded.map((v: any) => <VideoCard key={v.id} {...v} />)}
          </div>
        </section>
      ) : null}
      <input className="input max-w-md" placeholder="Filter lectures" value={q} onChange={(e) => setQ(e.target.value)} />
      {s.chapters.map((ch: any) => (
        <section key={ch.id}>
          <h2 className="mb-3 text-xl font-semibold">{ch.title}</h2>
          <div className="grid gap-3">
            {ch.videos
              .filter((v: any) => v.title.toLowerCase().includes(q.toLowerCase()))
              .map((v: any) => (
                <Link key={v.id} to={`/watch/${v.id}`} className="flex justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                  <span>{v.title}</span>
                  <span className="text-sm text-slate-400">{v.progress?.completed ? "Completed" : formatDuration(v.durationSec)}</span>
                </Link>
              ))}
            {!ch.videos.length ? <Empty text="No published lectures in this chapter yet." /> : null}
          </div>
        </section>
      ))}
    </div>
  );
}

export function CoursesPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get("/catalog/courses").then(setData);
  }, []);
  if (!data) return <Skeleton />;
  return (
    <div>
      <h1 className="mb-6 text-3xl font-semibold">Courses</h1>
      <div className="grid gap-4">
        {data.courses.map((c: any) => (
          <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <Link to={`/courses/${c.slug}`} className="text-xl font-semibold hover:text-blue-600">{c.title}</Link>
            <p className="text-slate-500">{c.description}</p>
            <p className="mt-2 text-sm text-slate-400">Instructor: {c.instructor || "—"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.subjects.map((s: any) => (
                <Link key={s.id} to={`/subjects/${s.slug}`} className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-800">
                  {s.title}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CourseDetailPage() {
  const { slug } = useParams();
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/catalog/courses/${slug}`).then(setData).catch(() => setData({ missing: true }));
  }, [slug]);
  if (!data) return <Skeleton />;
  if (data.missing) return <ErrorState message="Course not found" />;
  const c = data.course;
  return (
    <div className="space-y-6">
      <nav className="text-sm text-slate-500"><Link to="/courses">Courses</Link> / {c.title}</nav>
      <h1 className="text-3xl font-semibold">{c.title}</h1>
      <p className="text-slate-500">{c.description}</p>
      <p className="text-sm text-slate-400">Instructor: {c.instructor || "—"}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {c.subjects.map((s: any) => (
          <Link key={s.id} to={`/subjects/${s.slug}`} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: s.color }}>
              <SubjectIcon name={s.icon} className="h-6 w-6" />
            </div>
            <h2 className="font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{s.description}</p>
            <p className="mt-3 text-xs text-slate-400">{s.lectureCount} lectures · {formatDuration(s.totalDurationSec)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function AnnouncementsPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get("/catalog/announcements").then(setData); }, []);
  if (!data) return <Skeleton />;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Announcements</h1>
      {!data.announcements.length ? <Empty text="No announcements yet." /> : data.announcements.map((a: any) => (
        <article key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">{a.title}</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{a.body}</p>
          <p className="mt-2 text-xs text-slate-400">{a.author?.name} · {new Date(a.createdAt).toLocaleString()}</p>
        </article>
      ))}
    </div>
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [filters, setFilters] = useState<any>(null);
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? "newest";
  const subjectId = params.get("subjectId") ?? "";
  const courseId = params.get("courseId") ?? "";
  const completion = params.get("completion") ?? "all";
  useEffect(() => {
    api.get("/catalog/subjects").then(setFilters);
  }, []);
  useEffect(() => {
    const qs = new URLSearchParams({ q, sort, subjectId, courseId, completion });
    api.get(`/catalog/search?${qs}`).then(setData);
  }, [q, sort, subjectId, courseId, completion]);
  function update(next: Record<string, string>) {
    setParams({ q, sort, subjectId, courseId, completion, ...next });
  }
  return (
    <div>
      <h1 className="mb-4 text-3xl font-semibold">Search</h1>
      <div className="mb-4 grid gap-2 md:grid-cols-4">
        <input className="input md:col-span-2" value={q} onChange={(e) => update({ q: e.target.value })} placeholder="Search lectures, subjects, tags" />
        <select className="input" value={sort} onChange={(e) => update({ sort: e.target.value })}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="title">Title</option>
          <option value="popular">Most viewed</option>
        </select>
        <select className="input" value={completion} onChange={(e) => update({ completion: e.target.value })}>
          <option value="all">All lectures</option>
          <option value="completed">Completed</option>
          <option value="incomplete">Incomplete</option>
        </select>
        <select className="input" value={subjectId} onChange={(e) => update({ subjectId: e.target.value })}>
          <option value="">All subjects</option>
          {filters?.subjects?.map((s: any) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <select className="input" value={courseId} onChange={(e) => update({ courseId: e.target.value })}>
          <option value="">All courses</option>
          {[...new Map((filters?.subjects ?? []).filter((s: any) => s.course).map((s: any) => [s.course.id, s.course])).values()].map((c: any) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </div>
      {!data ? <Skeleton /> : (
        <>
          {!data.videos.length ? <Empty text="No published lectures matched your search." /> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.videos.map((v: any) => <VideoCard key={v.id} {...v} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function WatchPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const [seekTo, setSeekTo] = useState<number | null>(null);
  const [cues, setCues] = useState<any[]>([]);
  const [quiz, setQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [quizResult, setQuizResult] = useState<any>(null);
  const lastSent = useMemo(() => ({ t: 0, pos: 0, dur: 0 }), []);

  async function load() {
    const v = await api.get(`/videos/${id}`);
    setData(v);
    const n = await api.get(`/me/notes/${id}`);
    const b = await api.get(`/me/bookmarks/${id}`);
    setNotes(n.notes);
    setBookmarks(b.bookmarks);
    api.get(`/videos/${id}/transcript`).then((t) => setCues(t.cues)).catch(() => setCues([]));
    if (v.video?.quiz) {
      api.get(`/videos/${id}/quiz`).then((q) => {
        setQuiz(q.quiz);
        setAnswers(q.quiz.questions.map(() => -1));
        setQuizResult(null);
      }).catch(() => setQuiz(null));
    } else setQuiz(null);
  }
  useEffect(() => {
    load().catch((e) => setData({ error: e.message }));
    return () => {
      if (lastSent.dur) {
        api.post(`/me/progress/${id}`, { positionSec: lastSent.pos, durationSec: lastSent.dur }).catch(() => undefined);
      }
    };
  }, [id]);

  if (!data) return <Skeleton />;
  if (data.error) return <ErrorState message={data.error} />;
  const v = data.video;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <nav className="text-sm text-slate-500">
          <Link to="/">Home</Link>
          {v.subject ? <> / <Link to={`/subjects/${v.subject.slug}`}>{v.subject.title}</Link></> : null}
          {" / "}
          <span>{v.title}</span>
        </nav>
        <Player
          qualities={v.qualities}
          subtitles={v.subtitles}
          startAt={data.progress?.positionSec ?? 0}
          speed={user?.playbackSpeed ?? 1}
          seekTo={seekTo}
          onProgress={(pos, dur, flush) => {
            lastSent.pos = pos;
            lastSent.dur = dur;
            if (!flush && Date.now() - lastSent.t < 4000) return;
            lastSent.t = Date.now();
            api.post(`/me/progress/${v.id}`, { positionSec: pos, durationSec: dur }).catch(() => undefined);
          }}
          onEnded={() => {
            if (user?.autoplayNext && v.next) nav(`/watch/${v.next.id}`);
          }}
          onBookmark={async (t) => {
            await api.post(`/me/bookmarks/${v.id}`, { timestampSec: t, label: `Bookmark ${Math.floor(t)}s` });
            toast("Bookmark saved");
            load();
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={!v.previous} onClick={() => v.previous && nav(`/watch/${v.previous.id}`)}>
            Previous
          </button>
          <button className="btn-secondary" disabled={!v.next} onClick={() => v.next && nav(`/watch/${v.next.id}`)}>
            Next lecture
          </button>
          <button className="btn-secondary" onClick={async () => {
            await api.post(`/me/complete/${v.id}`);
            toast("Marked complete");
          }}>
            Mark complete
          </button>
          <button className="btn-secondary" onClick={async () => {
            if (data.favourite) await api.del(`/me/favourites/${v.id}`);
            else await api.post(`/me/favourites/${v.id}`);
            load();
          }}>
            {data.favourite ? "Remove favourite" : "Add favourite"}
          </button>
        </div>
        <h1 className="text-2xl font-semibold">{v.title}</h1>
        <p className="text-slate-500">{v.description}</p>
        {v.notesText ? <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">{v.notesText}</pre> : null}
        <div>
          <h2 className="mb-2 font-semibold">Lecture notes</h2>
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/me/notes/${v.id}`, { body: note, timestampSec: lastSent.pos || 0 });
              setNote("");
              load();
            }}
          >
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a personal note at the current time" />
            <button className="btn">Save</button>
          </form>
          <ul className="mt-3 space-y-2 text-sm">
            {notes.map((n) => (
              <li key={n.id} className="flex justify-between gap-2 rounded-xl bg-white p-3 dark:bg-slate-900">
                <button className="text-left" onClick={() => n.timestampSec != null && setSeekTo(n.timestampSec)}>
                  {n.timestampSec != null ? `${Math.floor(n.timestampSec)}s · ` : ""}{n.body}
                </button>
                <button className="text-rose-600" onClick={async () => { await api.del(`/me/notes/${n.id}`); load(); }}>Delete</button>
              </li>
            ))}
          </ul>
        </div>
        {quiz ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 font-semibold">{quiz.title}</h2>
            {quiz.questions.map((q: any, i: number) => (
              <div key={q.id} className="mb-3">
                <p className="text-sm font-medium">{i + 1}. {q.prompt}</p>
                {q.options.map((opt: string, oi: number) => (
                  <label key={oi} className="mt-1 flex items-center gap-2 text-sm">
                    <input type="radio" name={q.id} checked={answers[i] === oi} onChange={() => setAnswers((a) => a.map((x, idx) => idx === i ? oi : x))} />
                    {opt}
                  </label>
                ))}
              </div>
            ))}
            <button className="btn" onClick={async () => {
              const r = await api.post(`/videos/${v.id}/quiz/attempt`, { answers });
              setQuizResult(r);
              toast(`Score ${r.attempt.score}/${r.attempt.total}`);
            }}>Submit quiz</button>
            {quizResult ? <p className="mt-2 text-sm">You scored {quizResult.attempt.score} / {quizResult.attempt.total}</p> : null}
          </div>
        ) : null}
      </div>
      <aside className="space-y-4">
        {v.playlist?.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold">This chapter</h3>
            {v.playlist.map((item: any) => (
              <Link key={item.id} to={`/watch/${item.id}`} className={`mt-2 block text-sm ${item.id === v.id ? "font-semibold text-blue-600" : "hover:text-blue-600"}`}>
                {item.title}
              </Link>
            ))}
          </div>
        ) : null}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-semibold">Transcript</h3>
          {cues.length ? cues.map((c: any, i: number) => (
            <button key={i} className="mt-1 block text-left text-sm text-slate-600 hover:text-blue-600 dark:text-slate-300" onClick={() => setSeekTo(c.start)}>
              {Math.floor(c.start)}s · {c.text}
            </button>
          )) : <p className="text-sm text-slate-400">No transcript yet. Upload captions in the admin editor to generate one.</p>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-semibold">Bookmarks</h3>
          {bookmarks.length ? bookmarks.map((b) => (
            <button key={b.id} className="block py-1 text-left text-sm hover:text-blue-600" onClick={() => setSeekTo(b.timestampSec)}>
              {Math.floor(b.timestampSec)}s · {b.label}
            </button>
          )) : <p className="text-sm text-slate-400">None yet</p>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-semibold">Related</h3>
          {data.related.map((r: any) => (
            <Link key={r.id} to={`/watch/${r.id}`} className="mt-2 block text-sm hover:text-blue-600">{r.title}</Link>
          ))}
        </div>
        {v.materials?.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold">Study files</h3>
            {v.materials.map((m: any) => (
              <a key={m.id} className="mt-2 block text-sm text-blue-600" href={m.url}>{m.title}</a>
            ))}
          </div>
        ) : null}
      </aside>
    </div>
  );
}

export function HistoryPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get("/me/history").then(setData); }, []);
  if (!data) return <Skeleton />;
  return (
    <div>
      <h1 className="mb-4 text-3xl font-semibold">Watch history</h1>
      {!data.history.length ? <Empty text="You have not watched any lectures yet." /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.history.map((h: any) => <VideoCard key={h.id} {...h.video} />)}
        </div>
      )}
    </div>
  );
}

export function FavouritesPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get("/me/favourites").then(setData); }, []);
  if (!data) return <Skeleton />;
  return (
    <div>
      <h1 className="mb-4 text-3xl font-semibold">Favourites</h1>
      {!data.favourites.length ? <Empty text="Save lectures to find them quickly." /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.favourites.map((f: any) => <VideoCard key={f.id} {...f.video} />)}
        </div>
      )}
    </div>
  );
}

export function ProgressPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get("/me/progress").then(setData); }, []);
  if (!data) return <Skeleton />;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Learning progress</h1>
      {data.bySubject.map((s: any) => (
        <div key={s.subjectId}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{s.title}</span><span>{s.percent}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-2 rounded-full bg-blue-600" style={{ width: `${s.percent}%` }} />
          </div>
        </div>
      ))}
      <div className="grid gap-3">
        {data.items.map((i: any) => (
          <Link key={i.id} to={`/watch/${i.videoId}`} className="flex justify-between rounded-xl bg-white p-3 dark:bg-slate-900">
            <span>{i.video.title}</span>
            <span className="text-sm text-slate-400">{i.completed ? "Completed" : `${Math.round(i.percent)}%`}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(user);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [fb, setFb] = useState({ subject: "", message: "" });
  if (!user || !form) return null;
  return (
    <div className="max-w-xl space-y-8">
      <h1 className="text-3xl font-semibold">Profile & settings</h1>
      <form className="grid gap-3" onSubmit={async (e) => {
        e.preventDefault();
        await api.patch("/auth/profile", {
          name: form.name, bio: form.bio, dailyGoalMin: Number(form.dailyGoalMin),
          autoplayNext: form.autoplayNext, playbackSpeed: Number(form.playbackSpeed), theme: form.theme,
        });
        await refresh();
        toast("Profile saved");
      }}>
        <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value } as User)} />
        <textarea className="input" value={form.bio ?? ""} onChange={(e) => setForm({ ...form, bio: e.target.value } as User)} />
        <label className="text-sm">Daily goal (minutes)
          <input className="input" type="number" value={form.dailyGoalMin} onChange={(e) => setForm({ ...form, dailyGoalMin: Number(e.target.value) } as User)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.autoplayNext} onChange={(e) => setForm({ ...form, autoplayNext: e.target.checked } as User)} />
          Autoplay next lecture
        </label>
        <label className="text-sm">Default playback speed
          <select className="input" value={form.playbackSpeed} onChange={(e) => setForm({ ...form, playbackSpeed: Number(e.target.value) } as User)}>
            {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((s) => <option key={s} value={s}>{s}x</option>)}
          </select>
        </label>
        <button className="btn">Save settings</button>
      </form>
      <form className="grid gap-3" onSubmit={async (e) => {
        e.preventDefault();
        await api.post("/auth/change-password", pw);
        toast("Password changed");
      }}>
        <h2 className="font-semibold">Change password</h2>
        <input className="input" type="password" placeholder="Current" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        <input className="input" type="password" placeholder="New" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
        <button className="btn">Update password</button>
      </form>
      <form className="grid gap-3" onSubmit={async (e) => {
        e.preventDefault();
        await api.post("/catalog/feedback", fb);
        setFb({ subject: "", message: "" });
        toast("Feedback sent");
      }}>
        <h2 className="font-semibold">Report a problem</h2>
        <input className="input" placeholder="Subject" value={fb.subject} onChange={(e) => setFb({ ...fb, subject: e.target.value })} />
        <textarea className="input" placeholder="What went wrong?" value={fb.message} onChange={(e) => setFb({ ...fb, message: e.target.value })} />
        <button className="btn">Send</button>
      </form>
    </div>
  );
}

export function NotFoundPage() {
  return <ErrorState message="This page does not exist." />;
}

function Skeleton() {
  return <div className="grid gap-4">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div>;
}
function Empty({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">{text}</div>;
}
function ErrorState({ message }: { message: string }) {
  return <div className="rounded-2xl bg-rose-50 p-6 text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{message}</div>;
}
