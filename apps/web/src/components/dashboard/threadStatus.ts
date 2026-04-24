import type { SidebarThreadSummary } from "../../types";

export type ThreadDashboardStatus = "blocked" | "working" | "done" | "idle";

const STATUS_TONE: Record<ThreadDashboardStatus, string> = {
  blocked: "bg-red-500",
  working: "bg-amber-500",
  done: "bg-emerald-500",
  idle: "bg-slate-400",
};

const STATUS_LABEL: Record<ThreadDashboardStatus, string> = {
  blocked: "Blocked — awaiting input",
  working: "Working",
  done: "Done",
  idle: "Idle",
};

export function deriveThreadDashboardStatus(
  thread: Pick<
    SidebarThreadSummary,
    "hasPendingApprovals" | "hasPendingUserInput" | "session" | "latestTurn"
  >,
): ThreadDashboardStatus {
  if (thread.hasPendingApprovals || thread.hasPendingUserInput) return "blocked";
  const orchestrationStatus = thread.session?.orchestrationStatus;
  if (orchestrationStatus === "running" || orchestrationStatus === "starting") return "working";
  if (orchestrationStatus === "idle" || orchestrationStatus === "ready") {
    return thread.latestTurn ? "done" : "idle";
  }
  if (orchestrationStatus === "stopped" || orchestrationStatus === "interrupted") return "idle";
  return "idle";
}

export function threadStatusColorClass(status: ThreadDashboardStatus): string {
  return STATUS_TONE[status];
}

export function threadStatusLabel(status: ThreadDashboardStatus): string {
  return STATUS_LABEL[status];
}
