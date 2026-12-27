(() => {
  'use strict';

  // Each page holds its own list of methods and examples.
  // Clips are found by name: media/<example id>/<method id>.mp4
  const { methods, groups } = JSON.parse(document.getElementById('demo-data').textContent);
  const list = document.getElementById('example-list');
  const loop = document.getElementById('loop');

  function element(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }

  function clip(example, method) {
    const video = element('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.muted = Boolean(method.silent);
    video.poster = `media/${example.id}/poster.jpg`;
    video.src = `media/${example.id}/${method.id}.mp4`;
    video.setAttribute('aria-label',
      [method.name, method.detail, `${example.source} to ${example.target}`].filter(Boolean).join(', '));

    const name = element('strong', '', method.name);
    const caption = element('figcaption', '', name);
    if (method.ours) name.after(element('span', 'ours-label', 'Ours'));
    if (method.detail) caption.append(element('span', 'clip-detail', method.detail));

    const figure = element('figure', 'clip-card', video, caption);
    figure.classList.toggle('ours', Boolean(method.ours));

    video.addEventListener('play', () => {
      for (const other of document.querySelectorAll('video')) {
        if (other !== video) other.pause();
      }
      figure.classList.add('playing');
    });
    for (const event of ['pause', 'ended']) {
      video.addEventListener(event, () => figure.classList.remove('playing'));
    }
    video.addEventListener('error', () => {
      if (figure.querySelector('.clip-error')) return;
      caption.append(element('span', 'clip-error', 'This clip did not load. Reload the page to try again.'));
    });
    return figure;
  }

  let count = 0;
  function row(example) {
    count += 1;
    const number = String(count).padStart(2, '0');
    const heading = element('h4', '',
      element('span', 'prompt-source', example.source),
      element('span', 'prompt-arrow', ' → '),
      element('span', 'prompt-target', example.target));
    heading.id = 'example-' + number;

    const info = element('div', 'example-info',
      element('div', 'example-prompts', element('span', 'example-num', number), heading));
    const input = methods.find(method => method.silent);
    if (input) info.append(clip(example, input));

    const clips = element('div', 'clips', ...methods.filter(method => !method.silent).map(method => clip(example, method)));
    clips.tabIndex = 0;
    clips.setAttribute('role', 'group');
    clips.setAttribute('aria-label', `Clips for example ${number}`);

    const item = element('article', 'example', info, clips);
    item.setAttribute('aria-labelledby', heading.id);
    return item;
  }

  for (const group of groups) {
    if (group.name) list.append(element('h3', 'group-name', group.name));
    list.append(...group.examples.map(row));
  }

  loop.addEventListener('change', () => {
    for (const video of document.querySelectorAll('video')) video.loop = loop.checked;
  });
  document.getElementById('examples-ui').hidden = false;
})();
