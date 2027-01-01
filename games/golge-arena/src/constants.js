// Core constants, arena dimensions, player tuning, and 3-phase boss definitions
// for Game 5 ("Gölge Arena" — Retro Undertale-style Top-Down Boss Dodge Arena)

export const LOGICAL_W = 960;
export const LOGICAL_H = 620;

export const ARENA = Object.freeze({
  x: 220,
  y: 235,
  w: 520,
  h: 300,
});

// Player movement, hitbox & graze
export const PLAYER_RADIUS = 9;
export const GRAZE_RADIUS = 25;
export const PLAYER_SPEED = 220;

// Takla / Dodge Roll tuning
export const ROLL_DURATION = 0.28;
export const ROLL_IFRAMES = 0.26;
export const ROLL_SPEED = 455;
export const ROLL_COOLDOWN = 0.90;
export const GRAZE_CD_REDUCTION = 0.14;

// 3-Heart health & invulnerability
export const MAX_HEARTS = 3;
export const HURT_IFRAMES = 1.2;

// Undertale Counter-Strike charge tuning
export const STRIKE_CHARGE_PER_SEC = 7.2;
export const STRIKE_CHARGE_PER_GRAZE = 9.5;
export const STRIKE_CHARGE_MAX = 100;

// 3 distinct escalating Boss phases
export const PHASES = Object.freeze([
  Object.freeze({
    id: 1,
    name: 'FAZ 1: KIRMIZI HAT & MERMİ YAĞMURU',
    subtitle: 'Kırmızı Hat & Mermi Yağmuru',
    hp: 120,
    color: '#38BDF8',
    accent: '#FF2244',
    bpm: 132,
    bossQuote: '“Karanlıktan kaçabileceğini mi sandın? Kırmızı hatta adım atma!”',
  }),
  Object.freeze({
    id: 2,
    name: 'FAZ 2: ENGEL DUVARLARI & BIÇAK KORİDORU',
    subtitle: 'Engel Duvarları & Bıçak Koridoru',
    hp: 150,
    color: '#F59E0B',
    accent: '#EF4444',
    bpm: 150,
    bossQuote: '“Hızlısın... Peki duvarların ve bıçakların arasında dans edebilir misin?”',
  }),
  Object.freeze({
    id: 3,
    name: 'FAZ 3: GÖLGE YUMRUKLARI & ÇAPRAZ LAZER KAOSU',
    subtitle: 'Gölge Yumrukları & Çapraz Lazer Kaosu',
    hp: 180,
    color: '#FF2442',
    accent: '#FACC15',
    bpm: 168,
    bossQuote: '“ARTIK OYUN BİTTİ! GÖLGE YUMRUKLARIMLA BU ARENAYI EZEYİM!”',
  }),
]);

export const STORAGE_KEY = 'golge_arena_v1';
