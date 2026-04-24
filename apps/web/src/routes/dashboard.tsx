import { createFileRoute, redirect } from "@tanstack/react-router";

import { DashboardView } from "../components/dashboard/DashboardView";

function DashboardRouteView() {
  return <DashboardView />;
}

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async ({ context }) => {
    if (context.authGateState.status !== "authenticated") {
      throw redirect({ to: "/pair", replace: true });
    }
  },
  component: DashboardRouteView,
});
