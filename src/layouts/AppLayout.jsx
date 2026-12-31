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
  Clock,
  Wallet,
  ArrowLeftRight,
  FileBarChart,
  ShieldCheck,
  Bell,
  LogOut,
  Menu,
  X,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

export default function AppLayout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const closeMobile = () => setMobileMenuOpen(false);

  return (
    <div className="app-shell">
      {mobileMenuOpen && <div className="sidebar-backdrop" onClick={closeMobile} />}

      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <img src="/logo-white.png" alt="Futureace" style={{ height: 44, maxWidth: '100%', objectFit: 'contain', marginBottom: 8 }} />
            <div className="sidebar-logo">HRMS</div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-menu-btn"
            onClick={closeMobile}
            style={{ background: 'transparent', borderColor: 'rgba(255,255,255,0.2)', color: '#fff', padding: '4px 6px' }}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Workspace</div>
          <NavLink to="/" end onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={17} /> Dashboard
          </NavLink>
          <NavLink to="/my-portal" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CheckSquare size={17} /> My Task Portal
          </NavLink>
          {!(user?.isSystemAdmin || user?.scope === 'ORG' || hasPermission('organization.manage')) && (
            <NavLink to="/my-work-leave" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Clock size={17} /> My Work &amp; Leave
            </NavLink>
          )}
          <NavLink to="/meetings" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CalendarDays size={17} /> Meetings & PDCA
          </NavLink>
          <NavLink to="/tasks" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CheckSquare size={17} /> Action Plans & Tasks
          </NavLink>
          <NavLink to="/eisenhower" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Grid2x2 size={17} /> Eisenhower Matrix
          </NavLink>
          {hasPermission('task.verify') && (
            <NavLink to="/reviews" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ClipboardCheck size={17} /> Verification Queue
            </NavLink>
          )}

          {(hasPermission('employee.manage') || hasPermission('department.manage') || hasPermission('report.organization') || hasPermission('report.department') || user?.employeeType === 'HR') && (
            <div className="nav-section-label">Management</div>
          )}
          {(hasPermission('report.organization') || hasPermission('report.department')) && (
            <NavLink to="/reports" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <FileBarChart size={17} /> Reports & Exports
            </NavLink>
          )}
          {hasPermission('employee.manage') && (
            <NavLink to="/employees" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Users size={17} /> Employees
            </NavLink>
          )}
          {(hasPermission('employee.manage') || hasPermission('organization.manage')) && (
            <NavLink to="/attendance" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Clock size={17} /> Employee Attendance
            </NavLink>
          )}
          {(user?.isSystemAdmin || user?.scope === 'ORG' || hasPermission('organization.manage') || user?.employeeType === 'HR') && (
            <NavLink to="/leave-approvals" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ClipboardCheck size={17} /> Leave Approvals
            </NavLink>
          )}
          {(user?.isSystemAdmin || user?.scope === 'ORG' || hasPermission('organization.manage') || user?.employeeType === 'HR') && (
            <NavLink to="/payroll" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Wallet size={17} /> Payroll
            </NavLink>
          )}
          {hasPermission('department.manage') && (
            <NavLink to="/departments" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Building2 size={17} /> Departments
            </NavLink>
          )}
          {(hasPermission('employee.handover') || hasPermission('employee.manage')) && (
            <NavLink to="/handover" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ArrowLeftRight size={17} /> Employee Handover
            </NavLink>
          )}
          {(hasPermission('role.manage') || hasPermission('audit.view') || hasPermission('organization.manage')) && (
            <NavLink to="/roles-audit" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ShieldCheck size={17} /> Roles & Audit
            </NavLink>
          )}
          <div className="nav-section-label">Account</div>
          <NavLink to="/settings" onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Settings size={17} /> Settings
          </NavLink>
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title topbar-user">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            <span className="topbar-user-name">{user?.name}</span>
            <span className="badge badge-blue topbar-role-badge">{user?.roles?.[0]?.name || user?.scope}</span>
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowNotif((prev) => !prev)}
              style={{ position: 'relative' }}
              aria-label="Notifications"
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
              aria-label="Logout"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut size={15} /> <span className="logout-label">Logout</span>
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
