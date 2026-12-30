import { BellRing, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LiveSyncNoticePayload } from '@/hooks/use-live-sync';

type LiveSyncToastProps = {
    notice?: LiveSyncNoticePayload | null;
    message?: string | null;
    description?: string;
    onDismiss: () => void;
};

export function LiveSyncToast({
    notice,
    message,
    description,
    onDismiss,
}: LiveSyncToastProps) {
    const incoming: LiveSyncNoticePayload | null =
        notice ??
        (message
            ? {
                  id: 0,
                  title: message,
                  description,
              }
            : null);

    const [rendered, setRendered] = useState<LiveSyncNoticePayload | null>(
        incoming,
    );
    const [exiting, setExiting] = useState(false);

    useEffect(() => {
        if (incoming !== null) {
            setRendered(incoming);
            setExiting(false);
            return;
        }

        if (rendered === null) {
            return;
        }

        setExiting(true);
        const timer = window.setTimeout(() => {
            setRendered(null);
            setExiting(false);
        }, 220);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incoming?.id, incoming?.title, incoming?.description, incoming === null]);

    if (typeof document === 'undefined' || rendered === null) {
        return null;
    }

    return createPortal(
        <div
            className="ola-sync-toast-wrap"
            role="status"
            aria-live="assertive"
            aria-atomic="true"
        >
            <div
                key={rendered.id}
                className={`ola-sync-toast${exiting ? ' is-exiting' : ''}`}
            >
                <span className="ola-sync-toast-icon" aria-hidden="true">
                    <BellRing size={16} strokeWidth={2.4} />
                </span>
                <div className="ola-sync-toast-body">
                    <p className="ola-sync-toast-title">{rendered.title}</p>
                    {rendered.description && (
                        <p className="ola-sync-toast-desc">
                            {rendered.description}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    className="ola-sync-toast-close"
                    aria-label="Tutup notifikasi"
                    onClick={onDismiss}
                >
                    <X size={14} strokeWidth={2.5} />
                </button>
            </div>
        </div>,
        document.body,
    );
}
