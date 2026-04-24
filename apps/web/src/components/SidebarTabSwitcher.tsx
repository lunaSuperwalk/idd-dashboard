import { LayoutDashboardIcon, MessagesSquareIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";

type SidebarTab = "chat" | "dashboard";

export function SidebarTabSwitcher({ pathname }: { pathname: string }) {
  const navigate = useNavigate();
  const active: SidebarTab = pathname.startsWith("/dashboard") ? "dashboard" : "chat";

  return (
    <div className="px-3 pb-1 pt-0.5">
      <div
        role="tablist"
        aria-label="Primary view"
        className="flex items-center gap-1 rounded-md bg-muted/40 p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={active === "chat"}
          onClick={() => void navigate({ to: "/" })}
          className={
            "flex flex-1 items-center justify-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium transition-colors " +
            (active === "chat"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground")
          }
        >
          <MessagesSquareIcon className="size-3.5" />
          Chat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={active === "dashboard"}
          onClick={() => void navigate({ to: "/dashboard" })}
          className={
            "flex flex-1 items-center justify-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium transition-colors " +
            (active === "dashboard"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground")
          }
        >
          <LayoutDashboardIcon className="size-3.5" />
          Dashboard
        </button>
      </div>
    </div>
  );
}
