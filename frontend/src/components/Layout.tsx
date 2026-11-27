import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  Bookmark,
  Heart,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  Upload,
  UserRound,
  Users,
  Video,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../auth";

export function Shell() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  const studentNav = [
    { to: "/", label: "Home", icon: Home },
    { to: "/subjects", label: "Subjects", icon: LayoutDashboard },
    { to: "/courses", label: "Courses", icon: Video },
    { to: "/progress", label: "Progress", icon: Bookmark },
    { to: "/favourites", label: "Favourites", icon: Heart },
    { to: "/history", label: "History", icon: History },
    { to: "/announcements", label: "Announcements", icon: Bell },
    { to: "/profile", label: "Profile", icon: UserRound },
  ];
  const adminNav = [
    { to: "/admin", label: "Overview", icon: LayoutDashboard },
    { to: "/admin/videos", label: "Library", icon: Video },
    { to: "/admin/upload", label: "Upload", icon: Upload },
    { to: "/admin/taxonomy", label: "Curriculum", icon: Bookmark },
    { to: "/admin/students", label: "Students", icon: Users },
    { to: "/admin/analytics", label: "Analytics", icon: Search },
  ];
  const nav = user?.role === "ADMIN" ? [...adminNav, { to: "/", label: "Student view", icon: Home }] : studentNav;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <button className="rounded-lg p-2 md:hidden" onClick={() => setOpen((v) => !v)} aria-label="Toggle menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <NavLink to="/" className="font-semibold tracking-tight">
            Study<span className="text-blue-600">Platform</span>
          </NavLink>
          <form
            className="ml-auto hidden flex-1 max-w-xl md:flex"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/search?q=${encodeURIComponent(q)}`);
            }}
          >
            <label className="sr-only" htmlFor="global-search">
              Search lectures
            </label>
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="global-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search courses, subjects, lectures..."
                className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </form>
          <button
            className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => setDark((d) => !d)}
            aria-label="Toggle theme"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <span className="hidden text-sm text-slate-500 md:inline">{user?.name}</span>
          <button
            className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => logout().then(() => navigate("/login"))}
            aria-label="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl">
        <aside
          className={`${open ? "block" : "hidden"} w-full border-r border-slate-200 bg-white p-4 md:block md:w-60 dark:border-slate-800 dark:bg-slate-950`}
        >
          <nav className="grid gap-1">
            {nav.map((item) => (
              <NavLink
                key={item.to + item.label}
                to={item.to}
                end={item.to === "/" || item.to === "/admin"}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${
                    isActive
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`
                }
              >
                <item.icon size={16} />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="min-h-[calc(100vh-57px)] flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
