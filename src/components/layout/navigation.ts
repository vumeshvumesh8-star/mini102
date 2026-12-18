import {
  Activity,
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import type { NavItem } from '@/types/common';

export const APP_NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    section: 'core',
  },
  {
    label: 'Financial Analytics',
    path: '/analytics',
    icon: BarChart3,
    section: 'core',
  },
  {
    label: 'Business Performance',
    path: '/performance',
    icon: Activity,
    section: 'core',
  },
  {
    label: 'Predictive Analytics',
    path: '/forecasting',
    icon: TrendingUp,
    section: 'intelligence',
  },
  {
    label: 'What-If Analysis',
    path: '/what-if',
    icon: SlidersHorizontal,
    section: 'intelligence',
  },
  {
    label: 'Reports',
    path: '/reports',
    icon: FileSpreadsheet,
    section: 'system',
  },
  {
    label: 'Calculation Docs',
    path: '/calculations',
    icon: BookOpen,
    section: 'system',
  },
  {
    label: 'Settings',
    path: '/settings',
    icon: Settings,
    section: 'system',
  },
  {
    label: 'History',
    path: '/history',
    icon: History,
    section: 'system',
  },
];

export const NAV_SECTION_LABELS: Record<NavItem['section'], string> = {
  core: 'Analytics Workspace',
  intelligence: 'Decision Intelligence',
  system: 'Reporting & System',
};
