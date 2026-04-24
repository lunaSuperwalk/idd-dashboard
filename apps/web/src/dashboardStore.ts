import { create } from "zustand";
import type { GitHubIssue, GitHubIssueRef } from "@t3tools/contracts";

interface DashboardState {
  issues: ReadonlyArray<GitHubIssue>;
  lastRefreshedAt: string | null;
  error: string | null;
  setSnapshot: (issues: ReadonlyArray<GitHubIssue>, updatedAt: string) => void;
  upsertIssue: (issue: GitHubIssue) => void;
  removeIssue: (ref: GitHubIssueRef) => void;
  setError: (error: string | null) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  issues: [],
  lastRefreshedAt: null,
  error: null,
  setSnapshot: (issues, updatedAt) =>
    set(() => ({ issues: [...issues], lastRefreshedAt: updatedAt, error: null })),
  upsertIssue: (issue) =>
    set((state) => {
      const next = state.issues.filter(
        (existing) =>
          !(
            existing.projectId === issue.projectId &&
            existing.repositoryNameWithOwner === issue.repositoryNameWithOwner &&
            existing.number === issue.number
          ),
      );
      next.push(issue);
      return { issues: next };
    }),
  removeIssue: (ref) =>
    set((state) => ({
      issues: state.issues.filter(
        (existing) =>
          !(
            existing.repositoryNameWithOwner === ref.repositoryNameWithOwner &&
            existing.number === ref.issueNumber
          ),
      ),
    })),
  setError: (error) => set(() => ({ error })),
}));
