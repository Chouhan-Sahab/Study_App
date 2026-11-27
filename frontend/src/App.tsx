import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import { Shell } from "./components/Layout";
import { ForgotPage, LoginPage, RegisterPage } from "./pages/AuthPages";
import {
  AnnouncementsPage,
  CourseDetailPage,
  CoursesPage,
  FavouritesPage,
  HistoryPage,
  HomePage,
  NotFoundPage,
  ProfilePage,
  ProgressPage,
  SearchPage,
  SubjectDetailPage,
  SubjectsPage,
  WatchPage,
} from "./pages/StudentPages";
import {
  AdminAnalytics,
  AdminEdit,
  AdminHome,
  AdminStudents,
  AdminTaxonomy,
  AdminUpload,
  AdminVideos,
} from "./pages/AdminPages";

function Guard({ children, admin }: { children: React.ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== "ADMIN") return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot" element={<ForgotPage />} />
      <Route
        path="/"
        element={
          <Guard>
            <Shell />
          </Guard>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="subjects" element={<SubjectsPage />} />
        <Route path="subjects/:slug" element={<SubjectDetailPage />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="courses/:slug" element={<CourseDetailPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="watch/:id" element={<WatchPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="favourites" element={<FavouritesPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route
          path="admin"
          element={
            <Guard admin>
              <AdminHome />
            </Guard>
          }
        />
        <Route
          path="admin/videos"
          element={
            <Guard admin>
              <AdminVideos />
            </Guard>
          }
        />
        <Route
          path="admin/videos/:id"
          element={
            <Guard admin>
              <AdminEdit />
            </Guard>
          }
        />
        <Route
          path="admin/upload"
          element={
            <Guard admin>
              <AdminUpload />
            </Guard>
          }
        />
        <Route
          path="admin/taxonomy"
          element={
            <Guard admin>
              <AdminTaxonomy />
            </Guard>
          }
        />
        <Route
          path="admin/students"
          element={
            <Guard admin>
              <AdminStudents />
            </Guard>
          }
        />
        <Route
          path="admin/analytics"
          element={
            <Guard admin>
              <AdminAnalytics />
            </Guard>
          }
        />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
