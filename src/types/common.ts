import type { LucideIcon } from 'lucide-react';

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export type ModuleStageStatus = 'ready' | 'pending-stage-2' | 'pending-stage-3' | 'pending-stage-4' | 'pending-stage-5';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  section: 'core' | 'intelligence' | 'system';
  stageTag?: string;
}

export interface ModuleRoadmapSpec {
  title: string;
  route: string;
  stageLabel: string;
  summary: string;
  plannedCapabilities: string[];
  requiredPrerequisites: string[];
}
