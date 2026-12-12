import { PdfCanvas } from "../components/preview/PdfCanvas";
import { TextPreview } from "../components/preview/TextPreview";
import { Brand } from "../components/ui/Brand";
import { usePreviewSession } from "../hooks/usePreviewSession";
export function PublicPreviewPage({ token }: { token: string }) {
  const preview = usePreviewSession(token);
  return (
    <main className="public">
      <Brand />
      <p className="eyebrow">PRIVATE DOCUMENT PREVIEW</p>
      <h1>{preview.metadata?.filename || "Shared document"}</h1>
      {preview.error ? (
        <div role="alert" className="notice error">
          <h2>{preview.error}</h2>
          <p>Ask the document owner for a new link.</p>
        </div>
      ) : (
        <>
          <p>View only · {preview.remaining}s remaining</p>
          {!preview.metadata && <p role="status">Checking access…</p>}
          {preview.buffer &&
            (preview.metadata?.type === "pdf" ? (
              <PdfCanvas buffer={preview.buffer} onError={preview.fail} />
            ) : (
              <TextPreview buffer={preview.buffer} />
            ))}
        </>
      )}
    </main>
  );
}
