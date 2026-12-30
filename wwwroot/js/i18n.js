// 中文的靜態文字以 index.html 為準，字典只放 JS 產生的文字；英文則兩者都放
const MESSAGES = {
  zh: {
    'hud.round': '第 {n} 回合 · 需命中 {need}',
    'hud.reloading': '換彈中…',
    'hud.reloadHint': '按右鍵換彈',
    'banner.round': '第 {n} 回合',
    'banner.escaped': '飛走了！',
    'banner.perfect': '完美！+{bonus}',
    'banner.pass': '過關！ {hits} / {total}',
    'banner.pierce': '貫穿 ×{n}！',
    'double.name': '雙管獵槍', 'double.short': '雙管',
    'revolver.name': '左輪手槍', 'revolver.short': '左輪',
    'shotgun.name': '霰彈槍', 'shotgun.short': '霰彈',
    'thompson.name': '湯普生衝鋒槍', 'thompson.short': '湯普生',
    'barrett.name': '巴雷特狙擊槍', 'barrett.short': '巴雷特',
    'kunai.name': '忍者苦無', 'kunai.short': '苦無',
    'shuriken.name': '十字飛鏢', 'shuriken.short': '飛鏢',
    'stone.name': '石頭', 'stone.short': '石頭',
  },
  en: {
    'hud.round': 'Round {n} · {need} hits needed',
    'hud.reloading': 'Reloading…',
    'hud.reloadHint': 'Right-click to reload',
    'banner.round': 'Round {n}',
    'banner.escaped': 'Got away!',
    'banner.perfect': 'Perfect! +{bonus}',
    'banner.pass': 'Round clear! {hits} / {total}',
    'banner.pierce': 'Pierced ×{n}!',
    'double.name': 'Double Barrel', 'double.short': 'Double',
    'revolver.name': 'Revolver', 'revolver.short': 'Revolver',
    'shotgun.name': 'Pump Shotgun', 'shotgun.short': 'Shotgun',
    'thompson.name': 'Thompson SMG', 'thompson.short': 'Thompson',
    'barrett.name': 'Barrett Sniper', 'barrett.short': 'Barrett',
    'kunai.name': 'Kunai', 'kunai.short': 'Kunai',
    'shuriken.name': 'Shuriken', 'shuriken.short': 'Shuriken',
    'stone.name': 'Stone', 'stone.short': 'Stone',

    'page.title': 'Lakeside Duck Hunt · Autumn at the Lake',
    'hud.score': 'Score',
    'hud.best': 'Best',
    'hud.hits': 'Hits',
    'hud.mute': 'Mute (M)',
    'title.heading': 'Lakeside Duck Hunt',
    'title.lead': 'An autumn dusk in the English Lake District, and mallards are rising from the reeds.',
    'title.aim': 'Move the mouse to aim, left-click to shoot or throw; <b>right-click to reload</b> (or <kbd>R</kbd>)',
    'title.weapons': '<kbd>1</kbd>–<kbd>8</kbd> or wheel to switch: Double, Revolver, Shotgun, Thompson, Barrett, Kunai, Shuriken, Stone',
    'title.barrett': 'The Barrett pierces several ducks; hold <kbd>Shift</kbd> or the middle button for the 4× scope',
    'title.throwables': 'Kunai, shuriken and stones take time to fly, so lead your target; they also score the most',
    'title.rounds': 'Ten ducks per round; hit enough to advance',
    'title.keys': '<kbd>P</kbd> Pause　<kbd>M</kbd> Mute',
    'title.start': 'Start Hunting',
    'title.author': 'Duck hunting game fan. I’m akirajnn, come say hi!',
    'pause.heading': 'Paused',
    'pause.resume': 'Resume',
    'over.eyebrow': 'The sun has set',
    'over.heading': 'Hunt Over',
    'over.score': 'Score',
    'over.round': 'You made it to round <span id="final-round">1</span>',
    'over.newBest': 'New best!',
    'over.restart': 'Play Again',
  },
};

function detectLang() {
  const wanted = [new URLSearchParams(location.search).get('lang'), ...(navigator.languages ?? [navigator.language])];
  for (const tag of wanted) {
    const base = tag?.toLowerCase().split('-')[0];
    if (Object.hasOwn(MESSAGES, base)) return base;
  }
  return 'en';
}

export const lang = detectLang();

export function t(key, params = {}) {
  return MESSAGES[lang][key].replace(/\{(\w+)\}/g, (_, name) => params[name]);
}

// 會替換 innerHTML，須在取得元素參照之前呼叫
export function translatePage() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : lang;
  if (lang === 'zh') return;
  for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
}
