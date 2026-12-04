import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode; // optional bottom bar, e.g. "Show 9 results"
};

export default function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
}: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={title}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-ice text-navy backdrop:bg-navy/50 sm:ml-auto sm:max-w-md"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <h2 className="text-title font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title.toLowerCase()}`}
            className="grid size-11 place-items-center rounded-full hover:bg-navy/5"
          >
            <X size={24} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-6">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line p-4">{footer}</div>
        )}
      </div>
    </dialog>
  );
}
