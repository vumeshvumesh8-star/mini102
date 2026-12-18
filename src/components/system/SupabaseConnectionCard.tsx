import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Database, LogIn, RefreshCw, XCircle } from 'lucide-react';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import {
  runSupabaseConnectionTest,
  type SupabaseConnectionReport,
} from '@/services/supabaseService';

export function SupabaseConnectionCard() {
  const [report, setReport] = useState<SupabaseConnectionReport | null>(null);
  const [isTesting, setIsTesting] = useState(true);

  const handleRunTest = useCallback(async () => {
    setIsTesting(true);
    const result = await runSupabaseConnectionTest();
    setReport(result);
    setIsTesting(false);
  }, []);

  useEffect(() => {
    let active = true;
    runSupabaseConnectionTest().then((result) => {
      if (!active) return;
      setReport(result);
      setIsTesting(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const statusTone =
    report?.overallStatus === 'connected_ready'
      ? 'success'
      : report?.overallStatus === 'connected_unauthenticated'
        ? 'success'
        : report?.overallStatus === 'not_configured' || report?.overallStatus === 'schema_missing'
          ? 'warning'
          : 'danger';

  const statusLabel =
    report?.overallStatus === 'connected_ready'
      ? 'Connected (Signed In)'
      : report?.overallStatus === 'connected_unauthenticated'
        ? 'Connected (Sign In to Sync)'
        : report?.overallStatus.replace(/_/g, ' ');

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--bi-brand-primary)]" />
              Supabase Connection Test
            </CardTitle>
            {report && (
              <Badge tone={statusTone}>
                {statusLabel}
              </Badge>
            )}
          </div>
          <CardDescription>
            Verifies environment configuration, Auth service reachability, and PostgreSQL RLS schema.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          isLoading={isTesting}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void handleRunTest()}
        >
          Run Test
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {report && (
          <>
            <AlertBanner
              tone={
                report.overallStatus === 'connected_ready'
                  ? 'success'
                  : report.overallStatus === 'connected_unauthenticated'
                    ? 'info'
                    : report.overallStatus === 'error'
                      ? 'error'
                      : 'warning'
              }
              title={
                report.overallStatus === 'not_configured'
                  ? 'Supabase Setup Required'
                  : report.overallStatus === 'connected_unauthenticated'
                    ? 'Supabase Connected — Sign In to Access Private Workspace Data'
                    : 'Connection Diagnostic Summary'
              }
              description={report.summary}
              action={
                report.overallStatus === 'connected_unauthenticated' ? (
                  <Link to="/login">
                    <Button variant="primary" size="sm" leftIcon={<LogIn className="h-3.5 w-3.5" />}>
                      Sign In
                    </Button>
                  </Link>
                ) : undefined
              }
            />

            <ul className="space-y-2">
              {report.checks.map((chk) => (
                <li
                  key={chk.name}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-start gap-2">
                    {chk.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">{chk.name}</p>
                      <p className="mt-0.5 text-slate-600">{chk.detail}</p>
                    </div>
                  </div>
                  <Badge tone={chk.passed ? 'success' : 'warning'}>
                    {chk.passed ? 'Pass' : 'Action Needed'}
                  </Badge>
                </li>
              ))}
            </ul>

            {report.overallStatus === 'not_configured' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">Quick Setup Steps:</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>Copy <code>.env.example</code> to <code>.env</code> in the project root.</li>
                  <li>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> from Supabase Project Settings → API.</li>
                  <li>Run <code>supabase/migrations/001_initial_schema.sql</code> and <code>002_rls_policies.sql</code> in the Supabase SQL Editor.</li>
                  <li>Restart <code>npm run dev</code> and click <strong>Run Test</strong> above.</li>
                </ol>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
