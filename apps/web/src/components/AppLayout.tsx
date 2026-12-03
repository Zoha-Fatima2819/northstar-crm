import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { initials } from "../lib/format";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: "▦" },
  { to: "/companies", label: "Companies", icon: "▣" },
  { to: "/contacts", label: "Contacts", icon: "◉" },
  { to: "/deals", label: "Deals", icon: "◈" },
  { to: "/activities", label: "Activities", icon: "✓" },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">◆</span>
          Northstar CRM
        </div>

        <nav className="nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </NavLink>
          ))}

          {user?.role === "admin" && (
            <NavLink
              to="/team"
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              <span className="nav-icon" aria-hidden="true">
                ♟
              </span>
              Team
            </NavLink>
          )}

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            <span className="nav-icon" aria-hidden="true">
              ⚙
            </span>
            Settings
          </NavLink>
        </nav>

        {user && (
          <div className="sidebar-user">
            <div className="avatar">{initials(user.name)}</div>
            <div className="sidebar-user-meta">
              <strong>{user.name}</strong>
              <span>{user.role === "admin" ? "Administrator" : "Member"}</span>
            </div>
            <button
              type="button"
              className="icon-button logout"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
            >
              ⏻
            </button>
          </div>
        )}
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
