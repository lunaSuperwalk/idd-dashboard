import { useDroppable } from "@dnd-kit/core";
import { type GitHubIssue, type GitHubIssueStatus, type ThreadId } from "@t3tools/contracts";
import type { SidebarThreadSummary } from "../../types";
import { IssueCard } from "./IssueCard";

export function columnDroppableId(status: GitHubIssueStatus): string {
  return `column:${status}`;
}

interface StatusColumnProps {
  readonly status: GitHubIssueStatus;
  readonly title: string;
  readonly issues: ReadonlyArray<GitHubIssue>;
  readonly threadsById: ReadonlyMap<ThreadId, SidebarThreadSummary>;
  readonly onUnlinkThread: (threadId: ThreadId) => void;
}

export function StatusColumn({
  status,
  title,
  issues,
  threadsById,
  onUnlinkThread,
}: StatusColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: columnDroppableId(status) });

  return (
    <div className="flex min-w-[260px] flex-1 flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
        <span className="text-[10px] text-muted-foreground/70">{issues.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={
          "flex flex-1 flex-col gap-2 rounded-md border border-dashed border-border/60 bg-muted/10 p-2 transition-colors " +
          (isOver ? "border-primary/60 bg-primary/5" : "")
        }
      >
        {issues.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground/70">No issues</div>
        ) : (
          issues.map((issue) => {
            const linkedThreads = issue.linkedThreadIds.flatMap((id) => {
              const t = threadsById.get(id);
              return t ? [t] : [];
            });
            return (
              <IssueCard
                key={`${issue.repositoryNameWithOwner}#${issue.number}`}
                issue={issue}
                linkedThreads={linkedThreads}
                onUnlinkThread={onUnlinkThread}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
