"use client";

export function StorageWarning({
  visible,
  onDismiss,
}: {
  visible: boolean;
  onDismiss: () => void;
}) {
  if (!visible) return null;

  return (
    <div
      data-testid="storage-warning"
      role="status"
      className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="h-4 w-4 shrink-0 text-amber-500"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10 7v4M10 14h.01M8.6 3.3 2 14.5A1.5 1.5 0 0 0 3.3 17h13.4a1.5 1.5 0 0 0 1.3-2.5L11.4 3.3a1.6 1.6 0 0 0-2.8 0z" />
          </svg>
          Could not save this conversation. Delete old conversations to free
          browser storage.
        </span>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-lg border border-amber-300 bg-white/60 px-2.5 py-1 text-xs font-medium text-amber-800 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
