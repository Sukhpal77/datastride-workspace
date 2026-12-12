import { useState } from "react";
import type { WorkspaceModel } from "../../hooks/useWorkspace";
export function GrantPanel({ model }: { model: WorkspaceModel }) {
  const { details, directory, user, task } = model,
    [subject, setSubject] = useState(""),
    [permission, setPermission] = useState<"view" | "edit">("view");
  return (
    <section>
      <h3>People & groups</h3>
      {details.grants.map((grant) => (
        <div className="version" key={grant.subjectType + grant.subjectId}>
          <span>
            {grant.subjectType === "user"
              ? directory.users.find((u) => u._id === grant.subjectId)?.name
              : directory.groups.find((g) => g._id === grant.subjectId)?.name}
            <small>
              {grant.permission === "edit" ? "Can edit" : "Can view"} ·{" "}
              {grant.subjectType}
            </small>
          </span>
          <button
            type="button"
            className="secondary"
            disabled={task.pending.sharing}
            onClick={() => void model.revokeGrant(grant)}
          >
            Remove
          </button>
        </div>
      ))}
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          void model.share(subject, permission);
        }}
      >
        <select
          aria-label="Sharing recipient"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          required
        >
          <option value="">Choose a recipient</option>
          <optgroup label="People">
            {directory.users
              .filter((u) => u._id !== details.selected?.owner?.id)
              .map((u) => (
                <option key={u._id} value={"user:" + u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
          </optgroup>
          <optgroup label="Groups">
            {directory.groups.map((group) => (
              <option key={group._id} value={"group:" + group._id}>
                {group.name}
              </option>
            ))}
          </optgroup>
        </select>
        <select
          aria-label="Permission"
          value={permission}
          onChange={(event) =>
            setPermission(event.target.value as "view" | "edit")
          }
        >
          <option value="view">Can view</option>
          {user.role === "admin" && <option value="edit">Can edit</option>}
        </select>
        <button disabled={task.pending.sharing}>Share</button>
      </form>
    </section>
  );
}
