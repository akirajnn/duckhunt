import { GAME } from '../config.js';

const $ = (id) => document.getElementById(id);

export function createHud() {
  const el = {
    score: $('score'), best: $('best'), round: $('round'),
    shells: $('shells'), tally: $('tally'), banner: $('banner'),
    flash: $('flash'), crosshair: $('crosshair'),
    title: $('screen-title'), pause: $('screen-pause'), over: $('screen-over'),
    finalScore: $('final-score'), finalRound: $('final-round'), newBest: $('new-best'),
    hud: $('hud'), mute: $('btn-mute'),
  };

  for (let i = 0; i < GAME.shotsPerWave; i++) el.shells.appendChild(Object.assign(document.createElement('i'), { className: 'shell' }));
  for (let i = 0; i < GAME.ducksPerRound; i++) el.tally.appendChild(Object.assign(document.createElement('i'), { className: 'mark' }));

  let bannerTimer = 0;
  const fmt = (n) => n.toLocaleString('en-GB');

  return {
    el,
    setScore(n) { el.score.textContent = fmt(n); },
    setBest(n) { el.best.textContent = fmt(n); },
    setRound(n, need) { el.round.textContent = `第 ${n} 回合 · 需命中 ${need}`; el.tally.dataset.need = need; this.setNeed(need); },
    setNeed(need) {
      [...el.tally.children].forEach((m, i) => m.classList.toggle('need', i === need - 1));
    },
    setShells(n) {
      [...el.shells.children].forEach((s, i) => s.classList.toggle('spent', i >= n));
    },
    // states: array of 'pending' | 'active' | 'hit' | 'miss'
    setTally(states) {
      [...el.tally.children].forEach((m, i) => { m.dataset.state = states[i] || 'pending'; });
    },
    banner(text, seconds = 1.6, kind = '') {
      el.banner.textContent = text;
      el.banner.className = `show ${kind}`;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { el.banner.className = ''; }, seconds * 1000);
    },
    muzzleFlash() {
      el.flash.classList.remove('on');
      void el.flash.offsetWidth;
      el.flash.classList.add('on');
      el.crosshair.classList.remove('kick');
      void el.crosshair.offsetWidth;
      el.crosshair.classList.add('kick');
    },
    hitMarker() {
      el.crosshair.classList.remove('hit');
      void el.crosshair.offsetWidth;
      el.crosshair.classList.add('hit');
    },
    moveCrosshair(x, y) { el.crosshair.style.transform = `translate(${x}px, ${y}px)`; },
    show(screen) {
      for (const s of [el.title, el.pause, el.over]) s.classList.toggle('visible', s === screen);
      el.hud.classList.toggle('visible', screen !== el.title);
      el.crosshair.classList.toggle('off', !!screen);
    },
    setMuted(m) { el.mute.textContent = m ? '🔇' : '🔊'; },
  };
}
