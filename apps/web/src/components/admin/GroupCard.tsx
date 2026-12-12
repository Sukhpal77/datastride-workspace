import { useState } from "react";
import type { GroupSummary } from "../../../../../packages/contracts/src/index";
import type { WorkspaceModel } from "../../hooks/useWorkspace";
export function GroupCard({
  model,
  group,
}: {
  model: WorkspaceModel;
  group: GroupSummary;
}) {
  const [membership, setMembership] = useState<Record<string, boolean>>({}),
    busy = !!model.task.pending.admin;
  return (
    <section className="group">
      <div className="actions">
        <h3>{group.name}</h3>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => {
            const name = window.prompt("Group name", group.name);
            if (name) void model.renameGroup(group._id, name);
          }}
        >
          Rename
        </button>
        <button
          type="button"
          className="danger secondary"
          disabled={busy}
          onClick={() => {
            if (window.confirm("Delete this group and its document grants?"))
              void model.deleteGroup(group._id);
          }}
        >
          Delete
        </button>
      </div>
      {model.directory.users.map((user) => (
        <label className="check" key={user._id}>
          <input
            type="checkbox"
            checked={
              membership[user._id] ??
              group.memberIds?.includes(user._id) ??
              false
            }
            disabled={busy}
            onChange={(event) => {
              const include = event.currentTarget.checked;
              setMembership((previous) => ({
                ...previous,
                [user._id]: include,
              }));
              void model.membership(group._id, user._id, include).finally(() =>
                setMembership((previous) => {
                  const next = { ...previous };
                  delete next[user._id];
                  return next;
                }),
              );
            }}
          />
          {user.name}
        </label>
      ))}
    </section>
  );
}
