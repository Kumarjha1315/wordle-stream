/**
 * Wordle Stream - Core Game Engine
 * Evaluates guesses, maintains active game state, letter status mapping, and double-pass evaluation.
 */

class WordleGame {
  constructor(wordLength = 5, isDaily = true) {
    this.wordLength = wordLength;
    this.isDaily = isDaily;
    this.maxAttempts = 6;
    
    this.targetWord = '';
    this.currentAttempt = 0;
    this.currentGuess = '';
    this.attempts = []; // Array of { word: string, evaluation: Array<'correct'|'present'|'absent'> }
    this.keyboardState = {}; // Mapping letter -> 'correct' | 'present' | 'absent'
    this.status = 'IN_PROGRESS'; // 'IN_PROGRESS' | 'WON' | 'LOST'
    this.dateStr = new Date().toDateString();

    this.init();
  }

  init() {
    if (this.isDaily) {
      this.targetWord = window.WordleDictionary.getDailyWord(this.wordLength);
    } else {
      this.targetWord = window.WordleDictionary.getRandomWord(this.wordLength);
    }

    // Try restoring saved game state for daily mode
    if (this.isDaily) {
      const saved = window.storageController.loadGameState(this.wordLength, true);
      if (saved && saved.dateStr === this.dateStr && saved.targetWord === this.targetWord) {
        this.attempts = saved.attempts || [];
        this.currentAttempt = this.attempts.length;
        this.status = saved.status || 'IN_PROGRESS';
        this.rebuildKeyboardState();
      }
    }
  }

  rebuildKeyboardState() {
    this.keyboardState = {};
    for (const attempt of this.attempts) {
      for (let i = 0; i < attempt.word.length; i++) {
        const letter = attempt.word[i];
        const state = attempt.evaluation[i];
        const current = this.keyboardState[letter];

        if (state === 'correct') {
          this.keyboardState[letter] = 'correct';
        } else if (state === 'present' && current !== 'correct') {
          this.keyboardState[letter] = 'present';
        } else if (state === 'absent' && !current) {
          this.keyboardState[letter] = 'absent';
        }
      }
    }
  }

  /**
   * Double-Pass Evaluation Algorithm as specified in PRD section 4.1
   */
  evaluateGuess(guess) {
    const targetChars = this.targetWord.split('');
    const guessChars = guess.split('');
    const result = new Array(this.wordLength).fill('absent');

    // Frequency map of available letters in target word
    const targetFreq = {};
    for (const char of targetChars) {
      targetFreq[char] = (targetFreq[char] || 0) + 1;
    }

    // PASS 1: Identify all exact GREEN (correct) matches
    for (let i = 0; i < this.wordLength; i++) {
      if (guessChars[i] === targetChars[i]) {
        result[i] = 'correct';
        targetFreq[guessChars[i]] -= 1;
      }
    }

    // PASS 2: Identify YELLOW (present) matches based on remaining frequencies
    for (let i = 0; i < this.wordLength; i++) {
      if (result[i] !== 'correct') {
        const char = guessChars[i];
        if (targetFreq[char] && targetFreq[char] > 0) {
          result[i] = 'present';
          targetFreq[char] -= 1;
        } else {
          result[i] = 'absent';
        }
      }
    }

    return result;
  }

  addLetter(letter) {
    if (this.status !== 'IN_PROGRESS') return false;
    if (this.currentGuess.length < this.wordLength) {
      this.currentGuess += letter.toUpperCase();
      return true;
    }
    return false;
  }

  deleteLetter() {
    if (this.status !== 'IN_PROGRESS') return false;
    if (this.currentGuess.length > 0) {
      this.currentGuess = this.currentGuess.slice(0, -1);
      return true;
    }
    return false;
  }

  submitGuess() {
    if (this.status !== 'IN_PROGRESS') return { valid: false, error: 'Game finished' };
    if (this.currentGuess.length !== this.wordLength) {
      return { valid: false, error: 'Not enough letters' };
    }

    const isValid = window.WordleDictionary.isValidWord(this.wordLength, this.currentGuess);
    if (!isValid) {
      return { valid: false, error: 'Not in word list' };
    }

    const evaluation = this.evaluateGuess(this.currentGuess);
    const guessWord = this.currentGuess;

    this.attempts.push({ word: guessWord, evaluation });
    this.currentAttempt += 1;
    this.currentGuess = '';

    // Update Keyboard state with priority (correct > present > absent)
    for (let i = 0; i < guessWord.length; i++) {
      const letter = guessWord[i];
      const state = evaluation[i];
      const currentState = this.keyboardState[letter];

      if (state === 'correct') {
        this.keyboardState[letter] = 'correct';
      } else if (state === 'present' && currentState !== 'correct') {
        this.keyboardState[letter] = 'present';
      } else if (state === 'absent' && !currentState) {
        this.keyboardState[letter] = 'absent';
      }
    }

    // Check Win/Loss conditions
    const isWin = evaluation.every(st => st === 'correct');
    if (isWin) {
      this.status = 'WON';
      window.storageController.recordGameResult(this.wordLength, true, this.attempts.length - 1);
    } else if (this.currentAttempt >= this.maxAttempts) {
      this.status = 'LOST';
      window.storageController.recordGameResult(this.wordLength, false, -1);
    }

    // Save Daily State
    if (this.isDaily) {
      window.storageController.saveGameState(this.wordLength, true, {
        targetWord: this.targetWord,
        attempts: this.attempts,
        status: this.status,
        dateStr: this.dateStr
      });
    }

    return {
      valid: true,
      evaluation,
      guessWord,
      attemptIndex: this.attempts.length - 1,
      isWin,
      isGameOver: this.status !== 'IN_PROGRESS'
    };
  }

  restartPractice() {
    if (this.isDaily) return;
    this.targetWord = window.WordleDictionary.getRandomWord(this.wordLength);
    this.currentAttempt = 0;
    this.currentGuess = '';
    this.attempts = [];
    this.keyboardState = {};
    this.status = 'IN_PROGRESS';
  }
}

window.WordleGame = WordleGame;
