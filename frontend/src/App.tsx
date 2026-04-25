import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect } from "react";
import { Layout } from "./components/Layout";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import { DeckPage } from "./pages/DeckPage";
import { StudyPage } from "./pages/StudyPage";
import { CreatePage } from "./pages/CreatePage";
import { ExchangePage } from "./pages/ExchangePage";
import { Landing } from "./pages/Landing";
import { DictionaryPage } from "./pages/DictionaryPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SocialPage } from "./pages/SocialPage";
import { useAuth } from "./store/auth";
import { drainReviewQueue } from "./lib/offline";
import { api } from "./lib/api";

function Protected({ children }: { children: JSX.Element }) {
  const { user, ready, hasToken } = useAuth();
  if (!ready) return null;
  if (!user && !hasToken) return <Navigate to="/login" replace />;
  return children;
}

export function App() {
  const { init, user, ready } = useAuth();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    // Attempt to replay queued reviews whenever we (re)connect.
    const flush = async () => {
      if (!navigator.onLine) return;
      const items = await drainReviewQueue();
      for (const r of items) {
        try {
          await api.review(r.card_id, r.grade);
        } catch {
          /* swallow; next sync attempt will retry */
        }
      }
    };
    window.addEventListener("online", flush);
    void flush();
    return () => window.removeEventListener("online", flush);
  }, [user]);

  return (
    <Layout>
      <Routes>
        <Route path="/" element={ready ? (user ? <Home /> : <Landing />) : null} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/deck/:id"
          element={
            <Protected>
              <DeckPage />
            </Protected>
          }
        />
        <Route
          path="/study/:id"
          element={
            <Protected>
              <StudyPage />
            </Protected>
          }
        />
        <Route
          path="/create"
          element={
            <Protected>
              <CreatePage />
            </Protected>
          }
        />
        <Route path="/exchange" element={<ExchangePage />} />
        <Route path="/dictionary" element={<DictionaryPage />} />
        <Route
          path="/profile"
          element={
            <Protected>
              <ProfilePage />
            </Protected>
          }
        />
        <Route
          path="/social"
          element={
            <Protected>
              <SocialPage />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
