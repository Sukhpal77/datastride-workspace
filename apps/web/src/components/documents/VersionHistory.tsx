import type { WorkspaceModel } from "../../hooks/useWorkspace";
import { downloadUrl } from "../../utilities/document-links";
import { bytes, date } from "../../utilities/format";
export function VersionHistory({ model }: { model: WorkspaceModel }) {
  const { details, task } = model;
  return (
    <section>
      <h3>Version history</h3>
      {details.versions.map((version) => (
        <div className="version" key={version.id}>
          <span>
            <strong>Version {version.number}</strong>
            <small>
              {version.uploadedBy.name} · {date(version.createdAt)} ·{" "}
              {bytes(version.size)}
            </small>
          </span>
          <a href={downloadUrl(details.selected!.id, version.id)}>Download ↓</a>
        </div>
      ))}
      {details.nextBefore && (
        <button
          type="button"
          className="secondary"
          disabled={task.pending.versions}
          onClick={() => void model.earlier()}
        >
          Earlier versions
        </button>
      )}
    </section>
  );
}
