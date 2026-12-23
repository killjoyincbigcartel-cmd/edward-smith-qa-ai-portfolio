import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Layout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <NavLink className="brand" to="/tasks">
          Task Manager
        </NavLink>

        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/tasks">My Tasks</NavLink>
          <NavLink to="/tasks/new">New Task</NavLink>
          <NavLink to="/profile">Profile</NavLink>
          <button className="button button-quiet nav-logout" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="main-content">
        <Outlet />
      </main>

      <footer className="site-footer">
        <p>Task Manager</p>
      </footer>
    </div>
  );
}
