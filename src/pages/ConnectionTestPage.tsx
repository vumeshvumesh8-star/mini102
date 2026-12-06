import { AuthLayout } from '@/components/layout';
import { SupabaseConnectionCard } from '@/components/system/SupabaseConnectionCard';

export function ConnectionTestPage() {
  return (
    <AuthLayout
      title="Supabase Connection & Setup Diagnostics"
      subtitle="Verify your Supabase Project URL, Anon Key, Auth service, and 17-table PostgreSQL RLS schema."
      maxWidth="lg"
    >
      <SupabaseConnectionCard />
    </AuthLayout>
  );
}
