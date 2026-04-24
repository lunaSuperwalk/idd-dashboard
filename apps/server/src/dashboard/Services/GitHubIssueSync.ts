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

  readonly subscribe: () => Stream.Stream<DashboardIssueStreamEvent, DashboardError>;
}

export class GitHubIssueSync extends Context.Service<GitHubIssueSync, GitHubIssueSyncShape>()(
  "t3/dashboard/Services/GitHubIssueSync",
) {}
