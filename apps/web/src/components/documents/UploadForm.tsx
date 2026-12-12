export function UploadForm({
  busy,
  onUpload,
  type,
}: {
  busy: boolean;
  onUpload: (file?: File) => Promise<boolean>;
  type?: string;
}) {
  const version = !!type;
  return (
    <form
      className={version ? "upload compact" : "upload"}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget,
          file = (form.elements.namedItem("file") as HTMLInputElement)
            .files?.[0];
        void onUpload(file).then((success) => {
          if (success) form.reset();
        });
      }}
    >
      {version ? (
        <label>
          New version
          <input
            name="file"
            type="file"
            accept={"." + type}
            required
            disabled={busy}
          />
        </label>
      ) : (
        <>
          <div>
            <strong>↑ Add a document</strong>
            <p>PDF, CSV, or TXT · up to 5 MiB</p>
          </div>
          <input
            aria-label="Document file"
            name="file"
            type="file"
            accept=".pdf,.csv,.txt"
            required
            disabled={busy}
          />
        </>
      )}
      <button disabled={busy}>
        {busy ? "Uploading…" : version ? "Add version" : "Upload file"}
      </button>
    </form>
  );
}
