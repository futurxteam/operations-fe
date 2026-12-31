import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import Login from './Login';
import AdminDashboard from './admin/AdminDashboard';
import EmployeeDashboard from './employee/EmployeeDashboard';
import ReviewerDashboard from './reviewer/ReviewerDashboard';
import MeetingsView from './components/MeetingsView';
import MeetingDetailView from './components/MeetingDetailView';
import TasksView from './components/TasksView';
import EisenhowerView from './components/EisenhowerView';
import EmployeesView from './components/EmployeesView';
import AttendanceView from './components/AttendanceView';
import MyAttendanceView from './components/MyAttendanceView';
import MyWorkLeaveView from './components/MyWorkLeaveView';
import LeaveApprovalsView from './components/LeaveApprovalsView';
import PayrollView from './components/PayrollView';
import PayrollDetailView from './components/PayrollDetailView';
import DepartmentsView from './components/DepartmentsView';
import HandoverView from './components/HandoverView';
import ReportsView from './components/ReportsView';
import SettingsAuditView from './components/SettingsAuditView';
import SettingsView from './components/SettingsView';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading PDCA...</div>;
  if (!user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="my-portal" element={<EmployeeDashboard />} />
            <Route path="my-work-leave" element={<MyWorkLeaveView />} />
            <Route path="my-work-leave/attendance" element={<MyAttendanceView />} />
            <Route path="my-attendance" element={<MyAttendanceView />} />
            <Route path="leave-approvals" element={<LeaveApprovalsView />} />
            <Route path="meetings" element={<MeetingsView />} />
            <Route path="meetings/:id" element={<MeetingDetailView />} />
            <Route path="tasks" element={<TasksView />} />
            <Route path="eisenhower" element={<EisenhowerView />} />
            <Route path="reviews" element={<ReviewerDashboard />} />
            <Route path="employees" element={<EmployeesView />} />
            <Route path="attendance" element={<AttendanceView />} />
            <Route path="payroll" element={<PayrollView />} />
            <Route path="payroll/:userId" element={<PayrollDetailView />} />
            <Route path="departments" element={<DepartmentsView />} />
            <Route path="handover" element={<HandoverView />} />
            <Route path="reports" element={<ReportsView />} />
            <Route path="roles-audit" element={<SettingsAuditView />} />
            <Route path="settings" element={<SettingsView />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
