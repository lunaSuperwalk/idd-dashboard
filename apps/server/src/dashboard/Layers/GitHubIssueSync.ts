import { Effect, Layer, PubSub, Ref, Stream } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import {
  DashboardError,
  type DashboardIssueStreamEvent,
  type DashboardRefreshIssuesResult,
  deriveGitHubIssueStatusFromLabels,
  type GitHubIssue,
  GITHUB_ISSUE_ALL_STATUS_LABELS,
  GITHUB_ISSUE_STATUS_LABELS,
  type GitHubIssueStatus,
  type ProjectId,
} from "@t3tools/contracts";

import { GitHubCli, type GitHubIssueSummary } from "../../git/Services/GitHubCli.ts";
import { ProjectionSnapshotQuery } from "../../orchestration/Services/ProjectionSnapshotQuery.ts";
import { GitHubIssueSync, type GitHubIssueSyncShape } from "../Services/GitHubIssueSync.ts";

interface CacheRow {
  readonly project_id: string;
  readonly repository_name_with_owner: string;
  readonly issue_number: number;
  readonly title: string;
  readonly state: string;
  readonly status: string;
  readonly url: string;
  readonly author_login: string | null;
  readonly assignee_logins_json: string;
  readonly labels_json: string;
  readonly updated_at: string;
  readonly cached_at: string;
}

function parseRepositoryNameWithOwnerFromCanonicalKey(canonicalKey: string): string | null {
  const match = /^github\.com\/([^/\s]+\/[^/\s]+)$/i.exec(canonicalKey.trim());
  return match?.[1] ?? null;
}

function rowToIssue(row: CacheRow): GitHubIssue {
  const state: "open" | "closed" = row.state === "closed" ? "closed" : "open";
  let assigneeLogins: ReadonlyArray<string> = [];
  let labels: ReadonlyArray<string> = [];
  try {
    const parsed = JSON.parse(row.assignee_logins_json);
    if (Array.isArray(parsed))
      assigneeLogins = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    assigneeLogins = [];
  }
  try {
    const parsed = JSON.parse(row.labels_json);
    if (Array.isArray(parsed)) labels = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    labels = [];
  }
  const status = row.status as GitHubIssueStatus;
  return {
    projectId: row.project_id as ProjectId,
    repositoryNameWithOwner: row.repository_name_with_owner,
    number: row.issue_number,
    title: row.title,
    state,
    status,
    url: row.url,
    authorLogin: row.author_login,
    assigneeLogins,
    labels,
    updatedAt: row.updated_at,
    cachedAt: row.cached_at,
  };
}

function summaryToIssue(
  projectId: ProjectId,
  repositoryNameWithOwner: string,
  summary: GitHubIssueSummary,
  cachedAt: string,
): GitHubIssue {
  return {
    projectId,
    repositoryNameWithOwner,
    number: summary.number,
    title: summary.title,
    state: summary.state,
    status: deriveGitHubIssueStatusFromLabels(summary.labels),
    url: summary.url,
    authorLogin: summary.authorLogin,
    assigneeLogins: summary.assigneeLogins,
    labels: summary.labels,
    updatedAt: summary.updatedAt,
    cachedAt,
  };
}

