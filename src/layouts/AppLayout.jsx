import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  Grid2x2,
  ClipboardCheck,
  Users,
  Building2,
  ArrowLeftRight,
  FileBarChart,
  ShieldCheck,
  Bell,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

export default function AppLayout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);

  async function loadNotifications() {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // ignore polling errors
    }
  }

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => clearInterval(timer);
  }, []);

  async function markAllRead() {
    await api.patch('/notifications/read-all');
    loadNotifications();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <img src="/logo-white.png" alt="Futureace" style={{ height: 28, objectFit: 'contain', marginBottom: 6 }} />
          <div className="sidebar-logo">PDCA</div>
          <div className="sidebar-sub">Organizational Intelligence</div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Workspace</div>
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={17} /> Dashboard
          </NavLink>
          <NavLink to="/my-portal" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CheckSquare size={17} /> My Task Portal
          </NavLink>
          <NavLink to="/meetings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CalendarDays size={17} /> Meetings & PDCA
          </NavLink>
          <NavLink to="/tasks" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CheckSquare size={17} /> Action Plans & Tasks
          </NavLink>
          <NavLink to="/eisenhower" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Grid2x2 size={17} /> Eisenhower Matrix
          </NavLink>
          {hasPermission('task.verify') && (
            <NavLink to="/reviews" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ClipboardCheck size={17} /> Verification Queue
            </NavLink>
          )}

          {(hasPermission('employee.manage') || hasPermission('department.manage') || hasPermission('report.organization') || hasPermission('report.department')) && (
            <div className="nav-section-label">Management</div>
          )}
          {(hasPermission('report.organization') || hasPermission('report.department')) && (
            <NavLink to="/reports" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <FileBarChart size={17} /> Reports & Exports
            </NavLink>
          )}
          {hasPermission('employee.manage') && (
            <NavLink to="/employees" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Users size={17} /> Employees
            </NavLink>
          )}
          {hasPermission('department.manage') && (
            <NavLink to="/departments" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Building2 size={17} /> Departments
            </NavLink>
          )}
          {(hasPermission('employee.handover') || hasPermission('employee.manage')) && (
            <NavLink to="/handover" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ArrowLeftRight size={17} /> Employee Handover
            </NavLink>
          )}
          {(hasPermission('role.manage') || hasPermission('audit.view') || hasPermission('organization.manage')) && (
            <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ShieldCheck size={17} /> Roles & Audit
            </NavLink>
          )}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            {user?.name} <span className="badge badge-blue" style={{ marginLeft: 8 }}>{user?.roles?.[0]?.name || user?.scope}</span>
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowNotif((prev) => !prev)}
              style={{ position: 'relative' }}
            >
              <Bell size={16} />
              {unreadCount > 0 && <span className="badge badge-red">{unreadCount}</span>}
            </button>

            {showNotif && (
              <div className="notification-dropdown">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <strong>Notifications</strong>
                  <button className="btn btn-secondary btn-sm" onClick={markAllRead}>Mark all read</button>
                </div>
                {notifications.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No notifications yet.</p>
                ) : (
                  notifications.slice(0, 12).map((n) => (
                    <div
                      key={n._id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: n.isRead ? 'transparent' : 'var(--primary-soft)',
                        marginBottom: 6,
                        fontSize: '0.82rem',
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>{n.title}</div>
                      <div style={{ color: 'var(--text-secondary)' }}>{n.message}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
