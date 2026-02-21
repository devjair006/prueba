import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { DarkModeToggle } from "./DarkModeToggle";

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const canManageClients = user?.role === "ADMIN" || user?.role === "PROJECT_MANAGER";
  const canManageTeam = user?.role === "ADMIN";

  const navItems = [
    { to: "/", label: "Dashboard" },
    { to: "/projects", label: "Projects" },
    ...(canManageTeam ? [{ to: "/team", label: "Team" }] : []),
    ...(canManageClients ? [{ to: "/clients", label: "Clients" }] : []),
    { to: "/notifications", label: "Notifications" },
    { to: "/client", label: "Client Portal" }
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <span className="brand-tag">B2B SaaS</span>
          <h1>Project Control</h1>
          <p>Delivery visibility, scope governance and client approvals.</p>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const isActive =
              item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to);

            return (
              <Link
                key={item.to}
                to={item.to}
                className={isActive ? "nav-item active" : "nav-item"}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <DarkModeToggle />
          <button
            className="button danger"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h2>{user?.fullName}</h2>
            <p>
              {user?.role}
              {user?.client?.name ? ` · ${user.client.name}` : ""}
            </p>
          </div>
        </header>

        <div className="content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
