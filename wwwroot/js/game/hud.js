import { GAME } from '../config.js';
import { t, translatePage } from '../i18n.js';

const $ = (id) => document.getElementById(id);
const THREE_clamp = (v) => Math.min(Math.max(v, 0), 1);

export function createHud() {
  translatePage();
  const el = {
    score: $('score'), best: $('best'), round: $('round'),
    tally: $('tally'), banner: $('banner'),
    flash: $('flash'), crosshair: $('crosshair'),
    title: $('screen-title'), pause: $('screen-pause'), over: $('screen-over'),
    finalScore: $('final-score'), finalRound: $('final-round'), newBest: $('new-best'),
    hud: $('hud'), mute: $('btn-mute'), scope: $('scope'), scopeMag: $('scope-mag'),
    slots: $('weapon-slots'), ammoPanel: $('ammo-panel'), weaponName: $('weapon-name'),
    ammoIcons: $('ammo-icons'), ammoCount: $('ammo-count'), ammoHint: $('ammo-hint'),
  };

  for (let i = 0; i < GAME.ducksPerRound; i++) el.tally.appendChild(Object.assign(document.createElement('i'), { className: 'mark' }));

  let bannerTimer = 0;
  let selectHandler = () => {};
  let reloadHandler = () => {};
  let iconWeapon = null;
  const fmt = (n) => n.toLocaleString('en-GB');

  el.slots.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) { e.stopPropagation(); selectHandler(Number(b.dataset.i)); }
  });
  el.ammoPanel.addEventListener('pointerdown', (e) => { e.stopPropagation(); reloadHandler(); });

  return {
    el,
    onSelectWeapon(fn) { selectHandler = fn; },
    onReload(fn) { reloadHandler = fn; },
    setScore(n) { el.score.textContent = fmt(n); },
    setBest(n) { el.best.textContent = fmt(n); },
    setRound(n, need) { el.round.textContent = t('hud.round', { n, need }); el.tally.dataset.need = need; this.setNeed(need); },
    setNeed(need) {
      [...el.tally.children].forEach((m, i) => m.classList.toggle('need', i === need - 1));
    },
    setWeapon(list, index) {
      if (!el.slots.children.length) {
        list.forEach((w, i) => {
          const b = document.createElement('button');
          b.dataset.i = i;
          b.innerHTML = `<kbd>${i + 1}</kbd>${w.short}<small>×${w.scoreMult}</small>`;
          el.slots.appendChild(b);
        });
      }
      [...el.slots.children].forEach((b, i) => b.classList.toggle('active', i === index));
    },
    // 彈藥欄：少量彈藥用圖示，衝鋒槍用彈匣條
    setAmmo(weapon, n, reloading) {
      el.weaponName.textContent = weapon.name;
      if (iconWeapon !== weapon) {
        iconWeapon = weapon;
        el.ammoIcons.className = `style-${weapon.ammoStyle}`;
        el.ammoIcons.innerHTML = weapon.ammoStyle === 'bar'
          ? '<span class="bar"><span></span></span>'
          : Array.from({ length: weapon.capacity }, () => '<i></i>').join('');
      }
      if (weapon.ammoStyle === 'bar') {
        el.ammoIcons.querySelector('.bar span').style.width = `${(n / weapon.capacity) * 100}%`;
      } else {
        [...el.ammoIcons.children].forEach((s, i) => s.classList.toggle('spent', i >= n));
      }
      el.ammoCount.textContent = `${n} / ${weapon.capacity}`;
      el.ammoPanel.classList.toggle('reloading', reloading);
      el.ammoPanel.classList.toggle('empty', n === 0 && !reloading);
      if (reloading) el.ammoHint.textContent = t('hud.reloading');
      else if (el.ammoHint.textContent === t('hud.reloading')) el.ammoHint.textContent = '';
    },
    ammoHint(text) {
      if (!el.ammoPanel.classList.contains('reloading')) el.ammoHint.textContent = text;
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
    muzzleFlash(weapon) {
      if (!weapon?.auto) {
        el.flash.classList.remove('on');
        void el.flash.offsetWidth;
        el.flash.classList.add('on');
      }
      el.crosshair.classList.remove('kick');
      void el.crosshair.offsetWidth;
      el.crosshair.classList.add('kick');
    },
    hitMarker() {
      el.crosshair.classList.remove('hit');
      void el.crosshair.offsetWidth;
      el.crosshair.classList.add('hit');
    },
    // 瞄準鏡畫面：k 為開鏡程度，mag 為倍率
    setScope(k, mag) {
      const o = THREE_clamp((k - 0.45) / 0.55);
      el.scope.style.opacity = o;
      el.scope.style.setProperty('--lens', `${1.25 - 0.25 * o}`);
      el.scopeMag.textContent = mag ? `${mag}×` : '';
      el.crosshair.classList.toggle('scoped', k > 0.45);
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
