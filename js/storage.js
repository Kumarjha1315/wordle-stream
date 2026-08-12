/**
 * Wordle Stream - Storage Controller
 * Handles local storage state and statistical metrics per word length mode.
 */

const STORAGE_KEYS = {
  STATS_5: 'wordle_stats_5',
  STATS_6: 'wordle_stats_6',
  STATS_7: 'wordle_stats_7',
  THEME: 'wordle_theme',
  SOUND: 'wordle_sound'
};

const DEFAULT_STATS = {
  played: 0,
  wins: 0,
  currentStreak: 0,
  maxStreak: 0,
  guesses: [0, 0, 0, 0, 0, 0], // Guesses 1 to 6 count
  lastPlayedDate: null
};

class StorageController {
  getStatsKey(length) {
    return `wordle_stats_${length}`;
  }

  getGameStateKey(length, isDaily) {
    return isDaily ? `wordle_state_daily_${length}` : `wordle_state_practice_${length}`;
  }

  getStats(length) {
    try {
      const key = this.getStatsKey(length);
      const raw = localStorage.getItem(key);
      if (!raw) return { ...DEFAULT_STATS, guesses: [...DEFAULT_STATS.guesses] };
      const parsed = JSON.parse(raw);
      return {
        played: parsed.played || 0,
        wins: parsed.wins || 0,
        currentStreak: parsed.currentStreak || 0,
        maxStreak: parsed.maxStreak || 0,
        guesses: Array.isArray(parsed.guesses) && parsed.guesses.length === 6 ? parsed.guesses : [0, 0, 0, 0, 0, 0],
        lastPlayedDate: parsed.lastPlayedDate || null
      };
    } catch (e) {
      console.warn('Storage read error:', e);
      return { ...DEFAULT_STATS, guesses: [...DEFAULT_STATS.guesses] };
    }
  }

  saveStats(length, stats) {
    try {
      const key = this.getStatsKey(length);
      localStorage.setItem(key, JSON.stringify(stats));
    } catch (e) {
      console.warn('Storage write error:', e);
    }
  }

  recordGameResult(length, isWin, guessIndex, dateStr = new Date().toDateString()) {
    const stats = this.getStats(length);
    stats.played += 1;
    
    if (isWin) {
      stats.wins += 1;
      stats.currentStreak += 1;
      if (stats.currentStreak > stats.maxStreak) {
        stats.maxStreak = stats.currentStreak;
      }
      if (guessIndex >= 0 && guessIndex < 6) {
        stats.guesses[guessIndex] += 1;
      }
    } else {
      stats.currentStreak = 0;
    }
    stats.lastPlayedDate = dateStr;
    this.saveStats(length, stats);
    return stats;
  }

  saveGameState(length, isDaily, state) {
    try {
      const key = this.getGameStateKey(length, isDaily);
      localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
      console.warn('Game state save error:', e);
    }
  }

  loadGameState(length, isDaily) {
    try {
      const key = this.getGameStateKey(length, isDaily);
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('Game state load error:', e);
      return null;
    }
  }

  clearGameState(length, isDaily) {
    try {
      const key = this.getGameStateKey(length, isDaily);
      localStorage.removeItem(key);
    } catch (e) {}
  }

  getTheme() {
    try {
      return localStorage.getItem(STORAGE_KEYS.THEME) || 'dark';
    } catch (e) {
      return 'dark';
    }
  }

  saveTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch (e) {}
  }
}

window.storageController = new StorageController();
