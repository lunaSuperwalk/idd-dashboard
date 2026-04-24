import { useDraggable } from "@dnd-kit/core";
import { ExternalLinkIcon } from "lucide-react";
import { type GitHubIssue } from "@t3tools/contracts";

import { IssueStatusPill } from "./SessionStatusDot";

export function issueDraggableId(issue: GitHubIssue): string {
  return `issue:${issue.repositoryNameWithOwner}#${issue.number}`;
}

export function IssueCard({ issue }: { issue: GitHubIssue }) {
  const { attributes, listeners, setNodeRef, isDragging, transform } = useDraggable({
    id: issueDraggableId(issue),
    data: { kind: "issue", issue },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={
        "group flex cursor-grab flex-col gap-2 rounded-md border border-border/80 bg-card p-3 text-left shadow-sm transition-colors hover:border-border " +
        (isDragging ? "opacity-50" : "")
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs text-muted-foreground">
            {issue.repositoryNameWithOwner} · #{issue.number}
          </div>
          <div className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug">{issue.title}</div>
        </div>
        <a
          href={issue.url}
          target="_blank"
          rel="noreferrer"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          className="shrink-0 text-muted-foreground/70 opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
          aria-label="Open issue on GitHub"
        >
          <ExternalLinkIcon className="size-3.5" />
        </a>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <IssueStatusPill status={issue.status} />
        {issue.labels
          .filter((label) => !label.startsWith("status:"))
          .slice(0, 3)
          .map((label) => (
            <span
              key={label}
              className="rounded-full border border-border/60 bg-muted/30 px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              {label}
            </span>
          ))}
      </div>
    </div>
  );
}
