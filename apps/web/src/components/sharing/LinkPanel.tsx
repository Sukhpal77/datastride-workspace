import { useState } from "react";
import type { WorkspaceModel } from "../../hooks/useWorkspace";
import { date } from "../../utilities/format";
export function LinkPanel({ model }: { model: WorkspaceModel }) {
  const { details, task } = model,
    [duration, setDuration] = useState(900);
  return (
    <section>
      <h3>Temporary view links</h3>
      <p className="muted small">
        Preview only. Recipients can still save displayed content.
      </p>
      {details.links.map((link) => (
        <div className="version" key={link._id}>
          <span>Expires {date(link.expiresAt)}</span>
          <button
            type="button"
            className="secondary"
            disabled={task.pending.links}
            onClick={() => void model.revokeLink(link._id)}
          >
            Revoke
          </button>
        </div>
      ))}
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          void model.createLink(duration);
        }}
      >
        <select
          aria-label="Link duration"
          value={duration}
          onChange={(event) => setDuration(Number(event.target.value))}
        >
          <option value="900">15 minutes</option>
          <option value="3600">1 hour</option>
          <option value="86400">24 hours</option>
        </select>
        <button disabled={task.pending.links}>Create view link</button>
      </form>
      {details.newLink && (
        <label>
          Copy this link now (shown once)
          <input
            aria-label="New share link"
            readOnly
            value={details.newLink}
            onFocus={(event) => event.target.select()}
          />
        </label>
      )}
    </section>
  );
}
