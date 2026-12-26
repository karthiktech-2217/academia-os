import type { LucideIcon } from 'lucide-react';
import { LayoutDashboard, GraduationCap, CalendarCheck, CalendarDays, ClipboardList, FileText, Bot, LineChart, BookOpen, Bell, Settings, Briefcase, School, Building2 } from 'lucide-react';
export interface NavItem { to: string; label: string; icon: LucideIcon }
export const NAV: NavItem[] = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/academics', label: 'My Academics', icon: GraduationCap },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/timetable', label: 'Timetable', icon: CalendarDays },
  { to: '/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/examinations', label: 'Examinations', icon: FileText },
  { to: '/planner', label: 'Study Planner', icon: BookOpen },
  { to: '/copilot', label: 'AI Study Copilot & Library', icon: Bot },
  { to: '/analytics', label: 'Learning Analytics', icon: LineChart },
  { to: '/placement', label: 'Placement Tracker', icon: Briefcase },
  { to: '/campus', label: 'Campus Activities', icon: School },
  { to: '/department', label: 'Department', icon: Building2 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Student Settings', icon: Settings },
];