export const GitHubIssueSyncLive = Layer.effect(
  GitHubIssueSync,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const githubCli = yield* GitHubCli;
    const snapshots = yield* ProjectionSnapshotQuery;
    const pubsub = yield* Effect.acquireRelease(
      PubSub.unbounded<DashboardIssueStreamEvent>(),
      (p) => PubSub.shutdown(p),
    );
    const sequenceRef = yield* Ref.make(0);

    const nextSequence = Ref.updateAndGet(sequenceRef, (current) => current + 1);

    const loadAllCachedIssues = Effect.gen(function* () {
      const rows = yield* sql<CacheRow>`
        SELECT
          project_id, repository_name_with_owner, issue_number, title, state, status, url,
          author_login, assignee_logins_json, labels_json, updated_at, cached_at
        FROM github_issue_cache
      `;
      return rows.map(rowToIssue);
    });

    const upsertRow = (issue: GitHubIssue) =>
      sql`
        INSERT INTO github_issue_cache (
          project_id, repository_name_with_owner, issue_number, title, state, status, url,
          author_login, assignee_logins_json, labels_json, updated_at, cached_at
        ) VALUES (
          ${issue.projectId},
          ${issue.repositoryNameWithOwner},
          ${issue.number},
          ${issue.title},
          ${issue.state},
          ${issue.status},
          ${issue.url},
          ${issue.authorLogin},
          ${JSON.stringify(issue.assigneeLogins)},
          ${JSON.stringify(issue.labels)},
          ${issue.updatedAt},
          ${issue.cachedAt}
        )
        ON CONFLICT(project_id, repository_name_with_owner, issue_number) DO UPDATE SET
          title = excluded.title,
          state = excluded.state,
          status = excluded.status,
          url = excluded.url,
          author_login = excluded.author_login,
          assignee_logins_json = excluded.assignee_logins_json,
          labels_json = excluded.labels_json,
          updated_at = excluded.updated_at,
          cached_at = excluded.cached_at
      `;

    const deleteRow = (
      projectId: ProjectId,
      repositoryNameWithOwner: string,
      issueNumber: number,
    ) =>
      sql`
        DELETE FROM github_issue_cache
        WHERE project_id = ${projectId}
          AND repository_name_with_owner = ${repositoryNameWithOwner}
          AND issue_number = ${issueNumber}
      `;

    const listCachedByProject = (projectId: ProjectId, repositoryNameWithOwner: string) =>
      Effect.gen(function* () {
        const rows = yield* sql<CacheRow>`
          SELECT
            project_id, repository_name_with_owner, issue_number, title, state, status, url,
            author_login, assignee_logins_json, labels_json, updated_at, cached_at
          FROM github_issue_cache
          WHERE project_id = ${projectId} AND repository_name_with_owner = ${repositoryNameWithOwner}
        `;
        return rows.map(rowToIssue);
      });

    const refreshOneProject = (
      projectId: ProjectId,
      workspaceRoot: string,
      repositoryNameWithOwner: string,
    ) =>
      Effect.gen(function* () {
        const summaries = yield* githubCli
          .listAuthoredOpenIssues({
            cwd: workspaceRoot,
            repository: repositoryNameWithOwner,
          })
          .pipe(
            Effect.mapError(
              (cause) =>
                new DashboardError({
                  reason: "github-cli-failed",
                  message: `Failed to list GitHub issues for ${repositoryNameWithOwner}`,
                  cause,
                }),
            ),
          );
        yield* Effect.logInfo("dashboard.refresh: gh issue list returned", {
          repositoryNameWithOwner,
          count: summaries.length,
        });
        const cachedAt = new Date().toISOString();
        const nextIssues = summaries.map((summary) =>
          summaryToIssue(projectId, repositoryNameWithOwner, summary, cachedAt),
        );

        const previous = yield* listCachedByProject(projectId, repositoryNameWithOwner).pipe(
          Effect.mapError(
            (cause) =>
              new DashboardError({
                reason: "github-cli-failed",
                message: "Failed to read cached issues",
                cause,
              }),
          ),
        );
        const previousByNumber = new Map(previous.map((issue) => [issue.number, issue]));
        const nextByNumber = new Map(nextIssues.map((issue) => [issue.number, issue]));

        for (const issue of nextIssues) {
          yield* upsertRow(issue).pipe(
            Effect.mapError(
              (cause) =>
                new DashboardError({
                  reason: "github-cli-failed",
                  message: "Failed to upsert issue cache row",
                  cause,
                }),
            ),
          );
          const prev = previousByNumber.get(issue.number);
          if (!prev || JSON.stringify(prev) !== JSON.stringify(issue)) {
            const sequence = yield* nextSequence;
            yield* PubSub.publish(pubsub, {
              kind: "issue-upserted",
              sequence,
              issue,
            });
          }
        }

        for (const prev of previous) {
          if (!nextByNumber.has(prev.number)) {
            yield* deleteRow(projectId, repositoryNameWithOwner, prev.number).pipe(
              Effect.mapError(
                (cause) =>
                  new DashboardError({
                    reason: "github-cli-failed",
                    message: "Failed to delete issue cache row",
                    cause,
                  }),
              ),
            );
            const sequence = yield* nextSequence;
            yield* PubSub.publish(pubsub, {
              kind: "issue-removed",
              sequence,
              projectId,
              repositoryNameWithOwner,
              issueNumber: prev.number,
            });
          }
        }

        return nextIssues.length;
      });

    const resolveGitHubProjects = (projectIdFilter: ProjectId | undefined) =>
      Effect.gen(function* () {
        const shell = yield* snapshots.getShellSnapshot().pipe(
          Effect.mapError(
            (cause) =>
              new DashboardError({
                reason: "invalid-project",
                message: "Failed to load project snapshot",
                cause,
              }),
          ),
        );
        const resolved: Array<{
          readonly projectId: ProjectId;
          readonly workspaceRoot: string;
          readonly repositoryNameWithOwner: string;
        }> = [];
        for (const project of shell.projects) {
          if (projectIdFilter && project.id !== projectIdFilter) continue;
          const canonicalKey = project.repositoryIdentity?.canonicalKey ?? null;
          if (!canonicalKey) {
            yield* Effect.logInfo(
              "dashboard.refresh: skipping project without repositoryIdentity",
              {
                projectId: project.id,
                workspaceRoot: project.workspaceRoot,
              },
            );
            continue;
          }
          const repositoryNameWithOwner =
            parseRepositoryNameWithOwnerFromCanonicalKey(canonicalKey);
          if (!repositoryNameWithOwner) {
            yield* Effect.logInfo(
              "dashboard.refresh: skipping project whose canonicalKey is not a github.com/owner/repo",
              {
                projectId: project.id,
                canonicalKey,
              },
            );
            continue;
          }
          resolved.push({
            projectId: project.id,
            workspaceRoot: project.workspaceRoot,
            repositoryNameWithOwner,
          });
        }
        yield* Effect.logInfo("dashboard.refresh: resolved GitHub projects", {
          totalProjects: shell.projects.length,
          matchedProjects: resolved.length,
          matched: resolved.map((p) => ({
            projectId: p.projectId,
            repositoryNameWithOwner: p.repositoryNameWithOwner,
          })),
        });
        return resolved;
      });

    const refresh: GitHubIssueSyncShape["refresh"] = (input) =>
      Effect.gen(function* () {
        const projects = yield* resolveGitHubProjects(input.projectId);
        let total = 0;
        const refreshedProjectIds: ProjectId[] = [];
        for (const project of projects) {
          yield* Effect.logInfo("dashboard.refresh: refreshing project", {
            projectId: project.projectId,
            workspaceRoot: project.workspaceRoot,
            repositoryNameWithOwner: project.repositoryNameWithOwner,
          });
          const count = yield* refreshOneProject(
            project.projectId,
            project.workspaceRoot,
            project.repositoryNameWithOwner,
          ).pipe(
            Effect.tap((c) =>
              Effect.logInfo("dashboard.refresh: project upserted", {
                projectId: project.projectId,
                issueCount: c,
              }),
            ),
            Effect.catchTag("DashboardError", (error) =>
              Effect.logWarning("dashboard.refresh: project refresh failed", {
                projectId: project.projectId,
                reason: error.reason,
                errorMessage: error.message,
                cause: error.cause,
              }).pipe(Effect.as(0)),
            ),
          );
          total += count;
          refreshedProjectIds.push(project.projectId);
        }
        yield* Effect.logInfo("dashboard.refresh: done", {
          refreshedProjectCount: refreshedProjectIds.length,
          issueCount: total,
        });
        return {
          refreshedProjectIds,
          issueCount: total,
        } satisfies DashboardRefreshIssuesResult;
      });

    const setIssueStatus: GitHubIssueSyncShape["setIssueStatus"] = (input) =>
      Effect.gen(function* () {
        const projects = yield* resolveGitHubProjects(input.projectId);
        const project = projects.find(
          (p) =>
            p.projectId === input.projectId &&
            p.repositoryNameWithOwner === input.issueRef.repositoryNameWithOwner,
        );
        if (!project) {
          return yield* new DashboardError({
            reason: "invalid-project",
            message: `Project ${input.projectId} does not map to ${input.issueRef.repositoryNameWithOwner}`,
          });
        }

        const targetLabel =
          input.status === "unknown" ? null : GITHUB_ISSUE_STATUS_LABELS[input.status];
        const addLabels = targetLabel ? [targetLabel] : [];
        const removeLabels = GITHUB_ISSUE_ALL_STATUS_LABELS.filter(
          (label) => label !== targetLabel,
        );

        yield* githubCli
          .editIssueLabels({
            cwd: project.workspaceRoot,
            repository: project.repositoryNameWithOwner,
            number: input.issueRef.issueNumber,
            addLabels,
            removeLabels,
          })
          .pipe(
            Effect.mapError(
              (cause) =>
                new DashboardError({
                  reason: "github-cli-failed",
                  message: `Failed to edit labels on issue #${input.issueRef.issueNumber}`,
                  cause,
                }),
            ),
          );

        const cached = yield* listCachedByProject(
          input.projectId,
          project.repositoryNameWithOwner,
        ).pipe(
          Effect.mapError(
            (cause) =>
              new DashboardError({
                reason: "github-cli-failed",
                message: "Failed to read cached issues",
                cause,
              }),
          ),
        );
        const existing = cached.find((issue) => issue.number === input.issueRef.issueNumber);
        if (!existing) {
          return yield* new DashboardError({
            reason: "invalid-issue",
            message: `Issue #${input.issueRef.issueNumber} not in cache — refresh first`,
          });
        }
        const nextLabels = existing.labels.filter((label) => !removeLabels.includes(label));
        if (targetLabel && !nextLabels.includes(targetLabel)) {
          nextLabels.push(targetLabel);
        }
        const nextIssue: GitHubIssue = {
          ...existing,
          labels: nextLabels,
          status: input.status,
          cachedAt: new Date().toISOString(),
        };

        yield* upsertRow(nextIssue).pipe(
          Effect.mapError(
            (cause) =>
              new DashboardError({
                reason: "github-cli-failed",
                message: "Failed to update issue cache",
                cause,
              }),
          ),
        );
        const sequence = yield* nextSequence;
        yield* PubSub.publish(pubsub, {
          kind: "issue-upserted",
          sequence,
          issue: nextIssue,
        });
        return nextIssue;
      });

    const subscribe: GitHubIssueSyncShape["subscribe"] = () =>
      Stream.unwrap(
        Effect.gen(function* () {
          const subscription = yield* PubSub.subscribe(pubsub);
          const issues = yield* loadAllCachedIssues.pipe(
            Effect.mapError(
              (cause) =>
                new DashboardError({
                  reason: "github-cli-failed",
                  message: "Failed to load cached issues",
                  cause,
                }),
            ),
          );
          const snapshotSequence = yield* Ref.get(sequenceRef);
          const snapshot: DashboardIssueStreamEvent = {
            kind: "snapshot",
            snapshot: {
              snapshotSequence,
              issues,
              updatedAt: new Date().toISOString(),
            },
          };
          return Stream.concat(Stream.make(snapshot), Stream.fromSubscription(subscription));
        }),
      );

    return {
      refresh,
      setIssueStatus,
      subscribe,
    } satisfies GitHubIssueSyncShape;
  }),
);
