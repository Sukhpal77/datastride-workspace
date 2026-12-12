import { useEffect, useRef, useState } from "react";
import type {
  GrantSummary,
  Role,
  UserSummary,
} from "../../../../packages/contracts/src/index";
import {
  grantSchema,
  groupNameSchema,
  linkCreateSchema,
  validateFile,
} from "../schemas/forms";
import { adminApi } from "../services/admin.service";
import { documentsApi } from "../services/documents.service";
import { sharingApi } from "../services/sharing.service";
import { awaitUpload } from "../services/upload-polling";
import { useSession } from "../state/SessionProvider";
import type { Tab } from "../types/workspace";
import { useDirectory } from "./useDirectory";
import { useDocumentDetails } from "./useDocumentDetails";
import { useDocuments } from "./useDocuments";
import { useTask } from "./useTask";
export function useWorkspace(user: UserSummary) {
  const [chosenTab, setChosenTab] = useState<Tab>("workspace");
  const tab =
    chosenTab === "admin" && user.role !== "admin" ? "workspace" : chosenTab;
  const task = useTask(),
    list = useDocuments(tab, task.report),
    details = useDocumentDetails(),
    directory = useDirectory(user.role, task.report),
    session = useSession();
  const controller = useRef(new AbortController());
  useEffect(() => {
    const active = controller.current;
    return () => active.abort();
  }, []);
  const changeTab = (tab: Tab) => {
    setChosenTab(tab);
    list.setCursor("");
    details.close();
  };
  const refresh = () =>
    task.run("refresh", async () => {
      await session.refresh();
      await Promise.all([list.load(), directory.load()]);
      if (details.selected)
        try {
          await details.open(details.selected.id);
        } catch {
          details.close();
        }
    });
  const upload = (file: File | undefined, version = false) =>
    task.run(
      "upload",
      async () => {
        validateFile(file, version ? details.selected?.type : undefined);
        const result = await documentsApi.upload(
          file!,
          version ? details.selected?.id : undefined,
          controller.current.signal,
        );
        const id = await awaitUpload(result, {
          signal: controller.current.signal,
        });
        await list.load();
        await details.open(id);
      },
      "Upload complete",
    );
  const mutate = (action: "trash" | "restore" | "purge") =>
    task.run(
      "document",
      async () => {
        if (!details.selected) return;
        await documentsApi[action](details.selected.id);
        details.close();
        await list.load();
      },
      "Document updated",
    );
  const reloadDetails = async () => {
    if (details.selected) await details.open(details.selected.id);
  };
  const share = (subject: string, permission: "view" | "edit") =>
    task.run("sharing", async () => {
      grantSchema.parse({ permission });
      if (!details.selected) return;
      await sharingApi.grant(details.selected.id, subject, permission);
      await reloadDetails();
    });
  const revokeGrant = (grant: GrantSummary) =>
    task.run("sharing", async () => {
      if (!details.selected) return;
      await sharingApi.revokeGrant(details.selected.id, grant);
      await reloadDetails();
    });
  const createLink = (durationSeconds: number) =>
    task.run("links", async () => {
      linkCreateSchema.parse({ durationSeconds });
      if (!details.selected) return;
      const result = await sharingApi.createLink(
        details.selected.id,
        durationSeconds,
      );
      await reloadDetails();
      details.setNewLink(result.url);
    });
  const revokeLink = (id: string) =>
    task.run("links", async () => {
      if (!details.selected) return;
      await sharingApi.revokeLink(details.selected.id, id);
      await reloadDetails();
    });
  const reloadAdmin = async () => {
    await directory.load();
    await session.refresh();
  };
  const role = (id: string, role: Role) =>
    task.run("admin", async () => {
      await adminApi.role(id, role);
      await reloadAdmin();
    });
  const createGroup = (name: string) =>
    task.run("admin", async () => {
      await adminApi.createGroup(groupNameSchema.parse(name));
      await reloadAdmin();
    });
  const renameGroup = (id: string, name: string) =>
    task.run("admin", async () => {
      await adminApi.renameGroup(id, groupNameSchema.parse(name));
      await reloadAdmin();
    });
  const deleteGroup = (id: string) =>
    task.run("admin", async () => {
      await adminApi.deleteGroup(id);
      await reloadAdmin();
    });
  const membership = (id: string, userId: string, include: boolean) =>
    task.run("admin", async () => {
      await adminApi.membership(id, userId, include);
      await reloadAdmin();
    });
  return {
    user,
    tab,
    changeTab,
    task,
    list,
    details,
    directory,
    refresh,
    upload,
    mutate,
    share,
    revokeGrant,
    createLink,
    revokeLink,
    role,
    createGroup,
    renameGroup,
    deleteGroup,
    membership,
    open: (id: string) => task.run("details", () => details.open(id)),
    earlier: () => task.run("versions", details.earlier),
    logout: () => task.run("logout", session.logout),
  };
}
export type WorkspaceModel = ReturnType<typeof useWorkspace>;
