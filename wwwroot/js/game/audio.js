// Web Audio 即時合成音效，不需外部音檔
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambience = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    return true;
  }

  function noiseBuffer(seconds, brown = false) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  const noiseCache = new Map();
  function cachedNoise(seconds) {
    const key = seconds.toFixed(2);
    if (!noiseCache.has(key)) noiseCache.set(key, noiseBuffer(seconds));
    return noiseCache.get(key);
  }

  function env(gainNode, t, attack, peak, decay) {
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.exponentialRampToValueAtTime(peak, t + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function tone(type, freq, t, dur, vol, freqEnd) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    env(g, t, 0.01, vol, dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  const api = {
    unlock() {
      if (!ensure()) return;
      if (!ambience) api.startAmbience();
    },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
      return muted;
    },

    // 各武器槍聲：白噪音爆裂 + 低頻衝擊 + 湖面回音，參數依槍種調整
    gunshot(kind) {
      if (!ensure()) return;
      const P = {
        double: { dur: 0.6, lp: [5000, 280], decay: 0.48, thump: 115, vol: 1.0, echo: 0.28 },
        revolver: { dur: 0.35, lp: [8000, 900], decay: 0.26, thump: 190, vol: 0.85, echo: 0.22 },
        shotgun: { dur: 0.6, lp: [4500, 240], decay: 0.52, thump: 100, vol: 1.0, echo: 0.3 },
        thompson: { dur: 0.16, lp: [6500, 1300], decay: 0.1, thump: 160, vol: 0.5, echo: 0.1 },
        barrett: { dur: 1.2, lp: [7000, 160], decay: 0.95, thump: 70, vol: 1.2, echo: 0.42 },
      }[kind] || {};
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = cachedNoise(P.dur);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(P.lp[0], t);
      lp.frequency.exponentialRampToValueAtTime(P.lp[1], t + P.decay * 0.85);
      const g = ctx.createGain();
      env(g, t, 0.002, P.vol, P.decay);
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.28;
      const fb = ctx.createGain();
      fb.gain.value = P.echo;
      src.connect(lp).connect(g);
      g.connect(master);
      g.connect(delay).connect(fb).connect(delay);
      fb.connect(master);
      src.start(t);
      tone('sine', P.thump, t, P.decay * 0.55, P.vol * 0.9, 40);
    },

    // 投擲的破風聲：帶通雜訊由高到低掃過；飛鏢多一點金屬感
    whoosh(kind) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = cachedNoise(0.4);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.5;
      const [f0, f1] = kind === 'stone' ? [900, 250] : kind === 'shuriken' ? [4200, 1500] : [3000, 900];
      bp.frequency.setValueAtTime(f0, t);
      bp.frequency.exponentialRampToValueAtTime(f1, t + 0.3);
      const g = ctx.createGain();
      env(g, t, 0.03, kind === 'stone' ? 0.35 : 0.25, 0.3);
      src.connect(bp).connect(g).connect(master);
      src.start(t);
      if (kind === 'shuriken') tone('sine', 5200, t, 0.15, 0.025, 4800);
    },

    // 機械聲：開槍機、塞彈、泵動、彈匣、空膛
    mech(kind) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const tick = (at, f, vol, dur = 0.025) => tone('square', f, t + at, dur, vol, f * 0.6);
      const rattle = (at, dur, freq, vol) => {
        const src = ctx.createBufferSource();
        src.buffer = cachedNoise(dur);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = 2;
        const g = ctx.createGain();
        env(g, t + at, 0.005, vol, dur);
        src.connect(bp).connect(g).connect(master);
        src.start(t + at);
      };
      switch (kind) {
        case 'dry': tick(0, 2400, 0.07, 0.015); break;
        case 'open': tick(0, 900, 0.12); rattle(0.01, 0.08, 1500, 0.12); break;
        case 'close': tick(0, 1300, 0.14); tick(0.03, 700, 0.1); break;
        case 'shell': rattle(0, 0.06, 2600, 0.1); tick(0.04, 1800, 0.06); break;
        case 'spin': for (let i = 0; i < 9; i++) tick(i * 0.045, 3200 - i * 120, 0.035, 0.012); break;
        case 'pump': rattle(0, 0.09, 1200, 0.18); tick(0.02, 600, 0.12); rattle(0.14, 0.08, 1500, 0.16); tick(0.17, 900, 0.12); break;
        case 'magout': tick(0, 1100, 0.1); rattle(0.02, 0.12, 900, 0.1); break;
        case 'magin': tick(0, 700, 0.16); rattle(0, 0.06, 1800, 0.1); break;
        case 'bolt': rattle(0, 0.07, 2000, 0.14); tick(0.09, 1400, 0.14); break;
        case 'swap': rattle(0, 0.12, 700, 0.08); break;
        case 'scope': rattle(0, 0.06, 2400, 0.05); tick(0.03, 1600, 0.04, 0.015); break;
        case 'draw': rattle(0, 0.15, 3200, 0.07); tick(0.12, 2600, 0.05, 0.02); break;
        case 'pickup': rattle(0, 0.18, 600, 0.16); rattle(0.08, 0.1, 1100, 0.1); break;
        case 'thud': tone('sine', 220, t, 0.08, 0.3, 90); rattle(0, 0.05, 900, 0.15); break;
      }
    },

    // 鴨叫：鋸齒波通過帶通濾波，快速兩聲
    quack() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const st = t + i * 0.16;
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(320, st);
        o.frequency.linearRampToValueAtTime(240, st + 0.12);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100;
        bp.Q.value = 3;
        const g = ctx.createGain();
        env(g, st, 0.015, 0.12, 0.12);
        o.connect(bp).connect(g).connect(master);
        o.start(st); o.stop(st + 0.2);
      }
    },

    splash() {
      if (!ctx) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.8);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1800, t);
      bp.frequency.exponentialRampToValueAtTime(500, t + 0.5);
      const g = ctx.createGain();
      env(g, t, 0.01, 0.35, 0.6);
      src.connect(bp).connect(g).connect(master);
      src.start(t);
    },

    // 原創的簡短旋律提示
    jingle(kind) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const seqs = {
        start: [[392, 0], [523, 0.15], [659, 0.3], [784, 0.45]],
        pass: [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.4]],
        fail: [[392, 0], [349, 0.2], [311, 0.4], [262, 0.65]],
        perfect: [[523, 0], [659, 0.1], [784, 0.2], [1046, 0.3], [1318, 0.45]],
      };
      for (const [f, dt] of seqs[kind] || []) tone('triangle', f, t + dt, 0.25, 0.25);
    },

    // 環境音：風聲 + 偶爾的鳥鳴（知更鳥風格的高頻啾啾）
    startAmbience() {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(6, true);
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      const g = ctx.createGain();
      g.gain.value = 0.12;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.07;
      lfo.connect(lfoGain).connect(g.gain);
      src.connect(lp).connect(g).connect(master);
      src.start(t); lfo.start(t);
      ambience = { src };
      const chirp = () => {
        if (!muted) {
          const st = ctx.currentTime;
          const notes = 3 + Math.floor(Math.random() * 5);
          for (let i = 0; i < notes; i++) {
            const f = 2600 + Math.random() * 1800;
            tone('sine', f, st + i * 0.09, 0.07, 0.025, f * (0.8 + Math.random() * 0.5));
          }
        }
        setTimeout(chirp, 4000 + Math.random() * 9000);
      };
      setTimeout(chirp, 2500);
    },
  };
  return api;
}
