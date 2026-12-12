import { useState } from "react";
import type { Role } from "../../../../packages/contracts/src/index";
import { GroupCard } from "../components/admin/GroupCard";
import type { WorkspaceModel } from "../hooks/useWorkspace";
export function AdminPage({ model }: { model: WorkspaceModel }) {
  const [name, setName] = useState(""),
    busy = !!model.task.pending.admin;
  return (
    <div className="admin">
      <section className="panel">
        <h2>Users & roles</h2>
        {model.directory.users.map((user) => (
          <div className="version" key={user._id}>
            <strong>{user.name}</strong>
            <select
              aria-label={`${user.name} role`}
              value={user.role}
              disabled={busy}
              onChange={(event) =>
                void model.role(user._id, event.target.value as Role)
              }
            >
              {["admin", "editor", "viewer"].map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>Groups</h2>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            void model.createGroup(name).then((success) => {
              if (success) setName("");
            });
          }}
        >
          <input
            name="name"
            placeholder="Group name"
            aria-label="New group name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={100}
          />
          <button disabled={busy}>Create group</button>
        </form>
        {model.directory.groups.map((group) => (
          <GroupCard key={group._id} group={group} model={model} />
        ))}
      </section>
    </div>
  );
}
