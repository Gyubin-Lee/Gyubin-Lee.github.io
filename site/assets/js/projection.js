(() => {
  'use strict';

  // One step of TAP-Foley. The horizontal axis goes from the new sound to the old sound.
  // All positions are percentages of the width.
  const plane = document.getElementById('projection');
  const slider = document.getElementById('pull');
  const state = document.getElementById('pull-state');
  const steps = [...document.querySelectorAll('.steps li')];
  const LINE = 45;
  const LANDING = 36;
  const AXES = 'One step of TAP-Foley. The horizontal direction goes from cow to rooster. A dashed line marks the prediction from the text “cattle mooing” only.';

  // The description for screen readers says the same as the picture.
  function describe() {
    const pull = Number(slider.value);
    const step = plane.dataset.step;
    const place = pull > 3 ? 'on the rooster side of the line' : pull > -4 ? 'on the line' : 'on the cow side of the line';
    const text = [AXES];
    text.push('An arrow shows the direction from “cattle mooing” only to “chicken crowing” only.');
    if (step !== '1') text.push(`With the video, the prediction is ${place}.`);
    if (step === '3') {
      text.push(LINE + pull * 0.36 > LANDING
        ? 'TAP-Foley moves it to a point slightly on the cow side of the line.'
        : 'TAP-Foley does not move it.');
    }
    plane.setAttribute('aria-label', text.join(' '));
  }

  function draw() {
    const pull = Number(slider.value);
    const x = LINE + pull * 0.36;
    plane.style.setProperty('--x', x);
    plane.classList.toggle('no-pull', pull <= 3);
    plane.classList.toggle('no-push', x <= LANDING);
    plane.classList.toggle('tight', x - LANDING < 14);
    state.textContent = pull > 55 ? 'Strong pull toward the rooster: large correction.'
      : pull > 3 ? 'Weak pull toward the rooster: small correction.'
      : pull > -4 ? 'No pull: only the small margin is left.'
      : x > LANDING ? 'A little on the cow side: very small correction.'
      : 'Far enough on the cow side: no correction.';
    describe();
  }

  function show(number) {
    plane.dataset.step = number;
    describe();
    steps.forEach((item, i) => {
      item.classList.toggle('is-on', i + 1 === number);
      item.querySelector('button').setAttribute('aria-pressed', String(i + 1 === number));
    });
  }

  steps.forEach((item, i) => {
    const title = item.querySelector('strong');
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...title.childNodes);
    title.append(button);
    button.addEventListener('click', () => show(i + 1));
  });
  slider.addEventListener('input', () => {
    if (plane.dataset.step !== '3') show(3);
    draw();
  });
  document.getElementById('pull-control').hidden = false;
  document.querySelector('.steps').classList.add('is-live');
  show(3);
  draw();
})();
