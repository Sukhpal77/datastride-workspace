import { DocumentDetails } from "../components/documents/DocumentDetails";
import { DocumentList } from "../components/documents/DocumentList";
import { UploadForm } from "../components/documents/UploadForm";
import type { WorkspaceModel } from "../hooks/useWorkspace";
export function DocumentsPage({ model }: { model: WorkspaceModel }) {
  const { list } = model;
  return (
    <>
      <section className="toolbar">
        <label className="search">
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Search filenames"
            placeholder="Search documents…"
            value={list.q}
            onChange={(event) => list.search(event.target.value)}
          />
        </label>
        <select
          aria-label="Filter file type"
          value={list.type}
          onChange={(event) => list.filter(event.target.value)}
        >
          <option value="">All file types</option>
          <option value="pdf">PDF</option>
          <option value="csv">CSV</option>
          <option value="txt">TXT</option>
        </select>
        <span className="count">{list.total} documents</span>
      </section>
      {model.user.role !== "viewer" && model.tab !== "trash" && (
        <UploadForm
          busy={!!model.task.pending.upload}
          onUpload={(file) => model.upload(file)}
        />
      )}
      <DocumentList model={model} />
      <DocumentDetails model={model} />
    </>
  );
}
