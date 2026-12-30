let audio: AudioContext | null = null;

/** Browsers only allow sound that was set up by a click, so this runs when a session starts. */
export function prepareAudio(): void {
    try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {
        audio = null;
    }
}

export function playChime(): void {
    const context = audio;
    if (!context) return;
    const play = () => {
        if (context.state !== 'running') return;
        [659.25, 783.99, 1046.5].forEach((frequency, index) => {
            const start = context.currentTime + index * 0.16;
            const oscillator = context.createOscillator();
            const volume = context.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(frequency, start);
            volume.gain.setValueAtTime(0.0001, start);
            volume.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
            volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
            oscillator.connect(volume);
            volume.connect(context.destination);
            oscillator.start(start);
            oscillator.stop(start + 0.56);
        });
    };
    if (context.state === 'suspended') context.resume().then(play).catch(() => {});
    else play();
}

export function requestNotificationPermission(): void {
    if (!('Notification' in window) || Notification.permission !== 'default') return;
    Notification.requestPermission().catch(() => {});
}

export function notifyFinished(onClick: () => void): void {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
        const notification = new Notification('Focus session complete', {
            body: 'Your focus timer has reached zero.',
            icon: '/img/hourglass-done.png',
            tag: 'panda-tracking-focus-session',
        });
        notification.onclick = () => {
            window.focus();
            onClick();
            notification.close();
        };
    } catch {
        // Some browsers refuse notifications even after granting permission.
    }
}
