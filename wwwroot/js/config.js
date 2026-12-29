// 色票與遊戲參數集中在此，方便調整整體氛圍與難度

export const PALETTE = {
  oak: 0xc8642a,
  beech: 0x9e3b1f,
  birch: 0xe0b84a,
  evergreen: 0x2f4a35,
  larch: 0xd98e2f,
  trunk: 0x4a3426,
  birchBark: 0xe8e2d4,
  grass: 0x8f8a4c,
  grassDry: 0xa89a5b,
  grassGreen: 0x5f7040,
  bracken: 0x9a5a2a,
  rock: 0x7a7670,
  rockDark: 0x5c5955,
  water: 0x5e7c8a,
  waterDeep: 0x3e5866,
  mountainNear: 0x8a8478,
  mountainFar: 0x9aa3b4,
  skyTop: 0x6f97c4,
  skyHorizon: 0xf3c99a,
  sun: 0xffd9a0,
  fog: 0xd9c2a8,
  stone: 0x9b948a,
  slate: 0x4c5560,
  wood: 0x6b4a33,
  reed: 0xb59a5a,
};

export const WORLD = {
  waterLevel: 0,
  camera: { pos: [0, 3.2, 22], target: [0, 5.5, -20], fov: 55 },
  // 鴨子活動範圍（世界座標）
  flight: { minX: -30, maxX: 30, minY: 2.5, maxY: 20, minZ: -38, maxZ: -6 },
};

export const GAME = {
  ducksPerRound: 10,
  shotsPerWave: 3,
  baseScore: 500,
  comboBonus: 100,
  // 回合 n 需命中數
  passThreshold: (round) => Math.min(6 + Math.floor((round - 1) / 2), 9),
  // 回合 n 的鴨子速度（世界單位/秒）
  duckSpeed: (round) => 7 + round * 1.4,
  // 回合 n 每波最長停留秒數
  waveTimeout: (round) => Math.max(5.5, 9 - round * 0.4),
  // 回合 n 每波是否放出兩隻
  doubleChance: (round) => Math.min(0.15 + round * 0.1, 0.7),
};
