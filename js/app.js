/**
 * Wordle Stream - Main UI Application Controller
 * Connects UI event listeners, keyboard input, dynamic board rendering, cascading animations, and modals.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let currentLength = 5;
  let game = null;

  // DOM Elements
  const boardContainer = document.getElementById('board-container');
  const keyboardContainer = document.getElementById('keyboard');
  const toastContainer = document.getElementById('toast-container');
  
  // Header & Controls
  const btnHelp = document.getElementById('btn-help');
  const btnStats = document.getElementById('btn-stats');
  const btnAudio = document.getElementById('btn-audio');
  const btnTheme = document.getElementById('btn-theme');
  const btnNewGame = document.getElementById('btn-new-game');
  
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const iconThemeDark = document.getElementById('icon-theme-dark');
  const iconThemeLight = document.getElementById('icon-theme-light');

  const lenBtn5 = document.getElementById('len-btn-5');
  const lenBtn6 = document.getElementById('len-btn-6');
  const lenBtn7 = document.getElementById('len-btn-7');

  // Modals
  const helpModal = document.getElementById('help-modal');
  const statsModal = document.getElementById('stats-modal');
  const btnShare = document.getElementById('btn-share');

  // --------------------------------------------------------------------------
  // 1. Initialization
  // --------------------------------------------------------------------------
  function initApp() {
    initTheme();
    initAudioUI();
    startNewGameSession();
    setupEventListeners();
  }

  function startNewGameSession() {
    game = new window.WordleGame(currentLength, false);
    renderBoardShell();
    renderKeyboard();
    restorePastAttempts();
  }

  // --------------------------------------------------------------------------
  // 2. Dynamic Board Grid Rendering & Animations
  // --------------------------------------------------------------------------
  function renderBoardShell() {
    boardContainer.innerHTML = '';
    boardContainer.className = `board-container len-${currentLength}`;

    for (let r = 0; r < game.maxAttempts; r++) {
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.rowIndex = r;

      for (let c = 0; c < currentLength; c++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.dataset.colIndex = c;
        row.appendChild(tile);
      }

      boardContainer.appendChild(row);
    }
  }

  function restorePastAttempts() {
    if (!game.attempts || game.attempts.length === 0) return;

    for (let r = 0; r < game.attempts.length; r++) {
      const attempt = game.attempts[r];
      const row = boardContainer.children[r];
      if (!row) continue;

      for (let c = 0; c < currentLength; c++) {
        const tile = row.children[c];
        tile.textContent = attempt.word[c];
        tile.classList.add('filled', attempt.evaluation[c]);
      }
    }

    updateKeyboardVisuals();

    // If restored game is already over, show stats after brief delay
    if (game.status !== 'IN_PROGRESS') {
      setTimeout(() => {
        openStatsModal();
      }, 500);
    }
  }

  function updateCurrentRowUI() {
    if (game.currentAttempt >= game.maxAttempts || game.status !== 'IN_PROGRESS') return;

    const row = boardContainer.children[game.currentAttempt];
    if (!row) return;

    const guess = game.currentGuess;
    for (let c = 0; c < currentLength; c++) {
      const tile = row.children[c];
      const char = guess[c] || '';

      if (char) {
        if (tile.textContent !== char) {
          tile.textContent = char;
          tile.classList.add('filled');
        }
      } else {
        tile.textContent = '';
        tile.classList.remove('filled');
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. Virtual Keyboard Rendering & State Updates
  // --------------------------------------------------------------------------
  const KEYBOARD_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL']
  ];

  function renderKeyboard() {
    keyboardContainer.innerHTML = '';

    KEYBOARD_ROWS.forEach(rowKeys => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'kb-row';

      rowKeys.forEach(key => {
        const btn = document.createElement('button');
        btn.className = 'key-btn';
        btn.dataset.key = key;

        if (key === 'ENTER' || key === 'DEL') {
          btn.classList.add('wide-key');
        }

        if (key === 'DEL') {
          btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/></svg>`;
        } else {
          btn.textContent = key;
        }

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          handleKeyPress(key);
        });

        rowDiv.appendChild(btn);
      });

      keyboardContainer.appendChild(rowDiv);
    });

    updateKeyboardVisuals();
  }

  function updateKeyboardVisuals() {
    const keys = keyboardContainer.querySelectorAll('.key-btn');
    keys.forEach(btn => {
      const k = btn.dataset.key;
      if (k && game.keyboardState[k]) {
        btn.classList.remove('correct', 'present', 'absent');
        btn.classList.add(game.keyboardState[k]);
      }
    });
  }

  // --------------------------------------------------------------------------
  // 4. Input Processing & Evaluation Flow
  // --------------------------------------------------------------------------
  function handleKeyPress(key) {
    if (!game || game.status !== 'IN_PROGRESS') return;

    if (key === 'ENTER') {
      submitGuessFlow();
    } else if (key === 'DEL' || key === 'BACKSPACE') {
      const deleted = game.deleteLetter();
      if (deleted) {
        window.soundEngine.playKeyDelete();
        updateCurrentRowUI();
      }
    } else if (/^[A-Z]$/i.test(key)) {
      const added = game.addLetter(key);
      if (added) {
        window.soundEngine.playKeyPress();
        updateCurrentRowUI();
      }
    }
  }

  function submitGuessFlow() {
    const currentRowIndex = game.currentAttempt;
    const row = boardContainer.children[currentRowIndex];
    const guessStr = game.currentGuess;

    const result = game.submitGuess();

    if (!result.valid) {
      // Invalid guess feedback
      showToast(result.error);
      window.soundEngine.playKeyDelete();
      if (row) {
        row.classList.add('invalid-shake');
        setTimeout(() => row.classList.remove('invalid-shake'), 500);
      }
      return;
    }

    // Cascade Row Animation Class
    row.classList.add('cascade-in');

    // Staggered 3D Tile Flip Reveal
    const tiles = row.children;
    for (let c = 0; c < currentLength; c++) {
      const tile = tiles[c];
      const state = result.evaluation[c];

      setTimeout(() => {
        tile.classList.add('flip');
        window.soundEngine.playTileReveal(c);

        setTimeout(() => {
          tile.classList.add(state);
        }, 250); // Midpoint of flip animation
      }, c * 200); // 200ms stagger between letters
    }

    const totalFlipTime = currentLength * 200 + 400;

    // After all tiles flip finish
    setTimeout(() => {
      updateKeyboardVisuals();

      if (result.isWin) {
        // Victory bounce animation
        for (let c = 0; c < currentLength; c++) {
          setTimeout(() => {
            tiles[c].classList.add('win-bounce');
          }, c * 80);
        }
        window.soundEngine.playWinSequence();
        showToast(getWinTitle(currentRowIndex + 1));
        
        setTimeout(() => {
          openStatsModal();
        }, 1500);

      } else if (result.isGameOver) {
        window.soundEngine.playGameOverSequence();
        showToast(`Target Word: ${game.targetWord}`);

        setTimeout(() => {
          openStatsModal();
        }, 1500);
      }
    }, totalFlipTime);
  }

  function getWinTitle(attempts) {
    const titles = ['Genius! 🧠', 'Magnificent! ⭐', 'Impressive! 🔥', 'Splendid! 👏', 'Great! 👍', 'Phew! 😅'];
    return titles[attempts - 1] || 'Victory!';
  }

  // --------------------------------------------------------------------------
  // 5. Toast System
  // --------------------------------------------------------------------------
  function showToast(message, duration = 2200) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, duration);
  }

  // --------------------------------------------------------------------------
  // 6. Modals & Analytics Rendering
  // --------------------------------------------------------------------------
  function openHelpModal() {
    helpModal.classList.remove('hidden');
  }

  function closeHelpModal() {
    helpModal.classList.add('hidden');
  }

  function openStatsModal() {
    document.getElementById('stats-mode-len').textContent = currentLength;
    const stats = window.storageController.getStats(currentLength);

    document.getElementById('stat-played').textContent = stats.played;
    const winPct = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
    document.getElementById('stat-win-pct').textContent = `${winPct}%`;
    document.getElementById('stat-streak').textContent = stats.currentStreak;
    document.getElementById('stat-max-streak').textContent = stats.maxStreak;

    // Render Target Word Reveal Box if game is over
    const targetRevealBox = document.getElementById('target-reveal-box');
    const targetMsg = document.getElementById('target-status-msg');
    const targetDisplay = document.getElementById('target-word-display');

    if (game.status === 'WON') {
      targetRevealBox.classList.remove('hidden');
      targetMsg.textContent = '🎉 PUZZLE SOLVED!';
      targetDisplay.textContent = game.targetWord;
    } else if (game.status === 'LOST') {
      targetRevealBox.classList.remove('hidden');
      targetMsg.textContent = '💔 TARGET WORD WAS:';
      targetDisplay.textContent = game.targetWord;
    } else {
      targetRevealBox.classList.add('hidden');
    }

    // Render Guess Distribution Chart
    renderDistributionChart(stats.guesses);

    // Hide countdown box — no daily mode
    const countdownBox = document.getElementById('countdown-box');
    countdownBox.classList.add('hidden');

    statsModal.classList.remove('hidden');
  }

  function closeStatsModal() {
    statsModal.classList.add('hidden');
  }

  function renderDistributionChart(guesses) {
    const distContainer = document.getElementById('guess-distribution');
    distContainer.innerHTML = '';

    const maxVal = Math.max(...guesses, 1);

    for (let i = 0; i < 6; i++) {
      const val = guesses[i] || 0;
      const pct = Math.max(Math.round((val / maxVal) * 100), 8);

      const row = document.createElement('div');
      row.className = 'dist-row';

      const num = document.createElement('span');
      num.className = 'dist-num';
      num.textContent = i + 1;

      const barBg = document.createElement('div');
      barBg.className = 'dist-bar-container';

      const bar = document.createElement('div');
      bar.className = 'dist-bar';
      bar.style.width = `${pct}%`;
      bar.textContent = val;

      if (game.status === 'WON' && game.attempts.length === i + 1) {
        bar.classList.add('highlight');
      }

      barBg.appendChild(bar);
      row.appendChild(num);
      row.appendChild(barBg);
      distContainer.appendChild(row);
    }
  }


  // Share result generator (Emoji block grid)
  function shareResult() {
    if (!game || game.attempts.length === 0) {
      showToast('No active result to share');
      return;
    }

    const attemptsCount = game.status === 'WON' ? game.attempts.length : 'X';
    let text = `Wordle Stream (${currentLength}-Letter) ${attemptsCount}/6\n\n`;

    game.attempts.forEach(attempt => {
      attempt.evaluation.forEach(st => {
        if (st === 'correct') text += '🟩';
        else if (st === 'present') text += '🟨';
        else text += '⬛';
      });
      text += '\n';
    });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast('Copied result to clipboard! 📋');
      }).catch(() => {
        showToast('Clipboard copy failed');
      });
    } else {
      showToast('Clipboard API not supported');
    }
  }

  // --------------------------------------------------------------------------
  // 7. Event Listeners & Hardware Key Binding
  // --------------------------------------------------------------------------
  function setupEventListeners() {
    // Hardware Keyboard Listener
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      
      // If modal is open, ignore game keys except Escape
      if (!helpModal.classList.contains('hidden') || !statsModal.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          closeHelpModal();
          closeStatsModal();
        }
        return;
      }

      if (e.key === 'Enter') {
        handleKeyPress('ENTER');
      } else if (e.key === 'Backspace') {
        handleKeyPress('DEL');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyPress(e.key.toUpperCase());
      }
    });

    // Header buttons
    btnHelp.addEventListener('click', openHelpModal);
    btnStats.addEventListener('click', openStatsModal);
    btnTheme.addEventListener('click', toggleTheme);
    btnAudio.addEventListener('click', toggleAudio);

    btnNewGame.addEventListener('click', () => {
      if (game) {
        game.restartPractice();
        renderBoardShell();
        renderKeyboard();
        showToast('New game started!');
      }
    });

    // Word Length Selection Pills
    [lenBtn5, lenBtn6, lenBtn7].forEach(pill => {
      pill.addEventListener('click', () => {
        const newLen = parseInt(pill.dataset.length, 10);
        if (newLen === currentLength) return;

        lenBtn5.classList.toggle('active', newLen === 5);
        lenBtn6.classList.toggle('active', newLen === 6);
        lenBtn7.classList.toggle('active', newLen === 7);

        currentLength = newLen;
        showToast(`Switched to ${currentLength}-Letter Mode`);
        startNewGameSession();
      });
    });

    // Close Modal Listeners
    document.querySelectorAll('.close-modal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const modalId = btn.dataset.close;
        if (modalId === 'help-modal') closeHelpModal();
        if (modalId === 'stats-modal') closeStatsModal();
      });
    });

    // Close on backdrop click
    [helpModal, statsModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.add('hidden');
          if (countdownInterval) clearInterval(countdownInterval);
        }
      });
    });

    // Share Button
    btnShare.addEventListener('click', shareResult);
  }

  // Theme Manager
  function initTheme() {
    const savedTheme = window.storageController.getTheme();
    setTheme(savedTheme);
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    window.storageController.saveTheme(theme);
    if (theme === 'light') {
      iconThemeDark.classList.add('hidden');
      iconThemeLight.classList.remove('hidden');
    } else {
      iconThemeDark.classList.remove('hidden');
      iconThemeLight.classList.add('hidden');
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }

  // Audio Manager UI Sync
  function initAudioUI() {
    const isMuted = window.soundEngine.isMuted;
    updateAudioIcons(isMuted);
  }

  function toggleAudio() {
    const isMuted = window.soundEngine.toggleMute();
    updateAudioIcons(isMuted);
    showToast(isMuted ? 'Sound Muted 🔇' : 'Sound Enabled 🔊');
  }

  function updateAudioIcons(isMuted) {
    if (isMuted) {
      iconSoundOn.classList.add('hidden');
      iconSoundOff.classList.remove('hidden');
    } else {
      iconSoundOn.classList.remove('hidden');
      iconSoundOff.classList.add('hidden');
    }
  }

  // Run app
  initApp();
});
