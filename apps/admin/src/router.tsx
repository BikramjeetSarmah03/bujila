import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { AdminLoginCard } from "@/features/auth/admin-login-card";
import { PipelinePage } from "@/features/pipeline/pipeline-page";
import { ReportsPage } from "@/features/reports/reports-page";
import { ReviewQueuePage } from "@/features/review/review-queue-page";
import { UsagePage } from "@/features/usage/usage-page";
import {
  useAdminOverview,
  useAdminSession,
  useSignOutAdmin,
} from "@/hooks/use-admin-queries";
import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Flag,
  LogOut,
  Sparkles,
  Users,
} from "lucide-react";

function RootLayout() {
  const sessionQuery = useAdminSession();
  const user = sessionQuery.data?.user ?? null;
  const overviewQuery = useAdminOverview(Boolean(user));
  const signOutMutation = useSignOutAdmin();

  if (sessionQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[var(--bujila-muted)] font-bold">
        Loading Bujila Admin Portal...
      </div>
    );
  }

  if (!user) {
    return <AdminLoginCard />;
  }

  const stats = overviewQuery.data?.stats;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bujila-outer-bg)] text-[var(--bujila-text)]">
      <header className="bg-white border-b-2 border-[var(--bujila-track)] px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/bujila-logo.png"
            alt="Bujila logo"
            className="h-10 w-10 rounded-[14px] object-cover border-2 border-[var(--bujila-track)]"
          />
          <div>
            <h1 className="font-chalk text-lg text-[var(--bujila-text)] leading-tight">
              Bujila Content Review Portal
            </h1>
            <p className="text-xs font-semibold text-[var(--bujila-muted)]">
              TanStack Router + Query + Table • Bujila Design System
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm font-bold text-[var(--bujila-muted)]">
            {user.email}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => signOutMutation.mutate()}
          >
            <LogOut className="w-4 h-4" /> Sign out
          </Button>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <StatCard
              icon={
                <BookOpen className="w-4 h-4 text-[var(--bujila-primary)]" />
              }
              label="Total Episodes"
              value={stats.totalEpisodes}
            />
            <StatCard
              icon={
                <CheckCircle2 className="w-4 h-4 text-[var(--bujila-success)]" />
              }
              label="Approved"
              value={stats.approvedEpisodes}
            />
            <StatCard
              icon={
                <AlertTriangle className="w-4 h-4 text-[var(--bujila-yellow-edge)]" />
              }
              label="Pending Review"
              value={stats.pendingReviewEpisodes}
            />
            <StatCard
              icon={<Flag className="w-4 h-4 text-[var(--bujila-danger)]" />}
              label="Open Reports"
              value={stats.openReports}
            />
            <StatCard
              icon={<Users className="w-4 h-4 text-[var(--bujila-sky)]" />}
              label="Learners"
              value={stats.totalLearners}
            />
            <StatCard
              icon={
                <Sparkles className="w-4 h-4 text-[var(--bujila-primary)]" />
              }
              label="Completions"
              value={stats.completedEpisodes}
            />
          </div>
        )}

        <nav className="flex gap-2 border-b-2 border-[var(--bujila-track)]">
          <Link
            to="/"
            activeProps={{
              className:
                "border-[var(--bujila-primary)] text-[var(--bujila-primary)]",
            }}
            inactiveProps={{
              className:
                "border-transparent text-[var(--bujila-muted)] hover:text-[var(--bujila-text)]",
            }}
            className="px-4 py-2.5 text-sm font-extrabold border-b-4 transition"
          >
            Content Review Queue
          </Link>
          <Link
            to="/pipeline"
            activeProps={{
              className:
                "border-[var(--bujila-primary)] text-[var(--bujila-primary)]",
            }}
            inactiveProps={{
              className:
                "border-transparent text-[var(--bujila-muted)] hover:text-[var(--bujila-text)]",
            }}
            className="px-4 py-2.5 text-sm font-extrabold border-b-4 transition"
          >
            AI Episode Pipeline
          </Link>
          <Link
            to="/reports"
            activeProps={{
              className:
                "border-[var(--bujila-primary)] text-[var(--bujila-primary)]",
            }}
            inactiveProps={{
              className:
                "border-transparent text-[var(--bujila-muted)] hover:text-[var(--bujila-text)]",
            }}
            className="px-4 py-2.5 text-sm font-extrabold border-b-4 transition"
          >
            Mistake Reports ({stats?.openReports ?? 0})
          </Link>
          <Link
            to="/usage"
            activeProps={{
              className:
                "border-[var(--bujila-primary)] text-[var(--bujila-primary)]",
            }}
            inactiveProps={{
              className:
                "border-transparent text-[var(--bujila-muted)] hover:text-[var(--bujila-text)]",
            }}
            className="px-4 py-2.5 text-sm font-extrabold border-b-4 transition"
          >
            Tokens & Usage
          </Link>
        </nav>

        <Outlet />
      </main>
    </div>
  );
}

const rootRoute = createRootRoute({ component: RootLayout });
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: ReviewQueuePage,
});
const pipelineRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/pipeline",
  component: PipelinePage,
});
const reportsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reports",
  component: ReportsPage,
});
const usageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/usage",
  component: UsagePage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  pipelineRoute,
  reportsRoute,
  usageRoute,
]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
