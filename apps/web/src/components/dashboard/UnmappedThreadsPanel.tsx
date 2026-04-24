import { useDraggable } from "@dnd-kit/core";
import type { SidebarThreadSummary } from "../../types";
import {
  deriveThreadDashboardStatus,
  threadStatusColorClass,
  threadStatusLabel,
} from "./threadStatus";

export function threadDraggableId(threadId: string): string {
  return `thread:${threadId}`;
}

interface UnmappedThreadsPanelProps {
  readonly threads: ReadonlyArray<SidebarThreadSummary>;
}

export function UnmappedThreadsPanel({ threads }: UnmappedThreadsPanelProps) {
  return (
    <div className="flex h-full w-[240px] shrink-0 flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Unmapped Sessions
        </h3>
        <span className="text-[10px] text-muted-foreground/70">{threads.length}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto rounded-md border border-dashed border-border/60 bg-muted/10 p-2">
        {threads.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground/70">
            All sessions are linked.
          </div>
        ) : (
          threads.map((thread) => <UnmappedThreadCard key={thread.id} thread={thread} />)
        )}
      </div>
      <p className="px-1 text-[10px] leading-snug text-muted-foreground/60">
        Drag a session onto an issue card to link.
      </p>
    </div>
  );
}

function UnmappedThreadCard({ thread }: { thread: SidebarThreadSummary }) {
  const status = deriveThreadDashboardStatus(thread);
  const { attributes, listeners, setNodeRef, isDragging, transform } = useDraggable({
    id: threadDraggableId(thread.id),
    data: { kind: "thread", threadId: thread.id },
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
        "flex cursor-grab flex-col gap-1 rounded-md border border-border/70 bg-card px-2.5 py-2 text-left shadow-sm transition-colors hover:border-border " +
        (isDragging ? "opacity-50" : "")
      }
    >
      <div className="flex items-center gap-2">
        <span
          title={threadStatusLabel(status)}
          className={"inline-block size-2 shrink-0 rounded-full " + threadStatusColorClass(status)}
        />
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
          {thread.title}
        </span>
      </div>
      {thread.branch ? (
        <span className="truncate text-[10px] text-muted-foreground/70">{thread.branch}</span>
      ) : null}
    </div>
  );
}
