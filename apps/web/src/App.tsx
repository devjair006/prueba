import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useAuth } from "./lib/auth";
import { ClientPortalPage } from "./pages/ClientPortalPage";
import { ClientsPage } from "./pages/ClientsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ProjectBoardPage } from "./pages/ProjectBoardPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { PublicProjectPage } from "./pages/PublicProjectPage";
import { PublicTaskPage } from "./pages/PublicTaskPage";
import { UsersPage } from "./pages/UsersPage";

function RootRedirect() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === "CLIENT") {
    return <Navigate to="/client" replace />;
  }

  return <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      
      <Route path="/login" element={<LoginPage />} />
      <Route path="/share/task/:token" element={<PublicTaskPage />} />
      <Route path="/share/project/:token" element={<PublicProjectPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:projectId/board" element={<ProjectBoardPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="team" element={<UsersPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="client" element={<ClientPortalPage />} />
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
