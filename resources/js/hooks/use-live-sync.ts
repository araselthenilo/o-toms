import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    type LiveSyncSoundKind,
    playLiveSyncChime,
    unlockLiveSyncSound,
} from '@/lib/live-sync-sound';

export type LiveSyncNotice = {
    title: string;
    description?: string;
    sound?: LiveSyncSoundKind | false;
};

export type LiveSyncNoticePayload = LiveSyncNotice & {
    id: number;
};

export type UseLiveSyncOptions = {
    only: string[];
    signature: string;
    intervalMs?: number;
    enabled?: boolean;
    changeMessage?:
        | string
        | LiveSyncNotice
        | ((prevSig: string, nextSig: string) => string | LiveSyncNotice | null);
    sound?: LiveSyncSoundKind | false;
};

export type UseLiveSyncResult = {
    notice: LiveSyncNoticePayload | null;
    toastMessage: string | null;
    dismissToast: () => void;
    justUpdated: boolean;
    isSyncing: boolean;
    markLocalMutation: () => void;
};

const TOAST_DURATION_MS = 5000;
const HIGHLIGHT_DURATION_MS = 1500;
const DEFERRED_POLL_RESET_MS = 1200;

type InertiaVisitLike = {
    id?: string;
    method?: string;
};

function normalizeNotice(
    value: string | LiveSyncNotice | null,
    defaultSound: LiveSyncSoundKind | false,
): LiveSyncNotice | null {
    if (value === null) {
        return null;
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return null;
        return {
            title: trimmed,
            sound: defaultSound,
        };
    }

    return {
        title: value.title,
        description: value.description,
        sound: value.sound === undefined ? defaultSound : value.sound,
    };
}

