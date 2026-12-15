import { useEffect, useRef } from 'react';
import type { Notice } from '../state/useAppointments';

interface Props {
  notice: Notice | null;
  onUndo: () => void;
  onDismiss: () => void;
}

const VISIBLE_MS = 7000;

export function Toast({ notice, onUndo, onDismiss }: Props) {
  // Kept in a ref so a re-render of the page does not restart the timer below.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });

  const id = notice?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => dismiss.current(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [id]);

  // The live region stays mounted, otherwise screen readers miss the first message.
  return (
    <div className="toast-area" role="status">
      {notice && (
        <div className={`toast ${notice.kind}`}>
          <span>{notice.text}</span>
          {notice.before && (
            <button type="button" onClick={onUndo}>
              Undo
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={onDismiss}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
