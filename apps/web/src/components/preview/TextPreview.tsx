import { useMemo } from "react";
export function TextPreview({ buffer }: { buffer: ArrayBuffer }) {
  const text = useMemo(() => new TextDecoder().decode(buffer), [buffer]);
  return <pre>{text}</pre>;
}
