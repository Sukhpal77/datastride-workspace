import type { WorkspaceModel } from "../../hooks/useWorkspace";
import { downloadUrl } from "../../utilities/document-links";
import { bytes, date } from "../../utilities/format";
import { GrantPanel } from "../sharing/GrantPanel";
import { LinkPanel } from "../sharing/LinkPanel";
import { Feedback, LoadingState } from "../ui/Feedback";
import { Modal } from "../ui/Modal";
import { UploadForm } from "./UploadForm";
import { VersionHistory } from "./VersionHistory";
export function DocumentDetails({ model }: { model: WorkspaceModel }) {
  const { details, task } = model,
    doc = details.selected;
  if (!doc) return null;
  return (
    <Modal onClose={details.close}>
      <Feedback
        error={task.error}
        notice={task.notice}
        onDismiss={task.clearError}
      />
      <p className="eyebrow">DOCUMENT DETAILS</p>
      <h2>{doc.filename}</h2>
      <p className="muted">
        {doc.owner?.name} · {doc.type?.toUpperCase()} ·{" "}
        {doc.size !== undefined ? bytes(doc.size) : ""}
      </p>
      {doc.state === "trashed" && (
        <p className="notice">
          Deleted by {doc.deletedBy?.name} · {date(doc.deletedAt)}
        </p>
      )}
      <div className="actions">
        {doc.capabilities?.readContent && (
          <a className="button" href={downloadUrl(doc.id)}>
            ↓ Download
          </a>
        )}
        {doc.capabilities?.trash && (
          <button
            type="button"
            className="secondary danger"
            disabled={task.pending.document}
            onClick={() => {
              if (window.confirm("Move this document to trash?"))
                void model.mutate("trash");
            }}
          >
            Move to trash
          </button>
        )}
        {doc.capabilities?.restore && (
          <button
            type="button"
            disabled={task.pending.document}
            onClick={() => void model.mutate("restore")}
          >
            Restore
          </button>
        )}
        {doc.capabilities?.purge && (
          <button
            type="button"
            className="danger secondary"
            disabled={task.pending.document}
            onClick={() => {
              if (
                window.confirm(
                  "Permanently delete all versions? This cannot be undone.",
                )
              )
                void model.mutate("purge");
            }}
          >
            Delete permanently
          </button>
        )}
      </div>
      {doc.capabilities?.addVersion && (
        <UploadForm
          type={doc.type}
          busy={!!task.pending.upload}
          onUpload={(file) => model.upload(file, true)}
        />
      )}
      {details.loading ? (
        <LoadingState>Loading document details…</LoadingState>
      ) : (
        <>
          {doc.capabilities?.readHistory && <VersionHistory model={model} />}
          {doc.capabilities?.manageGrants && <GrantPanel model={model} />}
          {doc.capabilities?.manageLinks && <LinkPanel model={model} />}
        </>
      )}
    </Modal>
  );
}
