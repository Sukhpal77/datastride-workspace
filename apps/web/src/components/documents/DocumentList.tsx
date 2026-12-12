import type { WorkspaceModel } from "../../hooks/useWorkspace";
import { bytes, date } from "../../utilities/format";
import { EmptyState, LoadingState } from "../ui/Feedback";
export function DocumentList({ model }: { model: WorkspaceModel }) {
  const { list } = model;
  return (
    <>
      <section className="file-list" aria-label="Documents">
        <div className="table-head" aria-hidden="true">
          <span>DOCUMENT NAME</span>
          <span>OWNER</span>
          <span>SIZE</span>
          <span>UPDATED</span>
          <span />
        </div>
        {list.loading ? (
          <LoadingState>Loading documents…</LoadingState>
        ) : !list.items.length ? (
          <EmptyState search={!!list.q} />
        ) : (
          list.items.map((doc) => (
            <button
              type="button"
              key={doc.id}
              className="file-row"
              onClick={() => void model.open(doc.id)}
            >
              <span className="file-name">
                <span className={"file-icon " + (doc.type || "txt")}>
                  {doc.type?.toUpperCase() || "DEL"}
                </span>
                <span>
                  <strong>{doc.filename}</strong>
                  <small>
                    {doc.state === "trashed"
                      ? `Deleted by ${doc.deletedBy?.name} · ${date(doc.deletedAt)}`
                      : "Version history available"}
                  </small>
                </span>
              </span>
              <span>{doc.owner?.name || "—"}</span>
              <span>{doc.size !== undefined ? bytes(doc.size) : "—"}</span>
              <span>{date(doc.updatedAt) || "—"}</span>
              <span aria-hidden="true">→</span>
            </button>
          ))
        )}
      </section>
      <div className="pagination">
        {list.cursor && (
          <button
            type="button"
            className="secondary"
            onClick={() => list.setCursor("")}
          >
            First page
          </button>
        )}
        {list.next && (
          <button
            type="button"
            className="secondary"
            onClick={() => list.setCursor(list.next)}
          >
            Next page →
          </button>
        )}
      </div>
    </>
  );
}
