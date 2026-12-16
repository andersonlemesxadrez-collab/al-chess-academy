import confetti from 'canvas-confetti';
export const party = () => { try { confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 }, colors: ['#f5b82e', '#2f5bea', '#1e8a53', '#e0559a', '#ffffff'], disableForReducedMotion: true, zIndex: 300 }); } catch { /* enfeite opcional */ } };
