/**
 * Wordle Stream - Web Audio API Sound Synthesizer
 * Generates custom sound effects directly in code without external audio assets.
 */

class SoundEngine {
  constructor() {
    this.audioCtx = null;
    this.isMuted = false;
    
    // Load initial mute state from storage if available
    try {
      const savedMute = localStorage.getItem('wordle_sound');
      if (savedMute !== null) {
        this.isMuted = JSON.parse(savedMute) === false; // stored as enabled boolean
      }
    } catch (e) {
      this.isMuted = false;
    }
  }

  /**
   * Lazy initialization of AudioContext on user interaction
   */
  initContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  setMuted(muted) {
    this.isMuted = muted;
    try {
      localStorage.setItem('wordle_sound', JSON.stringify(!muted));
    } catch (e) {}
  }

  toggleMute() {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  /**
   * Helper to create and play a synthesized tone
   */
  playTone(freq, type = 'sine', duration = 0.1, gainVal = 0.1, ramp = true) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);

      gain.gain.setValueAtTime(gainVal, this.audioCtx.currentTime);
      if (ramp) {
        gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      }

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }

  /**
   * Sound Specs from PRD:
   * Key Press: Short triangle wave tone (300Hz).
   */
  playKeyPress() {
    this.playTone(300, 'triangle', 0.05, 0.08);
  }

  /**
   * Key Delete: Low sine wave tone (180Hz).
   */
  playKeyDelete() {
    this.playTone(180, 'sine', 0.07, 0.1);
  }

  /**
   * Tile Reveal: Crisp sine wave beep (450Hz, slightly ascending with tile index).
   */
  playTileReveal(index = 0) {
    const baseFreq = 450;
    const pitchOffset = index * 40; // Escalating pitch across tiles in guess row
    this.playTone(baseFreq + pitchOffset, 'sine', 0.09, 0.12);
  }

  /**
   * Win Sequence: Ascending chord sequence (C5, E5, G5, C6).
   */
  playWinSequence() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.audioCtx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, 'triangle', 0.25, 0.15);
      }, idx * 100);
    });
  }

  /**
   * Game Over Sequence: Descending sawtooth tone series (300Hz -> 260Hz -> 220Hz).
   */
  playGameOverSequence() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.audioCtx) return;

    const notes = [300, 260, 220];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, 'sawtooth', 0.3, 0.1);
      }, idx * 160);
    });
  }
}

// Make singleton instance available globally
window.soundEngine = new SoundEngine();
