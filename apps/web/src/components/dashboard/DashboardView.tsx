import { useCallback, useEffect, useMemo, useState } from "react";
import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { useShallow } from "zustand/react/shallow";
import { RefreshCwIcon } from "lucide-react";
import {
  type GitHubIssue,
  GITHUB_ISSUE_STATUSES,
  type GitHubIssueStatus,
  type ThreadId,
} from "@t3tools/contracts";

import { getPrimaryEnvironmentConnection } from "../../environments/runtime";
import { useDashboardStore } from "../../dashboardStore";
import { selectSidebarThreadsAcrossEnvironments, useStore } from "../../store";
import { toastManager } from "../ui/toast";
import { Button } from "../ui/button";
import { StatusColumn } from "./StatusColumn";
import { UnmappedThreadsPanel } from "./UnmappedThreadsPanel";

const STATUS_COLUMNS: ReadonlyArray<{
  readonly status: GitHubIssueStatus;
  readonly title: string;
}> = [
  { status: "todo", title: "Todo" },
  { status: "in-progress", title: "In Progress" },
  { status: "in-review", title: "In Review" },
  { status: "done", title: "Done" },
];

function parseDraggableId(raw: string): { kind: string; value: string } | null {
  const idx = raw.indexOf(":");
  if (idx < 0) return null;
  return { kind: raw.slice(0, idx), value: raw.slice(idx + 1) };
}

function parseIssueRef(value: string): { repo: string; number: number } | null {
  const hash = value.lastIndexOf("#");
  if (hash < 0) return null;
  const number = Number.parseInt(value.slice(hash + 1), 10);
  if (!Number.isFinite(number)) return null;
  return { repo: value.slice(0, hash), number };
}

