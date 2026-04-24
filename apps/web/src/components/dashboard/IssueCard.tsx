import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ExternalLinkIcon, XIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { type GitHubIssue, type ThreadId } from "@t3tools/contracts";
import type { SidebarThreadSummary } from "../../types";
import {
  deriveThreadDashboardStatus,
  isBlocked,
  threadStatusColorClass,
  threadStatusLabel,
} from "./threadStatus";
import { IssueStatusPill } from "./SessionStatusDot";

export function issueDraggableId(issue: GitHubIssue): string {
  return `issue:${issue.repositoryNameWithOwner}#${issue.number}`;
}

export function issueDroppableId(issue: GitHubIssue): string {
  return `issue-drop:${issue.repositoryNameWithOwner}#${issue.number}`;
}

interface IssueCardProps {
  readonly issue: GitHubIssue;
  readonly linkedThreads: ReadonlyArray<SidebarThreadSummary>;
  readonly onUnlinkThread: (threadId: ThreadId) => void;
}

export function IssueCard({ issue, linkedThreads, onUnlinkThread }: IssueCardProps) {
  const { attributes, listeners, setNodeRef, isDragging, transform } = useDraggable({
    id: issueDraggableId(issue),
    data: {
      kind: "issue",
      issueRef: { repo: issue.repositoryNameWithOwner, number: issue.number },
    },
  });
  const { setNodeRef: setDropNodeRef, isOver } = useDroppable({
    id: issueDroppableId(issue),
    data: { kind: "issue-drop", issue },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  const hasBlocked = linkedThreads.some((t) => isBlocked(deriveThreadDashboardStatus(t)));

  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    setDropNodeRef(node);
  };

  return (
    <div
      ref={setRefs}
      style={style}
      {...listeners}
      {...attributes}
      className={
        "group flex cursor-grab flex-col gap-2 rounded-md border bg-card p-3 text-left shadow-sm transition-colors " +
        (hasBlocked
          ? "border-red-500/70 ring-1 ring-red-500/40 "
          : "border-border/80 hover:border-border ") +
        (isOver ? "outline outline-2 outline-primary/70 " : "") +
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

      {linkedThreads.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          {linkedThreads.map((thread) => (
            <LinkedThreadChip key={thread.id} thread={thread} onUnlink={onUnlinkThread} />
          ))}
        </div>
      ) : null}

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

function LinkedThreadChip({
  thread,
  onUnlink,
}: {
  thread: SidebarThreadSummary;
  onUnlink: (threadId: ThreadId) => void;
}) {
  const navigate = useNavigate();
  const status = deriveThreadDashboardStatus(thread);

  const handleOpen = (event: React.MouseEvent) => {
    event.stopPropagation();
    void navigate({
      to: "/$environmentId/$threadId",
      params: { environmentId: thread.environmentId, threadId: thread.id },
    });
  };

  return (
    <span className="group/chip inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 pl-1.5 pr-0.5 py-0.5 text-[11px]">
      <span
        title={threadStatusLabel(status)}
        className={"inline-block size-2 rounded-full " + threadStatusColorClass(status)}
      />
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleOpen}
        className="max-w-[120px] truncate text-muted-foreground transition-colors hover:text-foreground"
      >
        {thread.title}
      </button>
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onUnlink(thread.id);
        }}
        className="rounded p-0.5 text-muted-foreground/60 opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover/chip:opacity-100"
        aria-label="Unlink session from issue"
      >
        <XIcon className="size-3" />
      </button>
    </span>
  );
}
