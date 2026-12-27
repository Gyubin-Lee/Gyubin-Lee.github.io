(() => {
  'use strict';

  // The listening console: one video, several sounds. Every take is a complete clip
  // (picture and sound), so the sound never drifts from the picture.
  const LENGTH = 8;
  const FRAME = 0.03;
  const LEVELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function element(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }

  // One character is the level of 0.05 s.
  function waveform(levels, className) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${LENGTH * 20} 100`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', className);
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', [...levels].map((level, i) => {
      const half = Math.max(1.5, LEVELS.indexOf(level) / 63 * 46);
      return `M${i + 0.5} ${50 - half}V${50 + half}`;
    }).join(''));
    svg.append(path);
    return svg;
  }

  function addBands(parent, bands) {
    for (const [from, to] of bands || []) {
      const band = element('span', 'take-band');
      band.style.left = from / LENGTH * 100 + '%';
      band.style.width = (to - from) / LENGTH * 100 + '%';
      parent.append(band);
    }
  }

  // The time ruler. It names the shaded parts, for example "crow".
  function ruler(bench) {
    const scale = element('div', 'lane-scale');
    addBands(scale, bench.bands);
    const named = bench.bands.length > 5 ? [] : bench.bands;
    for (const [from, to] of named) {
      if (to - from < 0.3) continue;
      const name = element('span', 'lane-event', bench.event);
      name.style.left = (from + to) / 2 / LENGTH * 100 + '%';
      scale.append(name);
    }
    if (!named.length) scale.append(element('span', 'lane-event lane-event--first', bench.event));
    const row = element('div', 'lane-ruler', element('span', 'lane-unit', '0 to 8 s'), scale);
    row.setAttribute('aria-hidden', 'true');
    return row;
  }

  function build(root, bench, options = {}) {
    const screen = element('div', 'listen-screen');
    const list = element('div', 'listen-takes');
    const play = element('button', 'listen-play', 'Play');
    const seek = element('input', 'listen-seek');
    const time = element('span', 'listen-time');
    play.type = 'button';
    seek.type = 'range';
    seek.min = 0;
    seek.max = LENGTH;
    seek.step = 0.1;
    seek.value = 0;
    seek.setAttribute('aria-label', 'Position in seconds');
    time.setAttribute('aria-hidden', 'true');
    const message = element('p', 'listen-message');
    message.setAttribute('role', 'status');

    // The whole state: the active sound, and the time of an explained stop. The stop is
    // null, or the time that the visitor asked for after the end of a shorter clip.
    // The video elements hold the rest. refresh() derives everything that is visible.
    let active;
    let stop = null;
    let marked;
    let frame;
    let group;
    let parent = list;
    const more = element('div', 'listen-more');
    more.id = `more-${root.dataset.bench || 'gallery'}`;
    if (bench.layout === 'lanes' && bench.bands?.length) list.append(ruler(bench));

    const takes = bench.takes.map(take => {
      const video = element('video');
      video.playsInline = true;
      video.preload = 'none';
      video.poster = bench.poster;
      video.src = `media/${take.clip}.mp4`;
      video.loop = Boolean(options.loop?.());
      const full = take.full || (take.group ? `${take.name}, ${take.group}` : take.name);
      video.setAttribute('aria-label', `${bench.picture}. Sound: ${full}`);

      const icon = element('span', 'take-icon');
      icon.setAttribute('aria-hidden', 'true');
      const pick = element('button', 'take-pick', icon, element('span', 'take-name', take.name));
      pick.type = 'button';
      if (full !== take.name) pick.setAttribute('aria-label', full);
      if (take.ours) pick.append(element('span', 'take-ours', 'Ours'));
      const wave = element('div', 'take-wave');
      addBands(wave, bench.bands);
      wave.append(waveform(take.wave, 'wave'), waveform(take.wave, 'wave wave--played'), element('span', 'take-head'));
      if (end({ take }) < LENGTH) {
        const tail = element('span', 'take-tail', 'no sound');
        tail.style.left = take.length / LENGTH * 100 + '%';
        wave.append(tail);
      }
      const info = element('div', 'take-info', pick);
      if (take.detail) info.append(element('span', 'take-check', take.detail));
      for (const check of take.checks || []) {
        info.append(element('span', 'take-check ' + (check.ok ? 'is-right' : 'is-wrong'),
          element('span', 'sr-only', check.ok ? 'Yes: ' : 'No: '), check.text));
      }
      const row = element('div', 'take take--' + (take.kind || 'other'), info, wave);
      const item = { take, video, pick, row };

      // Press a name: change the sound at the same moment. Press it again: pause.
      pick.addEventListener('click', () => {
        if (item === active && !video.paused && !video.ended) video.pause();
        else choose(item, true);
      });
      // Press a waveform: play this sound from that time.
      wave.addEventListener('click', event => {
        const box = wave.getBoundingClientRect();
        choose(item, true, (event.clientX - box.left) / box.width * LENGTH);
      });
      for (const name of ['loadedmetadata', 'loadeddata', 'canplay', 'play', 'playing', 'pause', 'ended', 'timeupdate', 'seeking', 'seeked']) {
        video.addEventListener(name, refresh);
      }
      video.addEventListener('error', () => {
        if (row.querySelector('.clip-error')) return;
        info.append(element('span', 'take-check clip-error', 'This clip did not load. Reload the page.'));
        refresh();
      });
      screen.append(video);

      const target = take.more ? more : list;
      if (take.group !== group || parent !== target) {
        group = take.group;
        parent = target;
        if (group) target.append(element('p', 'take-group', element('strong', '', group), take.about || ''));
      }
      target.append(row);
      return item;
    });

    // One rule for the end: a clip has sound until its declared length, and every
    // change of the time checks this. The file itself can be a little longer.
    function end({ take }) {
      return take.length || LENGTH;
    }

    // There is no sound at this time, because the clip is shorter than the time axis.
    function missing(item, at) {
      return end(item) < LENGTH && at >= end(item);
    }

    function position() {
      return stop ?? Math.min(end(active), active.video.currentTime);
    }

    // The only place that changes the display. Every media event and every action calls it.
    function refresh() {
      // The gallery replaces a console. Late events of the old one must not change the new one.
      if (!screen.isConnected) return;
      const { video, take } = active;
      const playing = !video.paused && !video.ended;
      if (playing) stop = null;
      const last = end(active);
      const now = Math.min(last, position());

      if (marked !== active) {
        marked = active;
        for (const { pick, row } of takes) {
          pick.setAttribute('aria-pressed', String(row === active.row));
          row.classList.toggle('is-on', row === active.row);
        }
      }
      // Keep the old picture until the active clip has one. This prevents a black flash.
      const ready = (video.readyState > 1 && !video.seeking) || video.error;
      if (ready || !takes.some(item => item.video.classList.contains('is-on'))) {
        for (const item of takes) item.video.classList.toggle('is-on', item === active);
      }

      const text = stop === null ? ''
        : `${take.name} has sound only until ${last.toFixed(1)} s, so it cannot play from ${stop.toFixed(1)} s. Press Play to hear it from the start.`;
      if (message.textContent !== text) message.textContent = text;
      play.textContent = playing ? 'Pause' : 'Play';
      seek.max = last;
      seek.value = now;
      seek.setAttribute('aria-valuetext', `${now.toFixed(1)} of ${last.toFixed(1)} seconds`);
      time.textContent = now.toFixed(1) + ' s';
      root.style.setProperty('--at', now / LENGTH * 100 + '%');
      root.classList.toggle('is-playing', playing);
      cancelAnimationFrame(frame);
      if (playing) frame = requestAnimationFrame(refresh);
    }

    // The only place that sets the time. Where the clip has no sound, it stops at the end of the sound.
    function go(at, start) {
      const { video } = active;
      const target = Math.min(at, start ? end(active) - FRAME : end(active));
      stop = missing(active, at) ? at : null;
      video.preload = 'auto';
      if (Math.abs(video.currentTime - target) > 0.01) video.currentTime = target;
      if (stop !== null) video.pause();
      else if (start) video.play().catch(() => {});
    }

    // Select a sound. `at` is a time that the visitor asked for. Without it, the
    // time stays the same. Only a replay or a clip that reached its end starts again from 0.
    function choose(item, start, at) {
      let now = at;
      if (now === undefined) {
        now = active ? position() : 0;
        const ended = active && (active.video.ended || (active.video.paused && now >= end(active) - FRAME));
        if (stop === null ? ended : active === item) now = 0;
      }
      active = item;
      stop = null;
      for (const other of takes) if (other !== item) other.video.pause();
      if (start) {
        // Load the other visible sounds now, so that the next change is immediate.
        for (const other of takes) if (other.row.offsetParent) other.video.preload = 'auto';
        go(now, true);
      }
      refresh();
    }

    play.addEventListener('click', () => {
      if (active.video.paused || active.video.ended) choose(active, true);
      else active.video.pause();
    });
    seek.addEventListener('input', () => {
      go(Number(seek.value), false);
      refresh();
    });
    screen.addEventListener('click', () => play.click());

    const transport = element('div', 'listen-transport', play, seek, time);
    const main = element('div', 'listen-main', screen, transport, message);
    const desk = element('div', 'listen-desk', list);
    if (more.children.length) {
      const open = Boolean(options.open?.());
      const button = element('button', 'listen-open', '');
      button.type = 'button';
      button.setAttribute('aria-controls', more.id);
      const set = on => {
        more.hidden = !on;
        button.setAttribute('aria-expanded', String(on));
        button.textContent = on ? bench.less : bench.more;
      };
      button.addEventListener('click', () => {
        const on = more.hidden;
        set(on);
        options.onOpen?.(on);
        // A hidden sound must not stay active.
        if (!on && active.take.more) choose(takes.find(item => item.take.first) || takes[0], false);
      });
      set(open);
      desk.append(button, more);
    }
    root.replaceChildren(...(options.notes ? [options.notes] : []), main, desk);
    root.classList.add('listen--' + bench.layout, 'is-ready');
    choose(takes.find(item => item.take.first) || takes[0], false);

    return {
      setLoop(on) { for (const { video } of takes) video.loop = on; }
    };
  }

  // Only one clip on the page plays at a time.
  document.addEventListener('play', event => {
    // The event can arrive after the visitor already changed to another sound.
    if (event.target.paused) return;
    for (const video of document.querySelectorAll('video')) {
      if (video !== event.target) video.pause();
    }
  }, true);

  const data = JSON.parse(document.getElementById('demo-data').textContent);
  for (const root of document.querySelectorAll('[data-bench]')) build(root, data.benches[root.dataset.bench]);
  window.listening = { build, element, gallery: data.gallery };
})();
