import type { ReactNode } from "react";
export function Feedback({
  error,
  notice,
  onDismiss,
}: {
  error?: string;
  notice?: string;
  onDismiss?: () => void;
}) {
  return (
    <>
      {error && (
        <div role="alert" className="notice error">
          {error}
          {onDismiss && (
            <button
              type="button"
              className="icon"
              aria-label="Dismiss error"
              onClick={onDismiss}
            >
              ×
            </button>
          )}
        </div>
      )}
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
    </>
  );
}
export function LoadingState({
  children = "Loading…",
}: {
  children?: ReactNode;
}) {
  return (
    <p className="empty" role="status">
      {children}
    </p>
  );
}
export function EmptyState({ search = false }: { search?: boolean }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        ▤
      </span>
      <h2>{search ? "No matching documents" : "A clear space to begin"}</h2>
      <p>Documents available to you will appear here.</p>
    </div>
  );
}
