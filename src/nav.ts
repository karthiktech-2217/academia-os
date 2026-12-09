import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, GraduationCap, BookMarked, CalendarCheck, CalendarDays, ClipboardList,
  FileText, LineChart, Library, Briefcase, School, MessageSquare, Bell, User, Settings,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/academics', label: 'My Academics', icon: GraduationCap },
  { to: '/subjects', label: 'My Subjects', icon: BookMarked },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/timetable', label: 'Timetable', icon: CalendarDays },
  { to: '/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/examinations', label: 'Examinations', icon: FileText },
  { to: '/analytics', label: 'Learning Analytics', icon: LineChart },
  { to: '/library', label: 'Digital Library', icon: Library },
  { to: '/placement', label: 'Placement Hub', icon: Briefcase },
  { to: '/campus', label: 'Campus Life', icon: School },
  { to: '/messages', label: 'Messages', icon: MessageSquare },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/profile', label: 'My Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];
