import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Layers } from 'lucide-react';
import type { ModuleRoadmapSpec } from '@/types/common';
import { Badge, AlertBanner } from './Feedback';
import { Button } from './Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './Card';

export interface ModuleDevelopmentStatusProps {
  spec: ModuleRoadmapSpec;
}

/**
 * Transparent status card for Stage 2-5 modules.
 * Ensures unfinished modules clearly state their stage and prerequisites
 * instead of displaying fabricated metrics or non-functional placeholder controls.
 */
export function ModuleDevelopmentStatus({ spec }: ModuleDevelopmentStatusProps) {
  return (
    <div className="space-y-6">
      <AlertBanner
        tone="info"
        title={`${spec.title} — Under Development (${spec.stageLabel})`}
        description="Stage 1 establishes the application shell, routing, design system, and environment diagnostics. Analytical calculations and database operations for this module will be enabled in the scheduled stage below."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Badge tone="brand">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {spec.stageLabel}
                </Badge>
                <Badge tone="neutral">{spec.route}</Badge>
              </div>
              <CardTitle>Planned Module Capabilities</CardTitle>
              <CardDescription>{spec.summary}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {spec.plannedCapabilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Badge tone="warning">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Prerequisites
                </Badge>
              </div>
              <CardTitle>Required Inputs & Dependencies</CardTitle>
              <CardDescription>
                This module never fabricates metrics or AI output without validated prerequisites.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <ul className="space-y-2 text-sm text-slate-700">
              {spec.requiredPrerequisites.map((req) => (
                <li key={req} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  {req}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link to="/dashboard">
                <Button variant="outline" size="sm">
                  Back to Dashboard
                </Button>
              </Link>
              <Link to="/settings">
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                  Check System Readiness
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
