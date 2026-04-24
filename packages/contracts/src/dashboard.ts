import { Schema } from "effect";

import { IsoDateTime, NonNegativeInt, PositiveInt, ProjectId, ThreadId } from "./baseSchemas.ts";

export const DASHBOARD_WS_METHODS = {
  subscribeIssues: "dashboard.subscribeIssues",
  refreshIssues: "dashboard.refreshIssues",
  setIssueStatus: "dashboard.setIssueStatus",
  linkThread: "dashboard.linkThread",
  unlinkThread: "dashboard.unlinkThread",
} as const;

export const GITHUB_ISSUE_STATUSES = ["todo", "in-progress", "in-review", "done"] as const;
export type GitHubIssueStatus = (typeof GITHUB_ISSUE_STATUSES)[number] | "unknown";

export const GitHubIssueStatus = Schema.Literals([...GITHUB_ISSUE_STATUSES, "unknown"]);

export const GITHUB_ISSUE_STATUS_LABELS: Record<Exclude<GitHubIssueStatus, "unknown">, string> = {
  todo: "status:todo",
  "in-progress": "status:in-progress",
  "in-review": "status:in-review",
  done: "status:done",
};

export const GITHUB_ISSUE_ALL_STATUS_LABELS = Object.values(GITHUB_ISSUE_STATUS_LABELS);

export function deriveGitHubIssueStatusFromLabels(
  labels: ReadonlyArray<string>,
): GitHubIssueStatus {
  for (const status of GITHUB_ISSUE_STATUSES) {
    if (labels.includes(GITHUB_ISSUE_STATUS_LABELS[status])) {
      return status;
    }
  }
  return "unknown";
}

export const GitHubIssueNumber = PositiveInt;
export type GitHubIssueNumber = typeof GitHubIssueNumber.Type;

export const GitHubIssueRef = Schema.Struct({
  repositoryNameWithOwner: Schema.String,
  issueNumber: GitHubIssueNumber,
});
export type GitHubIssueRef = typeof GitHubIssueRef.Type;

export const GitHubIssueState = Schema.Literals(["open", "closed"]);
export type GitHubIssueState = typeof GitHubIssueState.Type;

export const GitHubIssue = Schema.Struct({
  projectId: ProjectId,
  repositoryNameWithOwner: Schema.String,
  number: GitHubIssueNumber,
  title: Schema.String,
  state: GitHubIssueState,
  status: GitHubIssueStatus,
  url: Schema.String,
  authorLogin: Schema.NullOr(Schema.String),
  assigneeLogins: Schema.Array(Schema.String),
  labels: Schema.Array(Schema.String),
  updatedAt: IsoDateTime,
  cachedAt: IsoDateTime,
  linkedThreadIds: Schema.Array(ThreadId),
});
export type GitHubIssue = typeof GitHubIssue.Type;

export const DashboardIssueSnapshot = Schema.Struct({
  snapshotSequence: NonNegativeInt,
  issues: Schema.Array(GitHubIssue),
  updatedAt: IsoDateTime,
});
export type DashboardIssueSnapshot = typeof DashboardIssueSnapshot.Type;

export const DashboardIssueStreamEvent = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("snapshot"),
    snapshot: DashboardIssueSnapshot,
  }),
  Schema.Struct({
    kind: Schema.Literal("issue-upserted"),
    sequence: NonNegativeInt,
    issue: GitHubIssue,
  }),
  Schema.Struct({
    kind: Schema.Literal("issue-removed"),
    sequence: NonNegativeInt,
    projectId: ProjectId,
    repositoryNameWithOwner: Schema.String,
    issueNumber: GitHubIssueNumber,
  }),
]);
export type DashboardIssueStreamEvent = typeof DashboardIssueStreamEvent.Type;

export const DashboardSubscribeIssuesInput = Schema.Struct({});
export type DashboardSubscribeIssuesInput = typeof DashboardSubscribeIssuesInput.Type;

export const DashboardRefreshIssuesInput = Schema.Struct({
  projectId: Schema.optional(ProjectId),
});
export type DashboardRefreshIssuesInput = typeof DashboardRefreshIssuesInput.Type;

export const DashboardRefreshIssuesResult = Schema.Struct({
  refreshedProjectIds: Schema.Array(ProjectId),
  issueCount: NonNegativeInt,
});
export type DashboardRefreshIssuesResult = typeof DashboardRefreshIssuesResult.Type;

export const DashboardSetIssueStatusInput = Schema.Struct({
  projectId: ProjectId,
  issueRef: GitHubIssueRef,
  status: GitHubIssueStatus,
});
export type DashboardSetIssueStatusInput = typeof DashboardSetIssueStatusInput.Type;

export const DashboardSetIssueStatusResult = Schema.Struct({
  issue: GitHubIssue,
});
export type DashboardSetIssueStatusResult = typeof DashboardSetIssueStatusResult.Type;

export const DashboardLinkThreadInput = Schema.Struct({
  threadId: ThreadId,
  projectId: ProjectId,
  issueRef: GitHubIssueRef,
});
export type DashboardLinkThreadInput = typeof DashboardLinkThreadInput.Type;

export const DashboardLinkThreadResult = Schema.Struct({
  issue: GitHubIssue,
});
export type DashboardLinkThreadResult = typeof DashboardLinkThreadResult.Type;

export const DashboardUnlinkThreadInput = Schema.Struct({
  threadId: ThreadId,
});
export type DashboardUnlinkThreadInput = typeof DashboardUnlinkThreadInput.Type;

export const DashboardUnlinkThreadResult = Schema.Struct({
  previousIssue: Schema.NullOr(GitHubIssue),
});
export type DashboardUnlinkThreadResult = typeof DashboardUnlinkThreadResult.Type;

export class DashboardError extends Schema.TaggedErrorClass<DashboardError>()("DashboardError", {
  reason: Schema.Literals([
    "invalid-project",
    "invalid-issue",
    "invalid-thread",
    "not-a-github-repository",
    "github-cli-failed",
  ]),
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
}) {}
