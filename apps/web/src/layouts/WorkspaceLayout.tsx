import type { ReactNode } from "react";
import { Brand } from "../components/ui/Brand";
import { Feedback } from "../components/ui/Feedback";
import type { WorkspaceModel } from "../hooks/useWorkspace";
import type { Tab } from "../types/workspace";
export function WorkspaceLayout({
  model,
  children,
}: {
  model: WorkspaceModel;
  children: ReactNode;
}) {
  const { user, tab, task } = model;
  const entries: [Tab, string, string][] = [
    ["workspace", "▤", "All documents"],
    ["trash", "♧", "Trash"],
    ...(user.role === "admin"
      ? [["admin", "⚙", "Administration"] as [Tab, string, string]]
      : []),
  ];
  const title =
    tab === "admin"
      ? "Administration"
      : tab === "trash"
        ? "Trash"
        : "Documents";
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <p className="eyebrow">WORKSPACE</p>
        <nav aria-label="Workspace">
          {entries.map(([key, icon, label]) => (
            <button
              type="button"
              key={key}
              className={tab === key ? "nav active" : "nav"}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => model.changeTab(key)}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <span>PRIVATE BY DESIGN</span>
          <p>
            Only the right people.
            <br />
            Only the right access.
          </p>
        </div>
        <div className="profile">
          <div className="avatar" aria-hidden="true">
            {user.name[0]}
          </div>
          <div>
            <strong>{user.name}</strong>
            <small>{user.role}</small>
          </div>
          <button
            type="button"
            className="icon"
            aria-label="Sign out"
            title="Sign out"
            disabled={task.pending.logout}
            onClick={() => void model.logout()}
          >
            ↪
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <span className="breadcrumb">Workspace / {title}</span>
          <span className="secure">● Secure workspace</span>
        </header>
        <div className="heading">
          <div>
            <p className="eyebrow">YOUR TEAM'S KNOWLEDGE, TOGETHER</p>
            <h1>{title}</h1>
            <p className="muted">
              {tab === "trash"
                ? "Deleted documents are retained for seven days."
                : tab === "admin"
                  ? "Manage roles and group membership. Changes apply on the next action."
                  : "Manage, version, and share your files with confidence."}
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            disabled={task.pending.refresh}
            onClick={() => void model.refresh()}
          >
            ↻ Refresh
          </button>
        </div>
        <Feedback
          error={model.details.selected ? undefined : task.error}
          notice={model.details.selected ? undefined : task.notice}
          onDismiss={task.clearError}
        />
        {children}
        <footer>
          DATASTRIDE ANALYTICS <span>Private files. Clear permissions.</span>
        </footer>
      </main>
    </div>
  );
}
