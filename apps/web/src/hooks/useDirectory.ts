import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DirectoryUser,
  GroupSummary,
  Role,
} from "../../../../packages/contracts/src/index";
import { adminApi } from "../services/admin.service";
import { isAbort } from "../services/http";
export function useDirectory(role: Role, report: (error: unknown) => void) {
  const [users, setUsers] = useState<DirectoryUser[]>([]),
    [groups, setGroups] = useState<GroupSummary[]>([]);
  const generation = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const id = ++generation.current;
      if (role === "viewer") {
        setUsers([]);
        setGroups([]);
        return;
      }
      const [users, groups] = await Promise.all([
        adminApi.users(signal),
        adminApi.groups(signal),
      ]);
      if (id === generation.current && !signal?.aborted) {
        setUsers(users.items);
        setGroups(groups.items);
      }
    },
    [role],
  );
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).catch((error) => {
      if (!isAbort(error)) report(error);
    });
    return () => {
      invalidate();
      controller.abort();
    };
  }, [load, report, invalidate]);
  return { users, groups, load };
}
