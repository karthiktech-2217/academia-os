import { Navigate, Route, Routes } from 'react-router-dom';
import { useStore } from './store';
import { DataProvider } from './data';
import { PageSkeleton } from './components/ui';
import Layout from './components/Layout';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Academics from './pages/Academics';
import Attendance from './pages/Attendance';
import Timetable from './pages/Timetable';
import Assignments from './pages/Assignments';
import Examinations from './pages/Examinations';
import Subjects from './pages/Subjects';
import Analytics from './pages/Analytics';
import ComingSoon from './pages/ComingSoon';

export default function App() {
  const { user, authReady } = useStore();
  if (!authReady) return <div className="p-8"><PageSkeleton /></div>;
  if (!user) return <Login />;

  return (
    <DataProvider>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="academics" element={<Academics />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="timetable" element={<Timetable />} />
        <Route path="assignments" element={<Assignments />} />
        <Route path="examinations" element={<Examinations />} />
        <Route path="subjects" element={<Subjects />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="library" element={<ComingSoon title="Digital Library" description="Books, reservations and borrowing history" features={['Book availability tracking', 'Book reservation', 'Borrowing history', 'Digital reading resources']} />} />
        <Route path="placement" element={<ComingSoon title="Placement Hub" description="Career development and placement preparation" features={['Resume builder and analysis', 'Skill assessment', 'Coding and aptitude trackers', 'Interview schedules and application tracking']} />} />
        <Route path="campus" element={<ComingSoon title="Campus Life" description="Events, clubs, announcements and services" features={['College events and registration', 'Clubs and societies', 'Hostel and transport information', 'Grievance and feedback management']} />} />
        <Route path="messages" element={<ComingSoon title="Messages" description="Student-faculty and group messaging" features={['Direct messages', 'Class group discussions', 'File sharing', 'Real-time updates via Socket.IO']} />} />
        <Route path="notifications" element={<ComingSoon title="Notifications" description="Alerts, reminders and announcements" features={['Deadline reminders', 'Absence and shortage alerts', 'Email and push notifications', 'Notification preferences']} />} />
        <Route path="profile" element={<ComingSoon title="My Profile" description="Personal details, security and login history" features={['Profile editing', 'Two-factor authentication', 'Login history and devices', 'Password recovery']} />} />
        <Route path="settings" element={<ComingSoon title="Settings" description="Preferences and system configuration" features={['Dashboard widget layout', 'Notification preferences', 'Privacy controls', 'Data export']} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </DataProvider>
  );
}
