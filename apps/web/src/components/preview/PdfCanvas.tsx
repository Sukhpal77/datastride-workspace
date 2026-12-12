import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useRef } from "react";
GlobalWorkerOptions.workerSrc = workerUrl;
export function PdfCanvas({
  buffer,
  onError,
}: {
  buffer: ArrayBuffer;
  onError: (message: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const host = ref.current,
      task = getDocument({ data: buffer });
    void (async () => {
      try {
        const pdf = await task.promise;
        for (let number = 1; number <= pdf.numPages; number++) {
          if (cancelled) return;
          const page = await pdf.getPage(number);
          if (cancelled) return;
          const viewport = page.getViewport({ scale: 1.3 }),
            canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.setAttribute("aria-label", `Page ${number}`);
          host?.append(canvas);
          await page.render({ canvas, viewport }).promise;
        }
      } catch (error) {
        if (!cancelled)
          onError(
            error instanceof Error ? error.message : "Unable to render PDF",
          );
      }
    })();
    return () => {
      cancelled = true;
      host?.replaceChildren();
      void task.destroy().catch(() => {});
    };
  }, [buffer, onError]);
  return <div ref={ref} className="pdf" />;
}