function groupIssuesByStatus(
  issues: ReadonlyArray<GitHubIssue>,
): Record<GitHubIssueStatus, GitHubIssue[]> {
  const grouped: Record<GitHubIssueStatus, GitHubIssue[]> = {
    todo: [],
    "in-progress": [],
    "in-review": [],
    done: [],
    unknown: [],
  };
  for (const issue of issues) {
    grouped[issue.status].push(issue);
  }
  for (const status of GITHUB_ISSUE_STATUSES) {
    grouped[status].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  return grouped;
}

export function DashboardView() {
  const issues = useDashboardStore((state) => state.issues);
  const lastRefreshedAt = useDashboardStore((state) => state.lastRefreshedAt);
  const setSnapshot = useDashboardStore((state) => state.setSnapshot);
  const upsertIssue = useDashboardStore((state) => state.upsertIssue);
  const removeIssue = useDashboardStore((state) => state.removeIssue);
  const sidebarThreads = useStore(useShallow(selectSidebarThreadsAcrossEnvironments));
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const client = getPrimaryEnvironmentConnection().client;
    const unsubscribe = client.dashboard.subscribeIssues((event) => {
      if (event.kind === "snapshot") {
        setSnapshot(event.snapshot.issues, event.snapshot.updatedAt);
      } else if (event.kind === "issue-upserted") {
        upsertIssue(event.issue);
      } else if (event.kind === "issue-removed") {
        removeIssue({
          repositoryNameWithOwner: event.repositoryNameWithOwner,
          issueNumber: event.issueNumber,
        });
      }
    });
    return () => {
      unsubscribe();
    };
  }, [setSnapshot, upsertIssue, removeIssue]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const client = getPrimaryEnvironmentConnection().client;
      const result = await client.dashboard.refreshIssues({});
      if (result.refreshedProjectIds.length === 0) {
        toastManager.add({
          type: "warning",
          title: "No GitHub projects found",
          description:
            "None of the registered projects resolve to a github.com/owner/repo remote. Check the server log for details.",
        });
      } else {
        toastManager.add({
          type: "success",
          title: "GitHub issues refreshed",
          description: `${result.issueCount} issue${result.issueCount === 1 ? "" : "s"} across ${result.refreshedProjectIds.length} project${result.refreshedProjectIds.length === 1 ? "" : "s"}.`,
        });
      }
    } catch (error) {
      toastManager.add({
        type: "error",
        title: "Failed to refresh GitHub issues",
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const issuesByStatus = useMemo(() => groupIssuesByStatus(issues), [issues]);

  const threadsById = useMemo(() => {
    const map = new Map<ThreadId, (typeof sidebarThreads)[number]>();
    for (const thread of sidebarThreads) {
      if (thread.archivedAt) continue;
      map.set(thread.id, thread);
    }
    return map;
  }, [sidebarThreads]);

  const linkedThreadIdSet = useMemo(() => {
    const set = new Set<ThreadId>();
    for (const issue of issues) {
      for (const id of issue.linkedThreadIds) {
        set.add(id);
      }
    }
    return set;
  }, [issues]);

  const unmappedThreads = useMemo(
    () =>
      sidebarThreads.filter((thread) => !thread.archivedAt && !linkedThreadIdSet.has(thread.id)),
    [sidebarThreads, linkedThreadIdSet],
  );

  const handleUnlinkThread = useCallback(async (threadId: ThreadId) => {
    const client = getPrimaryEnvironmentConnection().client;
    try {
      await client.dashboard.unlinkThread({ threadId });
    } catch (error) {
      toastManager.add({
        type: "error",
        title: "Failed to unlink session",
        description: error instanceof Error ? error.message : String(error),
      });
    }
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over) return;
      const activeParsed = parseDraggableId(String(active.id));
      const overParsed = parseDraggableId(String(over.id));
      if (!activeParsed || !overParsed) return;

      // Case 1: issue → column (change status)
      if (activeParsed.kind === "issue" && overParsed.kind === "column") {
        const targetStatus = overParsed.value as GitHubIssueStatus;
        if (
          targetStatus !== "todo" &&
          targetStatus !== "in-progress" &&
          targetStatus !== "in-review" &&
          targetStatus !== "done"
        ) {
          return;
        }
        const ref = parseIssueRef(activeParsed.value);
        if (!ref) return;
        const issue = issues.find(
          (candidate) =>
            candidate.repositoryNameWithOwner === ref.repo && candidate.number === ref.number,
        );
        if (!issue) return;
        if (issue.status === targetStatus) return;

        const previous = issue;
        upsertIssue({ ...issue, status: targetStatus });
        try {
          const client = getPrimaryEnvironmentConnection().client;
          await client.dashboard.setIssueStatus({
            projectId: issue.projectId,
            issueRef: {
              repositoryNameWithOwner: issue.repositoryNameWithOwner,
              issueNumber: issue.number,
            },
            status: targetStatus,
          });
        } catch (error) {
          upsertIssue(previous);
          toastManager.add({
            type: "error",
            title: "Failed to update issue status",
            description: error instanceof Error ? error.message : String(error),
          });
        }
        return;
      }

      // Case 2: thread → issue drop zone (link)
      if (activeParsed.kind === "thread" && overParsed.kind === "issue-drop") {
        const ref = parseIssueRef(overParsed.value);
        if (!ref) return;
        const threadId = activeParsed.value as ThreadId;
        const issue = issues.find(
          (candidate) =>
            candidate.repositoryNameWithOwner === ref.repo && candidate.number === ref.number,
        );
        if (!issue) return;
        if (issue.linkedThreadIds.includes(threadId)) return;

        try {
          const client = getPrimaryEnvironmentConnection().client;
          await client.dashboard.linkThread({
            threadId,
            projectId: issue.projectId,
            issueRef: {
              repositoryNameWithOwner: issue.repositoryNameWithOwner,
              issueNumber: issue.number,
            },
          });
        } catch (error) {
          toastManager.add({
            type: "error",
            title: "Failed to link session to issue",
            description: error instanceof Error ? error.message : String(error),
          });
        }
      }
    },
    [issues, upsertIssue],
  );

  const hasIssues = issues.length > 0;

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col bg-background">
      <div className="flex items-center justify-between border-b border-border/60 px-6 py-3">
        <div>
          <h1 className="text-sm font-semibold text-foreground">Dashboard</h1>
          <p className="text-xs text-muted-foreground">
            GitHub issues authored by you (@me). Drag a card between columns to change its status
            label. Drag an unmapped session onto an issue card to link.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastRefreshedAt ? (
            <span className="text-[11px] text-muted-foreground/70">
              Updated {new Date(lastRefreshedAt).toLocaleTimeString()}
            </span>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="gap-1.5"
          >
            <RefreshCwIcon className={"size-3.5 " + (isRefreshing ? "animate-spin" : "")} />
            Refresh
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-4">
        {hasIssues ? (
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <div className="flex h-full gap-3">
              <UnmappedThreadsPanel threads={unmappedThreads} />
              {STATUS_COLUMNS.map(({ status, title }) => (
                <StatusColumn
                  key={status}
                  status={status}
                  title={title}
                  issues={issuesByStatus[status]}
                  threadsById={threadsById}
                  onUnlinkThread={handleUnlinkThread}
                />
              ))}
            </div>
          </DndContext>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div className="text-sm text-muted-foreground">No GitHub issues cached yet.</div>
            <div className="max-w-sm text-xs text-muted-foreground/70">
              Press <strong>Refresh</strong> to fetch issues you authored (
              <code>gh issue list --author @me --state open</code>) for each project with a GitHub
              remote.
            </div>
            <Button size="sm" onClick={() => void handleRefresh()} disabled={isRefreshing}>
              <RefreshCwIcon
                className={"mr-1.5 size-3.5 " + (isRefreshing ? "animate-spin" : "")}
              />
              Refresh now
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
