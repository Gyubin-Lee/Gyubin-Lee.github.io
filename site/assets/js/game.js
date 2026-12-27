(() => {
  'use strict';

  const game = document.querySelector('.music-game');
  const panel = game.querySelector('#game-panel');
  const openButton = game.querySelector('.game-open');
  const skipButton = game.querySelector('.game-skip');
  const playButton = game.querySelector('#play-challenge');
  const keys = [...game.querySelectorAll('.piano button')];
  const result = game.querySelector('#game-result');
  const notes = game.querySelector('#notes');
  const frequencies = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88];
  const sessionKey = 'musical-recaptcha:seen';
  const testHash = '#musical-recaptcha';
  let melody = [];
  let answer = [];
  let audio;
  let source;
  let seen = false;

  // Match the original mono sawtooth and linear attack/decay, without bot noise.
  function render(sequence, challenge) {
    const rate = 44100;
    const duration = 0.4 * rate;
    const attack = 0.02 * rate;
    const gap = challenge ? 0.2 * rate : 0;
    const padding = challenge ? 0.5 * rate : 0;
    const peak = challenge ? 0.5 : 0.7;
    const buffer = audio.createBuffer(1, 2 * padding + sequence.length * (duration + gap), rate);
    const data = buffer.getChannelData(0);
    sequence.forEach((index, n) => {
      const start = padding + n * (duration + gap);
      for (let i = 0; i < duration; i++) {
        const phase = i * frequencies[index] / rate;
        const wave = 2 * (phase - Math.floor(phase + 0.5));
        const envelope = i < attack ? i / attack : (duration - i) / (duration - attack);
        data[start + i] = wave * peak * envelope;
      }
    });
    return buffer;
  }

  function stopSound() {
    if (source) {
      source.onended = null;
      source.stop();
      source = null;
    }
    playButton.textContent = 'Play Challenge';
    playButton.removeAttribute('aria-disabled');
  }

  // Only explicit button presses enter this function.
  async function play(sequence, challenge = false) {
    if (playButton.hasAttribute('aria-disabled')) return;
    stopSound();
    let sound;
    try {
      audio ??= new AudioContext();
      sound = audio.createBufferSource();
      sound.buffer = render(sequence, challenge);
      sound.connect(audio.destination);
      source = sound;
      if (challenge) {
        playButton.setAttribute('aria-disabled', 'true');
        playButton.textContent = 'Playing...';
      }
      sound.onended = () => {
        if (source !== sound) return;
        source = null;
        stopSound();
      };
      sound.start();
      if (audio.state !== 'running') await audio.resume();
    } catch {
      if (sound && source !== sound) return;
      sound?.disconnect();
      source = null;
      stopSound();
      result.textContent = 'Audio unavailable. Please try again.';
    }
  }

  function reset(message = '') {
    stopSound();
    answer = [];
    notes.textContent = '';
    result.textContent = message;
    if (message) result.scrollIntoView({ block: 'nearest' });
  }

  playButton.addEventListener('click', () => {
    if (playButton.hasAttribute('aria-disabled')) return;
    reset();
    if (!melody.length) {
      melody = Array.from({ length: 5 }, () => Math.floor(Math.random() * keys.length));
    }
    play(melody, true);
  });

  game.querySelector('#play-c').addEventListener('click', () => play([0]));
  keys.forEach((key, index) => {
    key.addEventListener('click', () => {
      if (playButton.hasAttribute('aria-disabled')) return;
      result.textContent = '';
      play([index]);
      if (answer.length < 5) {
        answer.push(index);
        notes.textContent = answer.map(i => keys[i].textContent).join(' ');
      }
    });
    key.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      keys[(index + step + keys.length) % keys.length].focus();
    });
  });

  game.querySelector('#reset').addEventListener('click', () => reset());
  game.querySelector('#submit-answer').addEventListener('click', () => {
    if (answer.length !== 5) {
      result.textContent = 'Please enter all 5 notes.';
      result.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (!melody.length) {
      reset('Play Challenge');
      return;
    }
    const correct = answer.every((note, i) => note === melody[i]);
    melody = [];
    if (!correct) {
      reset('Incorrect. Please try again.');
      playButton.focus();
      return;
    }
    reset('Verification successful!');
    panel.hidden = true;
    skipButton.textContent = 'Done';
    skipButton.focus();
  });

  function expand() {
    openButton.hidden = true;
    panel.hidden = false;
    playButton.focus({ preventScroll: true });
    game.scrollTop = 0;
  }

  function dismiss() {
    game.close();
    reset();
    audio?.close();
    audio = null;
    melody = [];
    panel.hidden = true;
    if (location.hash === testHash) history.replaceState(history.state, '', location.pathname + location.search);
  }

  openButton.addEventListener('click', expand);
  skipButton.addEventListener('click', dismiss);
  game.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  game.addEventListener('click', event => {
    if (event.target !== game) return;
    const { left, right, top, bottom } = game.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right ||
        event.clientY < top || event.clientY > bottom) dismiss();
  });
  // Keep keyboard navigation inside the dialog even at the browser chrome boundary.
  game.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const buttons = [...game.querySelectorAll('button')].filter(button => button.offsetHeight);
    const first = buttons[0];
    const last = buttons.at(-1);
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });

  function show() {
    if (game.open) return;
    clearTimeout(timer);
    seen = true;
    try { sessionStorage.setItem(sessionKey, '1'); } catch { /* Keep page-local state. */ }
    reset();
    melody = [];
    skipButton.textContent = 'Skip';
    panel.hidden = true;
    openButton.hidden = false;
    // Keep the page at its original width while the dialog uses the full viewport.
    document.body.style.setProperty('--scrollbar-width', (innerWidth - document.documentElement.clientWidth) + 'px');
    game.showModal();
  }

  // Count only visible time after the introduction first enters the viewport.
  let remaining = 18000 + Math.floor(Math.random() * 24001);
  let started;
  let timer;
  let introSeen = false;
  try { seen = sessionStorage.getItem(sessionKey) === '1'; } catch { /* Storage is optional. */ }

  function schedule() {
    if (!introSeen || seen) return;
    if (document.hidden) {
      clearTimeout(timer);
      if (started !== undefined) remaining -= performance.now() - started;
      started = undefined;
    } else if (started === undefined) {
      started = performance.now();
      timer = setTimeout(show, remaining);
    }
  }

  function checkHash() {
    if (location.hash === testHash) show();
  }
  window.addEventListener('hashchange', checkHash);
  checkHash();
  if (!seen) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      introSeen = true;
      observer.disconnect();
      schedule();
    });
    observer.observe(document.querySelector('.bio'));
    document.addEventListener('visibilitychange', schedule);
  }
})();
