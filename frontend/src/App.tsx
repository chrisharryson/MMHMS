import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { WelcomePage } from "@/pages/welcome";
import { LivePage } from "@/pages/live";
import { UploadPage } from "@/pages/upload";
import { DashboardPage } from "@/pages/dashboard";
import { SessionsPage } from "@/pages/sessions";
import { ReportsPage } from "@/pages/reports";
import { SettingsPage } from "@/pages/settings";
import { LoginPage } from "@/pages/login";
import { getUsername } from "@/lib/user";

function RequireUser() {
  const [ready, setReady] = useState(false);
  const [name, setName] = useState<string>("");

  useEffect(() => {
    setName(getUsername());
    setReady(true);
  }, []);

  if (!ready) return null;
  if (!name) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireUser />}>
        <Route element={<AppShell />}>
              <Route path="/" element={<Navigate to="/welcome" replace />} />
              <Route path="/welcome" element={<WelcomePage />} />
              <Route path="/live" element={<LivePage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/sessions" element={<SessionsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
