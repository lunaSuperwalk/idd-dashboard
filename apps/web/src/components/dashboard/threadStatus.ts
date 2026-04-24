import type { SidebarThreadSummary } from "../../types";

export type ThreadDashboardStatus =
  | "blocked-approval"
  | "blocked-reply"
  | "working"
  | "done"
  | "idle";

const STATUS_TONE: Record<ThreadDashboardStatus, string> = {
  "blocked-approval": "bg-red-500",
  "blocked-reply": "bg-red-500",
  working: "bg-amber-500",
  done: "bg-emerald-500",
  idle: "bg-slate-400",
};

const STATUS_LABEL: Record<ThreadDashboardStatus, string> = {
  "blocked-approval": "Blocked — approval / tool input needed",
  "blocked-reply": "Waiting for your reply",
  working: "Working — AI generating",
  done: "Done — session ended",
  idle: "Idle",
};

export function deriveThreadDashboardStatus(
  thread: Pick<
    SidebarThreadSummary,
    "hasPendingApprovals" | "hasPendingUserInput" | "session" | "latestTurn"
  >,
): ThreadDashboardStatus {
  const orchestrationStatus = thread.session?.orchestrationStatus;

  // AI is actively generating — strongest signal first.
  if (orchestrationStatus === "running" || orchestrationStatus === "starting") return "working";

  // Explicit structured blockers from the provider (pending approval or tool input).
  if (thread.hasPendingApprovals || thread.hasPendingUserInput) return "blocked-approval";

  // Session was deliberately ended.
  if (orchestrationStatus === "stopped" || orchestrationStatus === "interrupted") {
    return "done";
  }

  // Idle/ready after at least one turn → assistant is waiting on the user's next
  // message. Conceptually "blocked on user reply" per the dashboard spec.
  if (orchestrationStatus === "idle" || orchestrationStatus === "ready") {
    return thread.latestTurn ? "blocked-reply" : "idle";
  }

  return "idle";
}

/**
 * Coarse status (3 buckets) used for aggregating card-level urgency like the
 * red border: both flavours of "blocked" roll up to one bucket.
 */
export function isBlocked(status: ThreadDashboardStatus): boolean {
  return status === "blocked-approval" || status === "blocked-reply";
}

export function threadStatusColorClass(status: ThreadDashboardStatus): string {
  return STATUS_TONE[status];
}

export function threadStatusLabel(status: ThreadDashboardStatus): string {
  return STATUS_LABEL[status];
}
