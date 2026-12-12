import { createPortal } from "react-dom";
import { useRef, type ReactNode } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
export function Modal({
  children,
  onClose,
  label = "Document details",
}: {
  children: ReactNode;
  onClose: () => void;
  label?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useModalFocus(ref, onClose);
  return createPortal(
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={ref}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <button
          type="button"
          className="close icon"
          aria-label="Close details"
          onClick={onClose}
        >
          ×
        </button>
        {children}
      </section>
    </div>,
    document.body,
  );
}
