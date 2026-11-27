import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useToast } from "../toast";

export function AdminHome() {
  const [data, setData] = useState<any>(null);
  const [ann, setAnn] = useState({ title: "", body: "" });
  const [list, setList] = useState<any>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const toast = useToast();
  const load = () => {
    api.get("/admin/analytics").then(setData);
    api.get("/admin/announcements").then(setList);
    api.get("/admin/feedback").then(setFeedback);
  };
  useEffect(load, []);
  if (!data) return <div className="skeleton h-40" />;
  const t = data.totals;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Admin dashboard</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(t).map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm capitalize text-slate-500">{k}</div>
            <div className="text-2xl font-semibold">{String(v)}</div>
          </div>
        ))}
      </div>
      <Link className="btn inline-flex" to="/admin/upload">Upload a lecture</Link>
      <div className="grid gap-6 lg:grid-cols-2">
        <form className="card-form" onSubmit={async (e) => {
          e.preventDefault();
          await api.post("/admin/announcements", ann);
          setAnn({ title: "", body: "" });
          toast("Announcement posted");
          load();
        }}>
          <h2 className="font-semibold">Post announcement</h2>
          <input className="input" placeholder="Title" value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} required />
          <textarea className="input" placeholder="Message" value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value })} required />
          <button className="btn">Publish</button>
          <ul className="space-y-2 text-sm">
            {list?.announcements?.map((a: any) => (
              <li key={a.id} className="flex justify-between gap-2">
                <span>{a.title}</span>
                <button type="button" className="text-rose-600" onClick={async () => { await api.del(`/admin/announcements/${a.id}`); load(); }}>Delete</button>
              </li>
            ))}
          </ul>
        </form>
        <div className="card-form">
          <h2 className="font-semibold">Student feedback</h2>
          {!feedback?.feedback?.length ? <p className="text-sm text-slate-500">No reports yet.</p> : feedback.feedback.map((f: any) => (
            <div key={f.id} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
              <div className="font-medium">{f.subject}</div>
              <p>{f.message}</p>
              <p className="text-xs text-slate-400">{f.user?.email}</p>
            </div>
          ))}
        </div>
      </div>
      {data.popular?.length ? (
        <div>
          <h2 className="mb-3 text-xl font-semibold">Most viewed</h2>
          <ul className="space-y-2 text-sm">
            {data.popular.map((v: any) => (
              <li key={v.id}><Link className="hover:text-blue-600" to={`/admin/videos/${v.id}`}>{v.title}</Link> · {v.viewCount} views</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function AdminAnalytics() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get("/admin/analytics").then(setData); }, []);
  if (!data) return <div className="skeleton h-40" />;
  const t = data.totals;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Analytics</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(t).map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm capitalize text-slate-500">{k}</div>
            <div className="text-2xl font-semibold">{String(v)}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-semibold">Most viewed</h2>
          <ul className="space-y-2 text-sm">
            {data.popular.map((v: any) => (
              <li key={v.id}><Link className="hover:text-blue-600" to={`/admin/videos/${v.id}`}>{v.title}</Link> · {v.viewCount} views</li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-semibold">Recent lectures</h2>
          <ul className="space-y-2 text-sm">
            {data.recentVideos.map((v: any) => (
              <li key={v.id}><Link className="hover:text-blue-600" to={`/admin/videos/${v.id}`}>{v.title}</Link> · {v.status}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function AdminStudents() {
  const [data, setData] = useState<any>(null);
  const [q, setQ] = useState("");
  const [pw, setPw] = useState<Record<string, string>>({});
  const toast = useToast();
  const load = () => api.get(`/admin/students?q=${encodeURIComponent(q)}`).then(setData);
  useEffect(() => { load(); }, [q]);
  if (!data) return <div className="skeleton h-40" />;
  return (
    <div>
      <h1 className="mb-4 text-3xl font-semibold">Students</h1>
      <input className="input mb-4 max-w-md" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-slate-200 dark:border-slate-800"><th className="p-3">Name</th><th>Email</th><th>Joined</th><th>Reset password</th><th></th></tr></thead>
          <tbody>
            {data.students.map((s: any) => (
              <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800">
                <td className="p-3">{s.name}</td>
                <td>{s.email}</td>
                <td>{new Date(s.createdAt).toLocaleDateString()}</td>
                <td className="p-3">
                  <form className="flex gap-2" onSubmit={async (e) => {
                    e.preventDefault();
                    if (!pw[s.id]) return;
                    await api.patch(`/admin/students/${s.id}`, { password: pw[s.id] });
                    toast("Password updated");
                    setPw((p) => ({ ...p, [s.id]: "" }));
                  }}>
                    <input className="input" type="password" placeholder="New password" value={pw[s.id] ?? ""} onChange={(e) => setPw((p) => ({ ...p, [s.id]: e.target.value }))} />
                    <button className="btn-secondary">Set</button>
                  </form>
                </td>
                <td>
                  <button className="text-rose-600" onClick={async () => {
                    if (!confirm("Delete this student?")) return;
                    await api.del(`/admin/students/${s.id}`);
                    toast("Deleted");
                    load();
                  }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminTaxonomy() {
  const [data, setData] = useState<any>(null);
  const [courses, setCourses] = useState<any>(null);
  const toast = useToast();
  const load = () => {
    api.get("/admin/subjects").then(setData);
    api.get("/admin/courses").then(setCourses);
  };
  useEffect(load, []);
  async function addCourse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.post("/admin/courses", { title: fd.get("title"), description: fd.get("description"), instructor: fd.get("instructor") });
    toast("Course created");
    load();
    e.currentTarget.reset();
  }
  async function addSubject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.post("/admin/subjects", {
      title: fd.get("title"), description: fd.get("description"), icon: fd.get("icon") || "BookOpen",
      color: fd.get("color") || "#2563eb", courseId: fd.get("courseId") || null,
    });
    toast("Subject created");
    load();
    e.currentTarget.reset();
  }
  async function addChapter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.post("/admin/chapters", { title: fd.get("title"), subjectId: fd.get("subjectId") });
    toast("Chapter created");
    load();
  }
  async function addTopic(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.post("/admin/topics", { title: fd.get("title"), chapterId: fd.get("chapterId") });
    toast("Topic created");
    load();
  }
  if (!data || !courses) return <div className="skeleton h-40" />;
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold">Curriculum</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <form className="card-form" onSubmit={addCourse}>
          <h2 className="font-semibold">New course</h2>
          <input name="title" className="input" placeholder="Title" required />
          <input name="instructor" className="input" placeholder="Instructor" />
          <textarea name="description" className="input" placeholder="Description" />
          <button className="btn">Create course</button>
        </form>
        <form className="card-form" onSubmit={addSubject}>
          <h2 className="font-semibold">New subject</h2>
          <input name="title" className="input" placeholder="Title" required />
          <select name="courseId" className="input">{courses.courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
          <input name="icon" className="input" placeholder="Icon name e.g. Database" />
          <input name="color" className="input" placeholder="#2563eb" />
          <textarea name="description" className="input" placeholder="Description" />
          <button className="btn">Create subject</button>
        </form>
        <form className="card-form" onSubmit={addChapter}>
          <h2 className="font-semibold">New chapter</h2>
          <select name="subjectId" className="input">{data.subjects.map((s: any) => <option key={s.id} value={s.id}>{s.title}</option>)}</select>
          <input name="title" className="input" placeholder="Chapter title" required />
          <button className="btn">Create chapter</button>
        </form>
        <form className="card-form" onSubmit={addTopic}>
          <h2 className="font-semibold">New topic</h2>
          <select name="chapterId" className="input">
            {data.subjects.flatMap((s: any) => s.chapters.map((c: any) => <option key={c.id} value={c.id}>{s.title} / {c.title}</option>))}
          </select>
          <input name="title" className="input" placeholder="Topic title" required />
          <button className="btn">Create topic</button>
        </form>
      </div>
      <div className="space-y-4">
        {courses.courses.map((c: any) => (
          <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{c.title}</h2>
              <button className="text-sm text-rose-600" onClick={async () => {
                if (!confirm("Delete this course?")) return;
                await api.del(`/admin/courses/${c.id}`);
                load();
              }}>Delete course</button>
            </div>
            {data.subjects.filter((s: any) => s.course?.id === c.id).map((s: any) => (
              <div key={s.id} className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex justify-between">
                  <span>{s.title}</span>
                  <button className="text-sm text-rose-600" onClick={async () => {
                    if (!confirm("Delete this subject?")) return;
                    await api.del(`/admin/subjects/${s.id}`);
                    load();
                  }}>Delete</button>
                </div>
                <ul className="mt-2 space-y-1 text-sm text-slate-500">
                  {s.chapters.map((ch: any) => (
                    <li key={ch.id} className="flex justify-between">
                      <span>{ch.title}{ch.topics?.length ? ` · ${ch.topics.map((t: any) => t.title).join(", ")}` : ""}</span>
                      <button className="text-rose-600" onClick={async () => {
                        if (!confirm("Delete this chapter?")) return;
                        await api.del(`/admin/chapters/${ch.id}`);
                        load();
                      }}>Delete</button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminVideos() {
  const [data, setData] = useState<any>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const toast = useToast();
  const load = () => api.get(`/admin/videos?q=${encodeURIComponent(q)}&status=${status}&page=${page}`).then(setData);
  useEffect(() => { load(); }, [q, status, page]);
  if (!data) return <div className="skeleton h-40" />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Video library</h1>
        <Link className="btn" to="/admin/upload">Upload</Link>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-md" placeholder="Search library" value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} />
        <select className="input w-40" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
        </select>
      </div>
      {selected.length ? (
        <div className="mb-3 flex gap-2">
          {["publish", "unpublish", "delete"].map((action) => (
            <button key={action} className="btn-secondary" onClick={async () => {
              if (action === "delete" && !confirm("Delete selected videos and their files?")) return;
              await api.post("/admin/videos/bulk", { ids: selected, action });
              setSelected([]);
              toast("Updated");
              load();
            }}>{action}</button>
          ))}
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-slate-200 dark:border-slate-800">
            <th className="p-3"></th><th>Title</th><th>Status</th><th>Visibility</th><th>Qualities</th><th></th>
          </tr></thead>
          <tbody>
            {data.videos.map((v: any) => (
              <tr key={v.id} className="border-b border-slate-100 dark:border-slate-800">
                <td className="p-3"><input type="checkbox" checked={selected.includes(v.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, v.id] : selected.filter((id) => id !== v.id))} /></td>
                <td>{v.title}</td>
                <td>{v.status}</td>
                <td>{v.visibility}</td>
                <td>{v.variants.map((x: any) => x.quality).join(", ") || "none"}</td>
                <td className="space-x-2 p-3">
                  <Link className="text-blue-600" to={`/admin/videos/${v.id}`}>Edit</Link>
                  <Link className="text-blue-600" to={`/watch/${v.id}`}>Preview</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
        <button className="btn-secondary" disabled={(data.page * data.pageSize) >= data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>
    </div>
  );
}

export function AdminUpload() {
  return <VideoEditor />;
}

export function AdminEdit() {
  const { id } = useParams();
  return <VideoEditor videoId={id} />;
}

function VideoEditor({ videoId }: { videoId?: string }) {
  const toast = useToast();
  const nav = useNavigate();
  const [meta, setMeta] = useState<any>({
    title: "", description: "", instructor: "", tags: "", keywords: "",
    visibility: "PUBLIC", status: "DRAFT", notesText: "",
  });
  const [taxonomy, setTax] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [drag, setDrag] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [video, setVideo] = useState<any>(null);
  const abort = useMemo(() => ({ id: "" as string }), []);

  useEffect(() => {
    api.get("/admin/subjects").then(setTax);
    if (videoId) api.get(`/admin/videos/${videoId}`).then((d) => {
      setVideo(d.video);
      setMeta({ ...d.video, scheduledAt: d.video.scheduledAt ? d.video.scheduledAt.slice(0, 16) : "" });
    });
  }, [videoId]);

  async function uploadChunks(currentId?: string) {
    if (!file) return currentId;
    if (file.size === 0) throw new Error("The selected video file is empty.");
    if (file.size > 2048 * 1024 * 1024) throw new Error("File exceeds the 2048 MB limit.");
    const allowed = [".mp4", ".webm", ".ogg", ".mov", ".mkv"];
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!allowed.includes(ext)) throw new Error("Unsupported video format. Choose MP4, WebM, OGG, MOV or MKV.");

    // If a previous attempt stopped mid-transfer, clean it up before starting a fresh resumable job.
    if (abort.id && status !== "Upload complete") {
      try { await api.post(`/admin/uploads/${abort.id}/cancel`); } catch { /* the old job may already have expired */ }
      abort.id = "";
    }
    setProgress(0);
    setStatus("Preparing upload…");
    const init = await api.post<{ uploadId: string; chunkSize: number }>("/admin/uploads/init", {
      fileName: file.name, mimeType: file.type || "video/mp4", totalSize: file.size, videoId: currentId, quality: "source",
    });
    abort.id = init.uploadId;
    const chunkSize = init.chunkSize || 1024 * 1024;
    let offset = 0;
    let index = 0;
    while (offset < file.size) {
      const blob = file.slice(offset, Math.min(offset + chunkSize, file.size));
      setStatus(`Uploading video… ${Math.round((offset / file.size) * 100)}%`);
      let uploaded = false;
      let lastError: unknown;
      for (let attempt = 1; attempt <= 3 && !uploaded; attempt++) {
        try {
          await api.putRaw(`/admin/uploads/${init.uploadId}/chunk`, blob, {
            "Content-Type": "application/octet-stream",
            "x-chunk-index": String(index),
          });
          uploaded = true;
        } catch (error) {
          lastError = error;
          if (attempt < 3) {
            setStatus(`Connection interrupted; retrying part ${index + 1} (${attempt}/3)…`);
            await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
          }
        }
      }
      if (!uploaded) throw lastError instanceof Error ? lastError : new Error(`Could not upload part ${index + 1}. Please retry.`);
      offset += blob.size;
      index += 1;
      setProgress(Math.round((offset / file.size) * 100));
    }
    setStatus("Finishing upload and saving video…");
    const done = await api.post<{ video: any }>(`/admin/uploads/${init.uploadId}/complete`);
    setVideo(done.video);
    setStatus("Upload complete");
    abort.id = "";
    setProgress(100);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    return done.video.id as string;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (isUploading) return;
    setIsUploading(true);
    const hasVideoFile = Boolean(file);
    try {
      let id = videoId || video?.id;
      const payload = { ...meta, scheduledAt: meta.scheduledAt ? new Date(meta.scheduledAt).toISOString() : null };
      if (!id) {
        const created = await api.post<{ video: any }>("/admin/videos", payload);
        id = created.video.id;
        // Keep the draft ID so retrying an interrupted upload updates this video instead of creating duplicates.
        setVideo(created.video);
      } else {
        await api.patch(`/admin/videos/${id}`, payload);
      }
      id = await uploadChunks(id);
      toast(hasVideoFile ? "Video saved successfully" : "Lecture details saved");
      if (id) nav(`/admin/videos/${id}`);
    } catch (err) {
      const message = (err as Error).message || "Upload failed. Please try again.";
      setStatus(message);
      toast(message, "err");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <form className="grid gap-6 lg:grid-cols-2" onSubmit={onSubmit}>
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold">{videoId ? "Edit lecture" : "Upload lecture"}</h1>
        <input className="input" placeholder="Title" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} required />
        <textarea className="input min-h-28" placeholder="Description" value={meta.description ?? ""} onChange={(e) => setMeta({ ...meta, description: e.target.value })} />
        <input className="input" placeholder="Instructor" value={meta.instructor ?? ""} onChange={(e) => setMeta({ ...meta, instructor: e.target.value })} />
        <input className="input" placeholder="Tags" value={meta.tags ?? ""} onChange={(e) => setMeta({ ...meta, tags: e.target.value })} />
        <input className="input" placeholder="Keywords" value={meta.keywords ?? ""} onChange={(e) => setMeta({ ...meta, keywords: e.target.value })} />
        <textarea className="input" placeholder="Lecture notes shown to students" value={meta.notesText ?? ""} onChange={(e) => setMeta({ ...meta, notesText: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <select className="input" value={meta.visibility} onChange={(e) => setMeta({ ...meta, visibility: e.target.value })}>
            <option>PUBLIC</option><option>PRIVATE</option><option>UNLISTED</option>
          </select>
          <select className="input" value={meta.status} onChange={(e) => setMeta({ ...meta, status: e.target.value })}>
            <option>DRAFT</option><option>PUBLISHED</option>
          </select>
        </div>
        <label className="text-sm">Scheduled publish
          <input className="input" type="datetime-local" value={meta.scheduledAt ?? ""} onChange={(e) => setMeta({ ...meta, scheduledAt: e.target.value })} />
        </label>
        {taxonomy ? (
          <>
            <select className="input" value={meta.courseId ?? ""} onChange={(e) => setMeta({ ...meta, courseId: e.target.value })}>
              <option value="">Course</option>
              {[...new Map(taxonomy.subjects.filter((s: any) => s.course).map((s: any) => [s.course.id, s.course])).values()].map((c: any) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <select className="input" value={meta.subjectId ?? ""} onChange={(e) => setMeta({ ...meta, subjectId: e.target.value, chapterId: "", topicId: "" })}>
              <option value="">Subject</option>
              {taxonomy.subjects.map((s: any) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <select className="input" value={meta.chapterId ?? ""} onChange={(e) => setMeta({ ...meta, chapterId: e.target.value, topicId: "" })}>
              <option value="">Chapter</option>
              {taxonomy.subjects.filter((s: any) => !meta.subjectId || s.id === meta.subjectId).flatMap((s: any) => s.chapters.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>))}
            </select>
            <select className="input" value={meta.topicId ?? ""} onChange={(e) => setMeta({ ...meta, topicId: e.target.value })}>
              <option value="">Topic</option>
              {taxonomy.subjects.flatMap((s: any) => s.chapters.filter((c: any) => !meta.chapterId || c.id === meta.chapterId).flatMap((c: any) => (c.topics ?? []).map((t: any) => <option key={t.id} value={t.id}>{t.title}</option>)))}
            </select>
          </>
        ) : null}
        <button className="btn disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isUploading}>{isUploading ? "Saving / uploading…" : file ? "Save lecture and upload video" : "Save lecture"}</button>
      </div>
      <div className="space-y-4">
        <div
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${drag ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : "border-slate-300 dark:border-slate-700"}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault(); setDrag(false);
            const selected = e.dataTransfer.files?.[0];
            if (selected) { setFile(selected); setProgress(0); setStatus("Ready to upload"); }
          }}
        >
          <input
            ref={fileInputRef}
            className="hidden"
            type="file"
            accept="video/mp4,video/webm,video/ogg,video/quicktime,video/x-matroska,.mp4,.webm,.ogg,.mov,.mkv"
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              if (selected) { setFile(selected); setProgress(0); setStatus("Ready to upload"); }
            }}
          />
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <button
              type="button"
              className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-300 bg-white text-3xl font-light text-slate-700 shadow-sm transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              aria-label="Add video file"
              title="Select a video file"
            >+</button>
            <div>
              <p className="font-semibold">Add a video lecture</p>
              <p className="mt-1 text-sm text-slate-500">Click + to select a file from your computer, or drag and drop it here.</p>
              <p className="mt-1 text-xs text-slate-500">MP4, WebM, OGG, MOV or MKV · Maximum 2048 MB</p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
              Select file from computer
            </button>
          </div>
          {file ? (
            <div className="mx-auto mt-5 flex max-w-xl items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-left dark:border-blue-900 dark:bg-blue-950/30">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-xl text-blue-700 dark:bg-slate-900">▶</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(1)} MB · Ready to upload</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => { setFile(null); setProgress(0); setStatus(""); if (fileInputRef.current) fileInputRef.current.value = ""; }} disabled={isUploading}>Remove</button>
            </div>
          ) : null}
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-3 rounded-full bg-blue-600 transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
        <p role="status" aria-live="polite" className="text-sm text-slate-500">{status || (progress ? `${progress}% uploaded` : "Choose a video file to begin.")}</p>
        {abort.id ? (
          <button type="button" className="btn-secondary" onClick={async () => {
            await api.post(`/admin/uploads/${abort.id}/cancel`);
            abort.id = "";
            setStatus("Upload cancelled. You can select the file and try again.");
          }}>Cancel upload</button>
        ) : null}
        {status && status !== "Upload complete" && file ? (
          <button type="button" className="btn-secondary" onClick={() => onSubmit({ preventDefault() {} } as FormEvent)}>Retry save / upload</button>
        ) : null}
        {videoId ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <h2 className="font-semibold">Thumbnail, captions, extra qualities</h2>
            <p className="text-xs text-slate-500">
              Quality options in the player only list files you upload. Transcoding is not automatic in this local version.
              Upload another MP4 as 720p or 1080p using the extra-quality field.
            </p>
            <label className="text-sm">Thumbnail
              <input type="file" accept="image/*" onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f || !videoId) return;
                const fd = new FormData(); fd.append("file", f);
                await api.post(`/admin/videos/${videoId}/thumbnail`, fd);
                toast("Thumbnail saved");
              }} />
            </label>
            <label className="text-sm">Subtitle (.srt / .vtt)
              <input type="file" accept=".srt,.vtt" onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f || !videoId) return;
                const fd = new FormData(); fd.append("file", f); fd.append("language", "en"); fd.append("label", "English");
                await api.post(`/admin/videos/${videoId}/subtitles`, fd);
                toast("Subtitle uploaded");
              }} />
            </label>
            <label className="text-sm">Study file
              <input type="file" onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f || !videoId) return;
                const fd = new FormData(); fd.append("file", f); fd.append("title", f.name);
                await api.post(`/admin/videos/${videoId}/materials`, fd);
                toast("Material uploaded");
              }} />
            </label>
            {video?.variants?.length ? <p className="text-xs">Files: {video.variants.map((x: any) => x.quality).join(", ")}</p> : null}
            {video?.subtitles?.map((s: any) => (
              <div key={s.id} className="flex justify-between text-sm">
                <span>{s.label} ({s.language})</span>
                <button type="button" className="text-rose-600" onClick={async () => { await api.del(`/admin/subtitles/${s.id}`); toast("Caption removed"); }}>Remove</button>
              </div>
            ))}
            {video?.materials?.map((m: any) => (
              <div key={m.id} className="flex justify-between text-sm">
                <span>{m.title}</span>
                <button type="button" className="text-rose-600" onClick={async () => { await api.del(`/admin/materials/${m.id}`); toast("File removed"); }}>Remove</button>
              </div>
            ))}
            <QualityUpload videoId={videoId} />
            <QuizEditor videoId={videoId} />
            <label className="text-sm">Grant private access (student email)
              <PrivateAccess videoId={videoId} granted={video?.accessList} />
            </label>
            <button type="button" className="text-rose-600" onClick={async () => {
              if (!confirm("Delete this lecture and its files?")) return;
              await api.del(`/admin/videos/${videoId}`);
              nav("/admin/videos");
            }}>Delete lecture</button>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Save once to attach thumbnails, captions, extra qualities, and private access.</p>
        )}
      </div>
    </form>
  );
}

function QualityUpload({ videoId }: { videoId: string }) {
  const toast = useToast();
  const [quality, setQuality] = useState("720p");
  return (
    <div className="flex gap-2">
      <select className="input" value={quality} onChange={(e) => setQuality(e.target.value)}>
        {["144p", "240p", "360p", "480p", "720p", "1080p"].map((q) => <option key={q}>{q}</option>)}
      </select>
      <input type="file" accept="video/*" onChange={async (e) => {
        const file = e.target.files?.[0]; if (!file) return;
        const init = await api.post<{ uploadId: string }>("/admin/uploads/init", {
          fileName: file.name, mimeType: file.type || "video/mp4", totalSize: file.size, videoId, quality,
        });
        const chunkSize = 1024 * 1024;
        let offset = 0, index = 0;
        while (offset < file.size) {
          const blob = file.slice(offset, offset + chunkSize);
          await api.putRaw(`/admin/uploads/${init.uploadId}/chunk`, blob, {
            "Content-Type": "application/octet-stream",
            "x-chunk-index": String(index),
          });
          offset += blob.size; index += 1;
        }
        await api.post(`/admin/uploads/${init.uploadId}/complete`);
        toast(`${quality} uploaded`);
      }} />
    </div>
  );
}

function PrivateAccess({ videoId, granted }: { videoId: string; granted?: { user: { id: string; email: string; name: string } }[] }) {
  const [email, setEmail] = useState("");
  const toast = useToast();
  return (
    <div className="mt-1 space-y-2">
      <div className="flex gap-2">
        <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@study.local" />
        <button type="button" className="btn-secondary" onClick={async () => {
          await api.post(`/admin/videos/${videoId}/access`, { email });
          toast("Access granted");
        }}>Allow</button>
      </div>
      {granted?.map((row) => (
        <div key={row.user.id} className="flex justify-between text-xs">
          <span>{row.user.email}</span>
          <button type="button" className="text-rose-600" onClick={async () => {
            await api.del(`/admin/videos/${videoId}/access/${row.user.id}`);
            toast("Access revoked");
          }}>Revoke</button>
        </div>
      ))}
    </div>
  );
}

function QuizEditor({ videoId }: { videoId: string }) {
  const toast = useToast();
  const [title, setTitle] = useState("Practice quiz");
  const [questions, setQuestions] = useState([{ prompt: "", options: ["", "", "", ""], answer: 0 }]);
  useEffect(() => {
    api.get(`/admin/videos/${videoId}/quiz`).then((d) => {
      if (!d.quiz) return;
      setTitle(d.quiz.title);
      setQuestions(d.quiz.questions.map((q: any) => ({ prompt: q.prompt, options: q.options, answer: q.answer })));
    });
  }, [videoId]);
  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
      <h3 className="font-semibold">Practice quiz</h3>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      {questions.map((q, i) => (
        <div key={i} className="space-y-1 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
          <input className="input" placeholder={`Question ${i + 1}`} value={q.prompt} onChange={(e) => setQuestions((qs) => qs.map((x, idx) => idx === i ? { ...x, prompt: e.target.value } : x))} />
          {q.options.map((opt, oi) => (
            <label key={oi} className="flex items-center gap-2">
              <input type="radio" name={`ans-${i}`} checked={q.answer === oi} onChange={() => setQuestions((qs) => qs.map((x, idx) => idx === i ? { ...x, answer: oi } : x))} />
              <input className="input" value={opt} onChange={(e) => setQuestions((qs) => qs.map((x, idx) => idx === i ? { ...x, options: x.options.map((o, oidx) => oidx === oi ? e.target.value : o) } : x))} />
            </label>
          ))}
        </div>
      ))}
      <button type="button" className="btn-secondary" onClick={() => setQuestions((q) => [...q, { prompt: "", options: ["", "", "", ""], answer: 0 }])}>Add question</button>
      <button type="button" className="btn" onClick={async () => {
        await api.put(`/admin/videos/${videoId}/quiz`, { title, questions });
        toast("Quiz saved");
      }}>Save quiz</button>
    </div>
  );
}