export function useLiveSync({
    only,
    signature,
    intervalMs = 10000,
    enabled = true,
    changeMessage = {
        title: 'Data Diperbarui',
        description: 'Perubahan terbaru telah dimuat.',
    },
    sound = 'default',
}: UseLiveSyncOptions): UseLiveSyncResult {
    const [notice, setNotice] = useState<LiveSyncNoticePayload | null>(null);
    const [justUpdated, setJustUpdated] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    const isFirstMountRef = useRef(true);
    const prevSignatureRef = useRef<string>(signature);
    const pendingPollBaselineRef = useRef<string | null>(null);
    const awaitingPollResultRef = useRef(false);

    const onlyRef = useRef<string[]>(only);
    const enabledRef = useRef<boolean>(enabled);
    const changeMessageRef = useRef(changeMessage);
    const soundRef = useRef(sound);

    const initiatingPollRef = useRef(false);
    const pollInFlightRef = useRef(false);
    const activeVisitsRef = useRef(0);
    const nonPollVisitsRef = useRef(0);
    const pollVisitIdsRef = useRef<Set<string>>(new Set());
    const pollVisitObjectsRef = useRef<WeakSet<object>>(new WeakSet());
    const noticeSeqRef = useRef(0);

    const toastTimerRef = useRef<number | null>(null);
    const highlightTimerRef = useRef<number | null>(null);
    const deferredResetTimerRef = useRef<number | null>(null);

    onlyRef.current = only;
    enabledRef.current = enabled;
    changeMessageRef.current = changeMessage;
    soundRef.current = sound;

    const clearTimer = (ref: { current: number | null }) => {
        if (ref.current !== null) {
            window.clearTimeout(ref.current);
            ref.current = null;
        }
    };

    const isOwnPollVisit = (visit: unknown): boolean => {
        if (initiatingPollRef.current) {
            return true;
        }
        if (!visit || typeof visit !== 'object') {
            return false;
        }
        const v = visit as InertiaVisitLike;
        if (typeof v.id === 'string' && pollVisitIdsRef.current.has(v.id)) {
            return true;
        }
        return pollVisitObjectsRef.current.has(visit);
    };

    const recordOwnPollVisit = (visit: unknown) => {
        if (!visit || typeof visit !== 'object') {
            return;
        }
        pollVisitObjectsRef.current.add(visit);
        const v = visit as InertiaVisitLike;
        if (typeof v.id === 'string') {
            pollVisitIdsRef.current.add(v.id);
        }
    };

    const releaseOwnPollVisit = (visit: unknown) => {
        if (!visit || typeof visit !== 'object') {
            return;
        }
        pollVisitObjectsRef.current.delete(visit);
        const v = visit as InertiaVisitLike;
        if (typeof v.id === 'string') {
            pollVisitIdsRef.current.delete(v.id);
        }
    };

    const dismissToast = useCallback(() => {
        clearTimer(toastTimerRef);
        setNotice(null);
    }, []);

    const markLocalMutation = useCallback(() => {
        awaitingPollResultRef.current = false;
        pendingPollBaselineRef.current = null;
        clearTimer(deferredResetTimerRef);
    }, []);

    // Unlock Web Audio context on first user gesture so chimes can play automatically.
    useEffect(() => {
        unlockLiveSyncSound();
    }, []);

    // Compare incoming signature with previous baseline.
    // On first mount, record baseline silently with zero toast/audio.
    useEffect(() => {
        if (isFirstMountRef.current) {
            isFirstMountRef.current = false;
            prevSignatureRef.current = signature;
            return;
        }

        const prevSig = prevSignatureRef.current;
        if (signature === prevSig) {
            return;
        }

        prevSignatureRef.current = signature;

        const cameFromPoll = awaitingPollResultRef.current;
        const pollBaseline = pendingPollBaselineRef.current;

        // Consume poll marker immediately after comparing.
        awaitingPollResultRef.current = false;
        pendingPollBaselineRef.current = null;
        clearTimer(deferredResetTimerRef);

        if (
            !cameFromPoll ||
            (pollBaseline !== null && signature === pollBaseline)
        ) {
            return;
        }

        const rawNotice =
            typeof changeMessageRef.current === 'function'
                ? changeMessageRef.current(prevSig, signature)
                : changeMessageRef.current;
        const resolved = normalizeNotice(rawNotice, soundRef.current);

        if (resolved) {
            noticeSeqRef.current += 1;
            setNotice({
                ...resolved,
                id: noticeSeqRef.current,
            });

            if (resolved.sound !== false) {
                playLiveSyncChime(resolved.sound ?? 'default');
            }

            clearTimer(toastTimerRef);
            toastTimerRef.current = window.setTimeout(() => {
                setNotice(null);
                toastTimerRef.current = null;
            }, TOAST_DURATION_MS);
        }

        clearTimer(highlightTimerRef);
        setJustUpdated(true);
        highlightTimerRef.current = window.setTimeout(() => {
            setJustUpdated(false);
            highlightTimerRef.current = null;
        }, HIGHLIGHT_DURATION_MS);
    }, [signature]);

    // Track global Inertia visits so polls never overlap user requests
    // and only non-poll visits suppress toast notifications as local actions.
    useEffect(() => {
        const offStart = router.on('start', (event) => {
            const visit = (event as CustomEvent<{ visit?: unknown }>).detail
                ?.visit;
            activeVisitsRef.current += 1;

            if (isOwnPollVisit(visit)) {
                recordOwnPollVisit(visit);
                return;
            }

            nonPollVisitsRef.current += 1;
            awaitingPollResultRef.current = false;
            pendingPollBaselineRef.current = null;
            clearTimer(deferredResetTimerRef);
        });

        const offFinish = router.on('finish', (event) => {
            const visit = (event as CustomEvent<{ visit?: unknown }>).detail
                ?.visit;
            activeVisitsRef.current = Math.max(0, activeVisitsRef.current - 1);

            if (isOwnPollVisit(visit)) {
                releaseOwnPollVisit(visit);
                return;
            }

            if (nonPollVisitsRef.current > 0) {
                nonPollVisitsRef.current = Math.max(
                    0,
                    nonPollVisitsRef.current - 1,
                );
            }
        });

        return () => {
            offStart();
            offFinish();
        };
    }, []);

    // Cleanup transient timers on unmount.
    useEffect(() => {
        return () => {
            clearTimer(toastTimerRef);
            clearTimer(highlightTimerRef);
            clearTimer(deferredResetTimerRef);
        };
    }, []);

    // Background polling loop with visibility and online guards.
    useEffect(() => {
        if (!enabled || intervalMs <= 0) {
            return;
        }

        let disposed = false;

        const canPollNow = () => {
            if (disposed || !enabledRef.current) return false;
            if (document.visibilityState !== 'visible') return false;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                return false;
            }
            if (
                pollInFlightRef.current ||
                activeVisitsRef.current > 0 ||
                nonPollVisitsRef.current > 0
            ) {
                return false;
            }
            return true;
        };

        const runPoll = () => {
            if (!canPollNow()) return;

            // Arm baseline + awaiting flag BEFORE router.reload so React prop swaps
            // can never race ahead of onSuccess.
            pendingPollBaselineRef.current = prevSignatureRef.current;
            awaitingPollResultRef.current = true;
            clearTimer(deferredResetTimerRef);

            pollInFlightRef.current = true;
            initiatingPollRef.current = true;
            setIsSyncing(true);

            try {
                router.reload({
                    only: onlyRef.current,
                    showProgress: false,
                    onStart: (visit) => {
                        recordOwnPollVisit(visit);
                    },
                    onCancel: () => {
                        awaitingPollResultRef.current = false;
                        pendingPollBaselineRef.current = null;
                        clearTimer(deferredResetTimerRef);
                    },
                    onError: () => {
                        awaitingPollResultRef.current = false;
                        pendingPollBaselineRef.current = null;
                        clearTimer(deferredResetTimerRef);
                    },
                    onFinish: (visit) => {
                        releaseOwnPollVisit(visit);
                        pollInFlightRef.current = false;
                        if (!disposed) {
                            setIsSyncing(false);
                        }
                        // Do NOT reset awaitingPollResultRef immediately — wait so React
                        // finishes committing any updated signature in useEffect([signature]).
                        // If the signature did not change, clear silently after the grace window.
                        if (awaitingPollResultRef.current) {
                            clearTimer(deferredResetTimerRef);
                            deferredResetTimerRef.current = window.setTimeout(
                                () => {
                                    awaitingPollResultRef.current = false;
                                    pendingPollBaselineRef.current = null;
                                    deferredResetTimerRef.current = null;
                                },
                                DEFERRED_POLL_RESET_MS,
                            );
                        }
                    },
                });
            } catch {
                pollInFlightRef.current = false;
                awaitingPollResultRef.current = false;
                pendingPollBaselineRef.current = null;
                if (!disposed) {
                    setIsSyncing(false);
                }
            } finally {
                initiatingPollRef.current = false;
            }
        };

        const timer = window.setInterval(runPoll, intervalMs);

        const handleVisibilityChange = () => {
            if (document.visibilityState !== 'visible') {
                awaitingPollResultRef.current = false;
                pendingPollBaselineRef.current = null;
                clearTimer(deferredResetTimerRef);
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            disposed = true;
            window.clearInterval(timer);
            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange,
            );
        };
    }, [enabled, intervalMs]);

    return {
        notice,
        toastMessage: notice?.title ?? null,
        dismissToast,
        justUpdated,
        isSyncing,
        markLocalMutation,
    };
}
