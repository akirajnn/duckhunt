import { GAME } from '../config.js';
import { t } from '../i18n.js';
import { Duck } from './duck.js';
import { loadBest, saveBest } from './storage.js';

// 遊戲狀態機：title → intro → wave ⇄ waveEnd → roundEnd → (intro | over)
export class Game {
  constructor({ scene, hud, audio, effects }) {
    Object.assign(this, { scene, hud, audio, effects });
    this.state = 'title';
    this.paused = false;
    this.ducks = [];
    this.best = loadBest();
    hud.setBest(this.best);
    hud.show(hud.el.title);
  }

  start() {
    this.audio.unlock();
    this.clearDucks();
    this.score = 0;
    this.round = 1;
    this.combo = 0;
    this.hud.setScore(0);
    this.hud.show(null);
    this.paused = false;
    this.beginRound();
  }

  beginRound() {
    this.spawned = 0;
    this.hits = 0;
    this.tally = [];
    this.need = GAME.passThreshold(this.round);
    this.hud.setRound(this.round, this.need);
    this.hud.setTally(this.tally);
    this.hud.banner(t('banner.round', { n: this.round }), 2, 'big');
    this.audio.jingle('start');
    this.setState('intro', 2.2);
  }

  setState(state, timer = 0) {
    this.state = state;
    this.timer = timer;
  }

  startWave() {
    const remaining = GAME.ducksPerRound - this.spawned;
    const count = remaining >= 2 && Math.random() < GAME.doubleChance(this.round) ? 2 : 1;
    this.wave = [];
    for (let i = 0; i < count; i++) {
      const d = new Duck(this.scene, GAME.duckSpeed(this.round), this.effects, this.audio);
      d.tallyIndex = this.spawned++;
      this.tally[d.tallyIndex] = 'active';
      this.wave.push(d);
      this.ducks.push(d);
    }
    this.hud.setTally(this.tally);
    this.setState('wave', GAME.waveTimeout(this.round));
  }

  endWave() {
    let escaped = false;
    for (const d of this.wave) {
      if (d.alive) { d.escape(); escaped = true; }
      if (this.tally[d.tallyIndex] === 'active') this.tally[d.tallyIndex] = 'miss';
    }
    if (escaped) this.hud.banner(t('banner.escaped'), 1.4);
    this.hud.setTally(this.tally);
    this.setState('waveEnd', escaped ? 2 : 1.4);
  }

  endRound() {
    const perfect = this.hits === GAME.ducksPerRound;
    if (this.hits >= this.need) {
      if (perfect) {
        const bonus = 10000 * this.round;
        this.addScore(bonus);
        this.hud.banner(t('banner.perfect', { bonus: bonus.toLocaleString('en-GB') }), 2.4, 'big');
        this.audio.jingle('perfect');
      } else {
        this.hud.banner(t('banner.pass', { hits: this.hits, total: GAME.ducksPerRound }), 2.2, 'big');
        this.audio.jingle('pass');
      }
      this.round++;
      this.setState('roundEnd', 2.6);
    } else {
      this.gameOver();
    }
  }

  gameOver() {
    this.audio.jingle('fail');
    const isBest = this.score > this.best;
    if (isBest) { this.best = this.score; saveBest(this.best); this.hud.setBest(this.best); }
    this.hud.el.finalScore.textContent = this.score.toLocaleString('en-GB');
    this.hud.el.finalRound.textContent = this.round;
    this.hud.el.newBest.hidden = !isBest;
    this.hud.show(this.hud.el.over);
    this.setState('over');
  }

  addScore(n) {
    this.score += n;
    this.hud.setScore(this.score);
  }

  // 即時命中武器：ray 為世界座標射線；pierce 的武器會貫穿射線上所有鴨子
  shoot(ray, weapon) {
    if (this.paused || this.state !== 'wave') return false;
    const targets = this.wave
      .filter((d) => d.alive && d.hitTest(ray, weapon.hitRadius))
      .sort((a, b) => a.pos.distanceToSquared(ray.origin) - b.pos.distanceToSquared(ray.origin));
    if (!targets.length) { this.miss(); return false; }
    const hits = weapon.pierce ? targets : targets.slice(0, 1);
    for (const d of hits) this.hitDuck(d, weapon);
    if (hits.length > 1) this.hud.banner(t('banner.pierce', { n: hits.length }), 1.4, 'big');
    return true;
  }

  // 命中一隻鴨（子彈或投擲物）
  hitDuck(duck, weapon) {
    if (!duck.alive || !this.wave.includes(duck)) return false;
    duck.shoot();
    this.hits++;
    this.tally[duck.tallyIndex] = 'hit';
    this.hud.setTally(this.tally);
    this.hud.hitMarker();
    this.addScore(Math.round((GAME.baseScore * this.round + this.combo * GAME.comboBonus) * weapon.scoreMult));
    this.combo++;
    if (this.state === 'wave' && this.wave.every((d) => !d.alive)) this.endWave();
    return true;
  }

  miss() {
    this.combo = 0;
  }

  togglePause() {
    if (['title', 'over'].includes(this.state)) return;
    this.paused = !this.paused;
    this.hud.show(this.paused ? this.hud.el.pause : null);
  }

  clearDucks() {
    for (const d of this.ducks) d.dispose();
    this.ducks = [];
    this.wave = [];
  }

  update(dt, time) {
    if (this.paused) return;
    for (let i = this.ducks.length - 1; i >= 0; i--) {
      const d = this.ducks[i];
      d.update(dt, time);
      if (d.state === 'gone') { d.dispose(); this.ducks.splice(i, 1); }
    }

    if (this.state === 'title' || this.state === 'over') return;
    this.timer -= dt;
    switch (this.state) {
      case 'intro':
        if (this.timer <= 0) this.startWave();
        break;
      case 'wave':
        if (this.timer <= 0) this.endWave();
        break;
      case 'waveEnd':
        if (this.timer <= 0) {
          if (this.spawned < GAME.ducksPerRound) this.startWave();
          else this.endRound();
        }
        break;
      case 'roundEnd':
        if (this.timer <= 0) this.beginRound();
        break;
    }
  }
}
