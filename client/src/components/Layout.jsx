import { Activity, BookOpen, GitBranch, LayoutDashboard, LogOut, Server, ShieldAlert } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/dependencies', label: 'Dependencies', icon: GitBranch },
  { to: '/runbooks', label: 'Runbooks', icon: BookOpen },
  { to: '/changes', label: 'Changes & Impact', icon: Activity }
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <ShieldAlert size={24} color="#60a5fa" />
          <div>
            <div className="brand-title">OpsAtlas</div>
            <div className="brand-sub">Dependency &amp; Runbook Intel</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <strong>{user?.name}</strong>
            <span>{user?.email}</span>
            <div style={{ marginTop: 4, textTransform: 'uppercase', fontSize: '0.7rem', color: '#94a3b8' }}>
              {user?.role}
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <span className="muted">
            Internal Engineering Operations Portal &bull; Directed edge: <strong>Source depends on Target</strong>
          </span>
          <span className="badge badge-blue">MERN MVP</span>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
