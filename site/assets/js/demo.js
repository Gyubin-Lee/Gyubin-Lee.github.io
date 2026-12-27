(() => {
  'use strict';

  // The demo section: a strip of videos and one listening console.
  // Clips are found by name: media/<example id>/<method id>.mp4
  const { build, element, gallery } = window.listening;
  const { examples, methods, more, less } = gallery;
  const root = document.getElementById('gallery');
  const strip = element('div', 'strip');
  const holder = element('div', 'listen');
  const loop = document.getElementById('loop');
  holder.classList.toggle('notes-right', gallery.notes === 'right');
  let player;
  let open = false;

  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Choose a video');

  const buttons = examples.map(example => {
    const image = element('img');
    image.src = `media/${example.id}/poster.jpg`;
    image.alt = '';
    image.loading = 'lazy';
    const button = element('button', 'strip-item', image,
      element('span', 'strip-name', element('span', 'strip-old', example.old), ' → ', element('strong', '', example.new)));
    button.type = 'button';
    button.addEventListener('click', () => choose(example));
    strip.append(button);
    return button;
  });

  function choose(example) {
    for (const video of document.querySelectorAll('video')) video.pause();
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(examples[i] === example)));

    const notes = element('div', 'listen-notes',
      element('h3', '', element('span', 'strip-old', example.source), ' → ', example.target),
      element('p', '', element('strong', '', 'Listen for: '), example.listen));
    if (example.note) notes.append(element('p', 'listen-note', example.note));

    player = build(holder, {
      layout: 'lanes',
      poster: `media/${example.id}/poster.jpg`,
      picture: example.picture,
      event: example.event,
      bands: example.bands || [],
      more,
      less,
      takes: methods.filter(method => example.waves[method.id]).map(method => ({
        ...method, clip: `${example.id}/${method.id}`, wave: example.waves[method.id]
      }))
    }, { notes, loop: () => loop.checked, open: () => open, onOpen: on => { open = on; } });
  }

  loop.addEventListener('change', () => player.setLoop(loop.checked));
  root.replaceChildren(strip, holder);
  choose(examples[0]);
  document.getElementById('loop-switch').hidden = false;
})();
