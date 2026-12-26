import { Navigate, Route, Routes } from 'react-router-dom';
import { useStore } from './store';
import ClassSync from './components/ClassSync';
import { WorkspaceProvider, useWorkspace } from './workspace';
import Layout from './components/Layout';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Academics from './pages/Academics';
import Attendance from './pages/Attendance';
import Timetable from './pages/Timetable';
import Assignments from './pages/Assignments';
import Examinations from './pages/Examinations';
import Copilot from './pages/Copilot';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Planner from './pages/Planner';
import Notifications from './pages/Notifications';
import Activities from './pages/Activities';
import Department from './pages/Department';
import NoticeAlerts from './components/NoticeAlerts';
import CloudSync from './components/CloudSync';

function Home() {
  const { data } = useWorkspace();
  return data.preferences.defaultPage === '/' ? <Overview /> : <Navigate to={data.preferences.defaultPage} replace />;
}
function WorkspaceRoutes() {
  return <Routes>
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="overview" element={<Overview />} />
      <Route path="academics" element={<Academics />} />
      <Route path="semester-marks" element={<Navigate to="/academics" replace />} />
      <Route path="attendance" element={<Attendance />} />
      <Route path="timetable" element={<Timetable />} />
      <Route path="assignments" element={<Assignments />} />
      <Route path="examinations" element={<Examinations />} />
      <Route path="copilot" element={<Copilot />} />
      <Route path="library" element={<Navigate to="/copilot#study-library" replace />} />
      <Route path="analytics" element={<Analytics />} />
      <Route path="planner" element={<Planner />} />
      <Route path="placement" element={<Activities key="placement" kind="placement" />} />
      <Route path="campus" element={<Activities key="campus" kind="campus" />} />
      <Route path="notifications" element={<Notifications />} />
      <Route path="profile" element={<Navigate to="/settings" replace />} />
      <Route path="settings" element={<Settings />} />
      <Route path="department" element={<Department />} />
      <Route path="messages" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>;
}
export default function App() {
  const { user } = useStore();
  if (!user?.id || !localStorage.getItem('academia.token')) return <Login />;
  return <CloudSync key={user.id} email={user.email}><WorkspaceProvider email={user.email}><WorkspaceRoutes /><ClassSync /><NoticeAlerts /></WorkspaceProvider></CloudSync>;
}
