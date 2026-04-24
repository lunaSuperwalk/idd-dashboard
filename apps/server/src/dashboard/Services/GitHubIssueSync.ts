import { Context } from "effect";
import type { Effect, Stream } from "effect";
import type {
  DashboardError,
  DashboardIssueStreamEvent,
  DashboardRefreshIssuesResult,
  GitHubIssue,
  GitHubIssueRef,
  GitHubIssueStatus,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts";

export interface GitHubIssueSyncShape {
  readonly refresh: (input: {
    readonly projectId?: ProjectId | undefined;
  }) => Effect.Effect<DashboardRefreshIssuesResult, DashboardError>;

  readonly setIssueStatus: (input: {
    readonly projectId: ProjectId;
    readonly issueRef: GitHubIssueRef;
    readonly status: GitHubIssueStatus;
  }) => Effect.Effect<GitHubIssue, DashboardError>;

  readonly linkThread: (input: {
    readonly threadId: ThreadId;
    readonly projectId: ProjectId;
    readonly issueRef: GitHubIssueRef;
  }) => Effect.Effect<GitHubIssue, DashboardError>;

  readonly unlinkThread: (input: {
    readonly threadId: ThreadId;
  }) => Effect.Effect<GitHubIssue | null, DashboardError>;

  readonly subscribe: () => Stream.Stream<DashboardIssueStreamEvent, DashboardError>;
}

export class GitHubIssueSync extends Context.Service<GitHubIssueSync, GitHubIssueSyncShape>()(
  "t3/dashboard/Services/GitHubIssueSync",
) {}
