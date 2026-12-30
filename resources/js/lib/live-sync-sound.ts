export type LiveSyncSoundKind = 'order' | 'status' | 'default';

type AudioWindow = Window & {
    webkitAudioContext?: typeof AudioContext;
};

let sharedContext: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') {
        return null;
    }

    const AudioCtx =
        window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) {
        return null;
    }

    if (!sharedContext) {
        try {
            sharedContext = new AudioCtx();
        } catch {
            return null;
        }
    }

    return sharedContext;
}

/**
 * Unlocks / resumes the Web Audio context on the first user gesture
 * so subsequent background poll chimes are allowed by browser autoplay rules.
 */
export function unlockLiveSyncSound(): void {
    if (typeof window === 'undefined' || unlockBound) {
        return;
    }

    unlockBound = true;

    const cleanup = () => {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
    };

    const unlock = () => {
        const ctx = getAudioContext();
        if (!ctx) return;

        if (ctx.state === 'running') {
            cleanup();
            return;
        }

        if (ctx.state === 'suspended') {
            ctx.resume()
                .then(() => {
                    if (ctx.state === 'running') {
                        cleanup();
                    }
                })
                .catch(() => {
                    // Ignore autoplay rejection; next gesture can retry.
                });
        }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
}

/**
 * Plays a gentle, zero-dependency Web Audio chime.
 * Silently no-ops if audio is unavailable or blocked by the browser.
 */
export function playLiveSyncChime(kind: LiveSyncSoundKind = 'default'): void {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {
                // Autoplay blocked until user interacts.
            });
            return;
        }

        const now = ctx.currentTime;
        const notes: { freq: number; delay: number; duration: number; gain: number }[] =
            kind === 'order'
                ? [
                      // Warm cafe bell triad (C5 -> E5 -> G5)
                      { freq: 523.25, delay: 0, duration: 0.24, gain: 0.085 },
                      { freq: 659.25, delay: 0.09, duration: 0.26, gain: 0.08 },
                      { freq: 783.99, delay: 0.19, duration: 0.36, gain: 0.075 },
                  ]
                : kind === 'status'
                  ? [
                        // Soft two-note chime (E5 -> A5)
                        { freq: 659.25, delay: 0, duration: 0.22, gain: 0.07 },
                        { freq: 880.0, delay: 0.1, duration: 0.32, gain: 0.065 },
                    ]
                  : [
                        // Gentle single-step warm ping (G5 -> B5)
                        { freq: 783.99, delay: 0, duration: 0.2, gain: 0.055 },
                        { freq: 987.77, delay: 0.08, duration: 0.26, gain: 0.045 },
                    ];

        for (const note of notes) {
            const oscillator = ctx.createOscillator();
            const envelope = ctx.createGain();

            oscillator.type = kind === 'order' ? 'triangle' : 'sine';
            oscillator.frequency.setValueAtTime(note.freq, now + note.delay);

            const start = now + note.delay;
            envelope.gain.setValueAtTime(0.0001, start);
            envelope.gain.linearRampToValueAtTime(note.gain, start + 0.018);
            envelope.gain.exponentialRampToValueAtTime(
                0.0001,
                start + note.duration,
            );

            oscillator.connect(envelope);
            envelope.connect(ctx.destination);

            oscillator.start(start);
            oscillator.stop(start + note.duration + 0.02);
        }
    } catch {
        // Never disrupt live data syncing if audio playback fails.
    }
}
