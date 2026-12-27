(() => {
  'use strict';

  const root = document.documentElement;
  const status = document.getElementById('deck-status');
  const loaded = { a: '01', b: '03' };
  const radios = document.querySelectorAll('[data-deck-radio]');

  // Keep navigation separate from the two independent deck selections.
  function selectDeck(deck, announce = true) {
    root.dataset.activeDeck = deck;
    for (const radio of radios) radio.checked = radio.value === deck;

    // The CSS animation only exists on the active record with motion enabled.
    // Restart it even when another pad on the same deck is pressed.
    const record = document.querySelector('.deck-' + deck + ' .vinyl-spin');
    for (const animation of record.getAnimations()) {
      animation.currentTime = 0;
      animation.play();
    }
    if (announce) {
      const title = document.getElementById('pub-' + loaded[deck]).textContent;
      status.replaceChildren('Deck ' + deck.toUpperCase() + ' loaded ' + loaded[deck] + ' — ' + title);
    }
  }

  function loadPaper(deck, number) {
    const screen = document.getElementById('screen-' + deck);
    const title = document.getElementById('pub-' + number);
    const paper = title.closest('article');
    const award = paper.querySelector('.pub-award');
    const links = paper.querySelector('.pub-links');

    // Keep display metadata and links in sync with the publication list.
    const line = document.createElement('div');
    line.className = 'screen-line';
    const label = document.createElement('span');
    label.className = 'screen-label';
    label.textContent = 'Deck ' + deck.toUpperCase() + ' / ' + number;
    line.append(label);
    if (award) line.append(award.cloneNode(true));
    const name = document.createElement('p');
    name.className = 'screen-title';
    name.textContent = title.textContent;
    screen.replaceChildren(line, name,
      paper.querySelector('.pub-venue').cloneNode(true),
      paper.querySelector('.genre').cloneNode(true)
    );
    if (links) screen.append(links.cloneNode(true));

    document.querySelector('.deck-' + deck + ' .label-number').textContent = number;
    paper.parentElement.querySelector('[aria-current]')?.removeAttribute('aria-current');
    paper.setAttribute('aria-current', 'true');
    loaded[deck] = number;
    for (const control of document.querySelectorAll('button[aria-controls="' + screen.id + '"]')) {
      control.setAttribute('aria-pressed', String(control.value === number));
    }
  }

  function loadButton(deck, number, text, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = number;
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', 'screen-' + deck);
    button.addEventListener('click', () => {
      // Some browsers do not focus buttons on pointer activation.
      button.focus({ preventScroll: true });
      loadPaper(deck, number);
      selectDeck(deck);
    });
    return button;
  }

  // Without JS the pads remain links and the publication headings stay plain text.
  for (const link of document.querySelectorAll('a[data-pad]')) {
    const deck = link.closest('[data-deck]').dataset.deck;
    const number = link.dataset.pad;
    const pad = loadButton(deck, number, number, link.getAttribute('aria-label'));
    pad.className = link.className;
    pad.dataset.pad = number;
    link.replaceWith(pad);

    const title = document.getElementById('pub-' + number);
    const label = 'Load ' + number + ' on Deck ' + deck.toUpperCase() + ' — ' + title.textContent;
    const track = loadButton(deck, number, title.textContent, label);
    track.className = 'load-track';
    title.replaceChildren(track);

    // Extend pointer activation to the row without covering links or text selection.
    title.closest('article').addEventListener('click', event => {
      if (event.target.closest('a, button') || !window.getSelection().isCollapsed) return;
      track.click();
    });
  }
  for (const radio of radios) {
    radio.addEventListener('change', () => selectDeck(radio.value));
  }
  for (const deck of Object.keys(loaded)) loadPaper(deck, loaded[deck]);
  selectDeck('a', false);

  // Keep groups expanded and readable when scripting is unavailable.
  for (const heading of document.querySelectorAll('.arrangement h3')) {
    const tracks = heading.nextElementSibling;
    tracks.id = heading.parentElement.id + '-tracks';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = heading.textContent;
    toggle.setAttribute('aria-controls', tracks.id);
    toggle.setAttribute('aria-expanded', 'true');
    toggle.addEventListener('click', () => {
      tracks.hidden = !tracks.hidden;
      toggle.setAttribute('aria-expanded', String(!tracks.hidden));
    });
    heading.replaceChildren(toggle);
  }

  // The static arrangement covers the profile's latest month, December 2026.
  // Extend its ruler as time passes without changing any entry or closing an open clip.
  const years = document.querySelector('.years');
  const now = new Date();
  const firstYear = Number(years.firstElementChild.textContent);
  const lastYear = Number(years.lastElementChild.textContent);
  if (now.getFullYear() > lastYear) {
    for (let year = lastYear + 1; year <= now.getFullYear(); year++) {
      const tick = document.createElement('span');
      tick.textContent = year;
      years.append(tick);
    }
    const months = (now.getFullYear() - firstYear) * 12 + now.getMonth() + 1;
    document.querySelector('.arrangement').style.setProperty('--months', months);
  }
})();
