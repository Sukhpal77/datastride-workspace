import type { UserSummary } from "../../../../packages/contracts/src/index";
import { useWorkspace } from "../hooks/useWorkspace";
import { WorkspaceLayout } from "../layouts/WorkspaceLayout";
import { AdminPage } from "./AdminPage";
import { DocumentsPage } from "./DocumentsPage";
export function WorkspacePage({ user }: { user: UserSummary }) {
  const model = useWorkspace(user);
  return (
    <WorkspaceLayout model={model}>
      {model.tab === "admin" ? (
        <AdminPage model={model} />
      ) : (
        <DocumentsPage model={model} />
      )}
    </WorkspaceLayout>
  );
}
