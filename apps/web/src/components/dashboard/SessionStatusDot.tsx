import { type GitHubIssueStatus } from "@t3tools/contracts";

export function IssueStatusPill({ status }: { status: GitHubIssueStatus }) {
  const label = STATUS_LABEL[status];
  const tone = STATUS_TONE[status];
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium " +
        tone
      }
    >
      {label}
    </span>
  );
}

const STATUS_LABEL: Record<GitHubIssueStatus, string> = {
  todo: "Todo",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done",
  unknown: "Unlabeled",
};

const STATUS_TONE: Record<GitHubIssueStatus, string> = {
  todo: "border-slate-300/40 bg-slate-400/10 text-slate-300",
  "in-progress": "border-amber-400/40 bg-amber-500/15 text-amber-300",
  "in-review": "border-sky-400/40 bg-sky-500/15 text-sky-300",
  done: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
  unknown: "border-border/60 bg-muted/40 text-muted-foreground",
};
