/**
 * Hiragana Dojo — Complete Hiragana, Katakana & Vocabulary Dataset
 * 71 Hiragana (46 Basic + 25 Dakuten/Handakuten)
 * 71 Katakana (46 Basic + 25 Dakuten/Handakuten)
 * 142 Total Kana + 100 Hiragana Words + 48 Katakana Loanwords across 3 Difficulty Tiers
 */

export const STORAGE_KEY = 'hiragana_dojo_v1';

export const SCRIPTS = {
  HIRAGANA: 'hiragana',
  KATAKANA: 'katakana',
  MIXED: 'mixed',
};

export const DIFFICULTIES = {
  BEGINNER: 'beginner',
  INTERMEDIATE: 'intermediate',
  ADVANCED: 'advanced',
};

export const CHALLENGE_QUIZ_TIME = {
  beginner: 7.0,
  intermediate: 5.0,
  advanced: 3.2,
};

export const KANA_ROWS = [
  { id: 'a', label: 'あ (a-o)', sample: 'あ' },
  { id: 'ka', label: 'か (ka-ko)', sample: 'か' },
  { id: 'sa', label: 'さ (sa-so)', sample: 'さ' },
  { id: 'ta', label: 'た (ta-to)', sample: 'た' },
  { id: 'na', label: 'な (na-no)', sample: 'な' },
  { id: 'ha', label: 'は (ha-ho)', sample: 'は' },
  { id: 'ma', label: 'ま (ma-mo)', sample: 'ま' },
  { id: 'ya', label: 'や (ya-yo)', sample: 'や' },
  { id: 'ra', label: 'ら (ra-ro)', sample: 'ら' },
  { id: 'wa', label: 'わ (wa-n)', sample: 'わ' },
];

export const BASIC_KANA = [
  // a-row (5)
  { char: 'あ', romaji: 'a', aliases: [], row: 'a', dakuten: false, script: 'hiragana' },
  { char: 'い', romaji: 'i', aliases: [], row: 'a', dakuten: false, script: 'hiragana' },
  { char: 'う', romaji: 'u', aliases: [], row: 'a', dakuten: false, script: 'hiragana' },
  { char: 'え', romaji: 'e', aliases: [], row: 'a', dakuten: false, script: 'hiragana' },
  { char: 'お', romaji: 'o', aliases: [], row: 'a', dakuten: false, script: 'hiragana' },

  // ka-row (5)
  { char: 'か', romaji: 'ka', aliases: [], row: 'ka', dakuten: false, script: 'hiragana' },
  { char: 'き', romaji: 'ki', aliases: [], row: 'ka', dakuten: false, script: 'hiragana' },
  { char: 'く', romaji: 'ku', aliases: [], row: 'ka', dakuten: false, script: 'hiragana' },
  { char: 'け', romaji: 'ke', aliases: [], row: 'ka', dakuten: false, script: 'hiragana' },
  { char: 'こ', romaji: 'ko', aliases: [], row: 'ka', dakuten: false, script: 'hiragana' },

  // sa-row (5)
  { char: 'さ', romaji: 'sa', aliases: [], row: 'sa', dakuten: false, script: 'hiragana' },
  { char: 'し', romaji: 'shi', aliases: ['si'], row: 'sa', dakuten: false, script: 'hiragana' },
  { char: 'す', romaji: 'su', aliases: [], row: 'sa', dakuten: false, script: 'hiragana' },
  { char: 'せ', romaji: 'se', aliases: [], row: 'sa', dakuten: false, script: 'hiragana' },
  { char: 'そ', romaji: 'so', aliases: [], row: 'sa', dakuten: false, script: 'hiragana' },

  // ta-row (5)
  { char: 'た', romaji: 'ta', aliases: [], row: 'ta', dakuten: false, script: 'hiragana' },
  { char: 'ち', romaji: 'chi', aliases: ['ti'], row: 'ta', dakuten: false, script: 'hiragana' },
  { char: 'つ', romaji: 'tsu', aliases: ['tu'], row: 'ta', dakuten: false, script: 'hiragana' },
  { char: 'て', romaji: 'te', aliases: [], row: 'ta', dakuten: false, script: 'hiragana' },
  { char: 'と', romaji: 'to', aliases: [], row: 'ta', dakuten: false, script: 'hiragana' },

  // na-row (5)
  { char: 'な', romaji: 'na', aliases: [], row: 'na', dakuten: false, script: 'hiragana' },
  { char: 'に', romaji: 'ni', aliases: [], row: 'na', dakuten: false, script: 'hiragana' },
  { char: 'ぬ', romaji: 'nu', aliases: [], row: 'na', dakuten: false, script: 'hiragana' },
  { char: 'ね', romaji: 'ne', aliases: [], row: 'na', dakuten: false, script: 'hiragana' },
  { char: 'の', romaji: 'no', aliases: [], row: 'na', dakuten: false, script: 'hiragana' },

  // ha-row (5)
  { char: 'は', romaji: 'ha', aliases: [], row: 'ha', dakuten: false, script: 'hiragana' },
  { char: 'ひ', romaji: 'hi', aliases: [], row: 'ha', dakuten: false, script: 'hiragana' },
  { char: 'ふ', romaji: 'fu', aliases: ['hu'], row: 'ha', dakuten: false, script: 'hiragana' },
  { char: 'へ', romaji: 'he', aliases: [], row: 'ha', dakuten: false, script: 'hiragana' },
  { char: 'ほ', romaji: 'ho', aliases: [], row: 'ha', dakuten: false, script: 'hiragana' },

  // ma-row (5)
  { char: 'ま', romaji: 'ma', aliases: [], row: 'ma', dakuten: false, script: 'hiragana' },
  { char: 'み', romaji: 'mi', aliases: [], row: 'ma', dakuten: false, script: 'hiragana' },
  { char: 'む', romaji: 'mu', aliases: [], row: 'ma', dakuten: false, script: 'hiragana' },
  { char: 'め', romaji: 'me', aliases: [], row: 'ma', dakuten: false, script: 'hiragana' },
  { char: 'も', romaji: 'mo', aliases: [], row: 'ma', dakuten: false, script: 'hiragana' },

  // ya-row (3)
  { char: 'や', romaji: 'ya', aliases: [], row: 'ya', dakuten: false, script: 'hiragana' },
  { char: 'ゆ', romaji: 'yu', aliases: [], row: 'ya', dakuten: false, script: 'hiragana' },
  { char: 'よ', romaji: 'yo', aliases: [], row: 'ya', dakuten: false, script: 'hiragana' },

  // ra-row (5)
  { char: 'ら', romaji: 'ra', aliases: [], row: 'ra', dakuten: false, script: 'hiragana' },
  { char: 'り', romaji: 'ri', aliases: [], row: 'ra', dakuten: false, script: 'hiragana' },
  { char: 'る', romaji: 'ru', aliases: [], row: 'ra', dakuten: false, script: 'hiragana' },
  { char: 'れ', romaji: 're', aliases: [], row: 'ra', dakuten: false, script: 'hiragana' },
  { char: 'ろ', romaji: 'ro', aliases: [], row: 'ra', dakuten: false, script: 'hiragana' },

  // wa-row (3)
  { char: 'わ', romaji: 'wa', aliases: [], row: 'wa', dakuten: false, script: 'hiragana' },
  { char: 'を', romaji: 'wo', aliases: ['o'], row: 'wa', dakuten: false, script: 'hiragana' },
  { char: 'ん', romaji: 'n', aliases: ['nn'], row: 'wa', dakuten: false, script: 'hiragana' },
];

export const DAKUTEN_KANA = [
  // ga-row
  { char: 'が', romaji: 'ga', aliases: [], row: 'ka', dakuten: true, script: 'hiragana' },
  { char: 'ぎ', romaji: 'gi', aliases: [], row: 'ka', dakuten: true, script: 'hiragana' },
  { char: 'ぐ', romaji: 'gu', aliases: [], row: 'ka', dakuten: true, script: 'hiragana' },
  { char: 'げ', romaji: 'ge', aliases: [], row: 'ka', dakuten: true, script: 'hiragana' },
  { char: 'ご', romaji: 'go', aliases: [], row: 'ka', dakuten: true, script: 'hiragana' },

  // za-row
  { char: 'ざ', romaji: 'za', aliases: [], row: 'sa', dakuten: true, script: 'hiragana' },
  { char: 'じ', romaji: 'ji', aliases: ['zi'], row: 'sa', dakuten: true, script: 'hiragana' },
  { char: 'ず', romaji: 'zu', aliases: [], row: 'sa', dakuten: true, script: 'hiragana' },
  { char: 'ぜ', romaji: 'ze', aliases: [], row: 'sa', dakuten: true, script: 'hiragana' },
  { char: 'ぞ', romaji: 'zo', aliases: [], row: 'sa', dakuten: true, script: 'hiragana' },

  // da-row
  { char: 'だ', romaji: 'da', aliases: [], row: 'ta', dakuten: true, script: 'hiragana' },
  { char: 'ぢ', romaji: 'ji', aliases: ['di', 'zi', 'dji'], row: 'ta', dakuten: true, script: 'hiragana' },
  { char: 'づ', romaji: 'zu', aliases: ['du', 'dzu'], row: 'ta', dakuten: true, script: 'hiragana' },
  { char: 'で', romaji: 'de', aliases: [], row: 'ta', dakuten: true, script: 'hiragana' },
  { char: 'ど', romaji: 'do', aliases: [], row: 'ta', dakuten: true, script: 'hiragana' },

  // ba-row
  { char: 'ば', romaji: 'ba', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'び', romaji: 'bi', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'ぶ', romaji: 'bu', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'べ', romaji: 'be', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'ぼ', romaji: 'bo', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },

  // pa-row
  { char: 'ぱ', romaji: 'pa', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'ぴ', romaji: 'pi', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'ぷ', romaji: 'pu', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'ぺ', romaji: 'pe', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
  { char: 'ぽ', romaji: 'po', aliases: [], row: 'ha', dakuten: true, script: 'hiragana' },
];

export const BASIC_KATAKANA = [
  // a-row (5)
  { char: 'ア', romaji: 'a', aliases: [], row: 'a', dakuten: false, script: 'katakana' },
  { char: 'イ', romaji: 'i', aliases: [], row: 'a', dakuten: false, script: 'katakana' },
  { char: 'ウ', romaji: 'u', aliases: [], row: 'a', dakuten: false, script: 'katakana' },
  { char: 'エ', romaji: 'e', aliases: [], row: 'a', dakuten: false, script: 'katakana' },
  { char: 'オ', romaji: 'o', aliases: [], row: 'a', dakuten: false, script: 'katakana' },

  // ka-row (5)
  { char: 'カ', romaji: 'ka', aliases: [], row: 'ka', dakuten: false, script: 'katakana' },
  { char: 'キ', romaji: 'ki', aliases: [], row: 'ka', dakuten: false, script: 'katakana' },
  { char: 'ク', romaji: 'ku', aliases: [], row: 'ka', dakuten: false, script: 'katakana' },
  { char: 'ケ', romaji: 'ke', aliases: [], row: 'ka', dakuten: false, script: 'katakana' },
  { char: 'コ', romaji: 'ko', aliases: [], row: 'ka', dakuten: false, script: 'katakana' },

  // sa-row (5)
  { char: 'サ', romaji: 'sa', aliases: [], row: 'sa', dakuten: false, script: 'katakana' },
  { char: 'シ', romaji: 'shi', aliases: ['si'], row: 'sa', dakuten: false, script: 'katakana' },
  { char: 'ス', romaji: 'su', aliases: [], row: 'sa', dakuten: false, script: 'katakana' },
  { char: 'セ', romaji: 'se', aliases: [], row: 'sa', dakuten: false, script: 'katakana' },
  { char: 'ソ', romaji: 'so', aliases: [], row: 'sa', dakuten: false, script: 'katakana' },

  // ta-row (5)
  { char: 'タ', romaji: 'ta', aliases: [], row: 'ta', dakuten: false, script: 'katakana' },
  { char: 'チ', romaji: 'chi', aliases: ['ti'], row: 'ta', dakuten: false, script: 'katakana' },
  { char: 'ツ', romaji: 'tsu', aliases: ['tu'], row: 'ta', dakuten: false, script: 'katakana' },
  { char: 'テ', romaji: 'te', aliases: [], row: 'ta', dakuten: false, script: 'katakana' },
  { char: 'ト', romaji: 'to', aliases: [], row: 'ta', dakuten: false, script: 'katakana' },

  // na-row (5)
  { char: 'ナ', romaji: 'na', aliases: [], row: 'na', dakuten: false, script: 'katakana' },
  { char: 'ニ', romaji: 'ni', aliases: [], row: 'na', dakuten: false, script: 'katakana' },
  { char: 'ヌ', romaji: 'nu', aliases: [], row: 'na', dakuten: false, script: 'katakana' },
  { char: 'ネ', romaji: 'ne', aliases: [], row: 'na', dakuten: false, script: 'katakana' },
  { char: 'ノ', romaji: 'no', aliases: [], row: 'na', dakuten: false, script: 'katakana' },

  // ha-row (5)
  { char: 'ハ', romaji: 'ha', aliases: [], row: 'ha', dakuten: false, script: 'katakana' },
  { char: 'ヒ', romaji: 'hi', aliases: [], row: 'ha', dakuten: false, script: 'katakana' },
  { char: 'フ', romaji: 'fu', aliases: ['hu'], row: 'ha', dakuten: false, script: 'katakana' },
  { char: 'ヘ', romaji: 'he', aliases: [], row: 'ha', dakuten: false, script: 'katakana' },
  { char: 'ホ', romaji: 'ho', aliases: [], row: 'ha', dakuten: false, script: 'katakana' },

  // ma-row (5)
  { char: 'マ', romaji: 'ma', aliases: [], row: 'ma', dakuten: false, script: 'katakana' },
  { char: 'ミ', romaji: 'mi', aliases: [], row: 'ma', dakuten: false, script: 'katakana' },
  { char: 'ム', romaji: 'mu', aliases: [], row: 'ma', dakuten: false, script: 'katakana' },
  { char: 'メ', romaji: 'me', aliases: [], row: 'ma', dakuten: false, script: 'katakana' },
  { char: 'モ', romaji: 'mo', aliases: [], row: 'ma', dakuten: false, script: 'katakana' },

  // ya-row (3)
  { char: 'ヤ', romaji: 'ya', aliases: [], row: 'ya', dakuten: false, script: 'katakana' },
  { char: 'ユ', romaji: 'yu', aliases: [], row: 'ya', dakuten: false, script: 'katakana' },
  { char: 'ヨ', romaji: 'yo', aliases: [], row: 'ya', dakuten: false, script: 'katakana' },

  // ra-row (5)
  { char: 'ラ', romaji: 'ra', aliases: [], row: 'ra', dakuten: false, script: 'katakana' },
  { char: 'リ', romaji: 'ri', aliases: [], row: 'ra', dakuten: false, script: 'katakana' },
  { char: 'ル', romaji: 'ru', aliases: [], row: 'ra', dakuten: false, script: 'katakana' },
  { char: 'レ', romaji: 're', aliases: [], row: 'ra', dakuten: false, script: 'katakana' },
  { char: 'ロ', romaji: 'ro', aliases: [], row: 'ra', dakuten: false, script: 'katakana' },

  // wa-row (3)
  { char: 'ワ', romaji: 'wa', aliases: [], row: 'wa', dakuten: false, script: 'katakana' },
  { char: 'ヲ', romaji: 'wo', aliases: ['o'], row: 'wa', dakuten: false, script: 'katakana' },
  { char: 'ン', romaji: 'n', aliases: ['nn'], row: 'wa', dakuten: false, script: 'katakana' },
];

export const DAKUTEN_KATAKANA = [
  // ga-row
  { char: 'ガ', romaji: 'ga', aliases: [], row: 'ka', dakuten: true, script: 'katakana' },
  { char: 'ギ', romaji: 'gi', aliases: [], row: 'ka', dakuten: true, script: 'katakana' },
  { char: 'グ', romaji: 'gu', aliases: [], row: 'ka', dakuten: true, script: 'katakana' },
  { char: 'ゲ', romaji: 'ge', aliases: [], row: 'ka', dakuten: true, script: 'katakana' },
  { char: 'ゴ', romaji: 'go', aliases: [], row: 'ka', dakuten: true, script: 'katakana' },

  // za-row
  { char: 'ザ', romaji: 'za', aliases: [], row: 'sa', dakuten: true, script: 'katakana' },
  { char: 'ジ', romaji: 'ji', aliases: ['zi'], row: 'sa', dakuten: true, script: 'katakana' },
  { char: 'ズ', romaji: 'zu', aliases: [], row: 'sa', dakuten: true, script: 'katakana' },
  { char: 'ゼ', romaji: 'ze', aliases: [], row: 'sa', dakuten: true, script: 'katakana' },
  { char: 'ゾ', romaji: 'zo', aliases: [], row: 'sa', dakuten: true, script: 'katakana' },

  // da-row
  { char: 'ダ', romaji: 'da', aliases: [], row: 'ta', dakuten: true, script: 'katakana' },
  { char: 'ヂ', romaji: 'ji', aliases: ['di', 'zi', 'dji'], row: 'ta', dakuten: true, script: 'katakana' },
  { char: 'ヅ', romaji: 'zu', aliases: ['du', 'dzu'], row: 'ta', dakuten: true, script: 'katakana' },
  { char: 'デ', romaji: 'de', aliases: [], row: 'ta', dakuten: true, script: 'katakana' },
  { char: 'ド', romaji: 'do', aliases: [], row: 'ta', dakuten: true, script: 'katakana' },

  // ba-row
  { char: 'バ', romaji: 'ba', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ビ', romaji: 'bi', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ブ', romaji: 'bu', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ベ', romaji: 'be', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ボ', romaji: 'bo', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },

  // pa-row
  { char: 'パ', romaji: 'pa', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ピ', romaji: 'pi', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'プ', romaji: 'pu', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ペ', romaji: 'pe', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
  { char: 'ポ', romaji: 'po', aliases: [], row: 'ha', dakuten: true, script: 'katakana' },
];

export const ALL_KANA = [...BASIC_KANA, ...DAKUTEN_KANA];
export const ALL_KATAKANA = [...BASIC_KATAKANA, ...DAKUTEN_KATAKANA];
export const ALL_SCRIPT_KANA = [...ALL_KANA, ...ALL_KATAKANA];

export const KANA_BY_CHAR = Object.fromEntries(
  ALL_SCRIPT_KANA.map((item) => [item.char, item])
);

/**
 * Visually similar / commonly confused kana groups used for Advanced Mode 1 distractors.
 */
export const CONFUSABLE_GROUPS = [
  // Hiragana confusables
  ['め', 'ぬ', 'の', 'あ'],
  ['わ', 'れ', 'ね'],
  ['あ', 'お', 'め'],
  ['さ', 'き', 'ち', 'ら'],
  ['は', 'ほ', 'ま', 'よ'],
  ['る', 'ろ', 'そ'],
  ['い', 'り', 'こ'],
  ['う', 'つ', 'ら', 'ち'],
  ['た', 'な', 'に', 'け'],
  ['す', 'む', 'お'],
  ['せ', 'も', 'ま'],
  ['か', 'が', 'や'],
  ['ば', 'ぱ', 'は', 'ほ'],
  ['だ', 'た', 'な'],
  // Katakana confusables
  ['シ', 'ツ', 'ソ', 'ン'],
  ['ノ', 'メ', 'ナ', 'ヌ'],
  ['ク', 'ケ', 'タ', 'ワ', 'ウ'],
  ['コ', 'ユ', 'ヨ', 'ロ'],
  ['ア', 'マ', 'ム', 'ヤ'],
  ['ヌ', 'ス', 'フ', 'ラ'],
  ['テ', 'チ', 'モ', 'キ'],
  ['ハ', 'ル', 'レ', 'リ'],
  ['オ', 'ホ', 'ネ', 'ナ'],
  ['サ', 'セ', 'ヒ', 'モ'],
  ['ジ', 'ヅ', 'ゾ', 'シ', 'ツ'],
  ['バ', 'パ', 'ハ', 'ボ', 'ポ'],
];

const RAW_HIRAGANA_WORDS = [
  // --- BEGINNER Hiragana Words (38) ---
  { id: 'neko', hiragana: 'ねこ', romaji: 'neko', accepted: ['neko'], english: 'Cat', difficulty: 'beginner' },
  { id: 'inu', hiragana: 'いぬ', romaji: 'inu', accepted: ['inu'], english: 'Dog', difficulty: 'beginner' },
  { id: 'yama', hiragana: 'やま', romaji: 'yama', accepted: ['yama'], english: 'Mountain', difficulty: 'beginner' },
  { id: 'umi', hiragana: 'うみ', romaji: 'umi', accepted: ['umi'], english: 'Sea', difficulty: 'beginner' },
  { id: 'sora', hiragana: 'そら', romaji: 'sora', accepted: ['sora'], english: 'Sky', difficulty: 'beginner' },
  { id: 'hana', hiragana: 'はな', romaji: 'hana', accepted: ['hana'], english: 'Flower', difficulty: 'beginner' },
  { id: 'hoshi', hiragana: 'ほし', romaji: 'hoshi', accepted: ['hoshi', 'hosi'], english: 'Star', difficulty: 'beginner' },
  { id: 'tsuki', hiragana: 'つき', romaji: 'tsuki', accepted: ['tsuki', 'tuki'], english: 'Moon', difficulty: 'beginner' },
  { id: 'sushi', hiragana: 'すし', romaji: 'sushi', accepted: ['sushi', 'susi'], english: 'Sushi', difficulty: 'beginner' },
  { id: 'ame', hiragana: 'あめ', romaji: 'ame', accepted: ['ame'], english: 'Rain', difficulty: 'beginner' },
  { id: 'yuki', hiragana: 'ゆき', romaji: 'yuki', accepted: ['yuki'], english: 'Snow', difficulty: 'beginner' },
  { id: 'mori', hiragana: 'もり', romaji: 'mori', accepted: ['mori'], english: 'Forest', difficulty: 'beginner' },
  { id: 'kawa', hiragana: 'かわ', romaji: 'kawa', accepted: ['kawa'], english: 'River', difficulty: 'beginner' },
  { id: 'nomu', hiragana: 'のむ', romaji: 'nomu', accepted: ['nomu'], english: 'To drink', difficulty: 'beginner' },
  { id: 'miru', hiragana: 'みる', romaji: 'miru', accepted: ['miru'], english: 'To see', difficulty: 'beginner' },
  { id: 'iku', hiragana: 'いく', romaji: 'iku', accepted: ['iku'], english: 'To go', difficulty: 'beginner' },
  { id: 'asa', hiragana: 'あさ', romaji: 'asa', accepted: ['asa'], english: 'Morning', difficulty: 'beginner' },
  { id: 'yoru', hiragana: 'よる', romaji: 'yoru', accepted: ['yoru'], english: 'Night', difficulty: 'beginner' },
  { id: 'haru', hiragana: 'はる', romaji: 'haru', accepted: ['haru'], english: 'Spring', difficulty: 'beginner' },
  { id: 'natsu', hiragana: 'なつ', romaji: 'natsu', accepted: ['natsu', 'natu'], english: 'Summer', difficulty: 'beginner' },
  { id: 'aki', hiragana: 'あき', romaji: 'aki', accepted: ['aki'], english: 'Autumn', difficulty: 'beginner' },
  { id: 'fuyu', hiragana: 'ふゆ', romaji: 'fuyu', accepted: ['fuyu', 'huyu'], english: 'Winter', difficulty: 'beginner' },
  { id: 'tori', hiragana: 'とり', romaji: 'tori', accepted: ['tori'], english: 'Bird', difficulty: 'beginner' },
  { id: 'kumo', hiragana: 'くも', romaji: 'kumo', accepted: ['kumo'], english: 'Cloud', difficulty: 'beginner' },
  { id: 'ie', hiragana: 'いえ', romaji: 'ie', accepted: ['ie'], english: 'House', difficulty: 'beginner' },
  { id: 'michi', hiragana: 'みち', romaji: 'michi', accepted: ['michi', 'miti'], english: 'Road / Path', difficulty: 'beginner' },
  { id: 'hon', hiragana: 'ほん', romaji: 'hon', accepted: ['hon'], english: 'Book', difficulty: 'beginner' },
  { id: 'yume', hiragana: 'ゆめ', romaji: 'yume', accepted: ['yume'], english: 'Dream', difficulty: 'beginner' },
  { id: 'uta', hiragana: 'うた', romaji: 'uta', accepted: ['uta'], english: 'Song', difficulty: 'beginner' },
  { id: 'sakura', hiragana: 'さくら', romaji: 'sakura', accepted: ['sakura'], english: 'Cherry blossom', difficulty: 'beginner' },
  { id: 'mizu', hiragana: 'みず', romaji: 'mizu', accepted: ['mizu'], english: 'Water', difficulty: 'beginner' },
  { id: 'kaze', hiragana: 'かぜ', romaji: 'kaze', accepted: ['kaze'], english: 'Wind', difficulty: 'beginner' },
  { id: 'mado', hiragana: 'まど', romaji: 'mado', accepted: ['mado'], english: 'Window', difficulty: 'beginner' },
  { id: 'kagi', hiragana: 'かぎ', romaji: 'kagi', accepted: ['kagi'], english: 'Key', difficulty: 'beginner' },
  { id: 'chizu', hiragana: 'ちず', romaji: 'chizu', accepted: ['chizu', 'tizu'], english: 'Map', difficulty: 'beginner' },
  { id: 'pan', hiragana: 'ぱん', romaji: 'pan', accepted: ['pan'], english: 'Bread', difficulty: 'beginner' },
  { id: 'nihon', hiragana: 'にほん', romaji: 'nihon', accepted: ['nihon'], english: 'Japan', difficulty: 'beginner' },
  { id: 'kokoro', hiragana: 'こころ', romaji: 'kokoro', accepted: ['kokoro'], english: 'Heart', difficulty: 'beginner' },

  // --- INTERMEDIATE Hiragana Words (34) ---
  { id: 'konnichiwa', hiragana: 'こんにちは', romaji: 'konnichiwa', accepted: ['konnichiwa', 'konnichiha', 'konnitiwa', 'konnitiha'], english: 'Hello', difficulty: 'intermediate' },
  { id: 'sensei', hiragana: 'せんせい', romaji: 'sensei', accepted: ['sensei'], english: 'Teacher', difficulty: 'intermediate' },
  { id: 'ohayou', hiragana: 'おはよう', romaji: 'ohayou', accepted: ['ohayou', 'ohayo'], english: 'Good morning', difficulty: 'intermediate' },
  { id: 'sayounara', hiragana: 'さようなら', romaji: 'sayounara', accepted: ['sayounara', 'sayonara'], english: 'Goodbye', difficulty: 'intermediate' },
  { id: 'sakana', hiragana: 'さかな', romaji: 'sakana', accepted: ['sakana'], english: 'Fish', difficulty: 'intermediate' },
  { id: 'kuruma', hiragana: 'くるま', romaji: 'kuruma', accepted: ['kuruma'], english: 'Car', difficulty: 'intermediate' },
  { id: 'hikari', hiragana: 'ひかり', romaji: 'hikari', accepted: ['hikari'], english: 'Light', difficulty: 'intermediate' },
  { id: 'sekai', hiragana: 'せかい', romaji: 'sekai', accepted: ['sekai'], english: 'World', difficulty: 'intermediate' },
  { id: 'arigatou', hiragana: 'ありがとう', romaji: 'arigatou', accepted: ['arigatou', 'arigato'], english: 'Thank you', difficulty: 'intermediate' },
  { id: 'tomodachi', hiragana: 'ともだち', romaji: 'tomodachi', accepted: ['tomodachi', 'tomodati'], english: 'Friend', difficulty: 'intermediate' },
  { id: 'taberu', hiragana: 'たべる', romaji: 'taberu', accepted: ['taberu'], english: 'To eat', difficulty: 'intermediate' },
  { id: 'genki', hiragana: 'げんき', romaji: 'genki', accepted: ['genki'], english: 'Energetic / Fine', difficulty: 'intermediate' },
  { id: 'daisuki', hiragana: 'だいすき', romaji: 'daisuki', accepted: ['daisuki'], english: 'Love / Favorite', difficulty: 'intermediate' },
  { id: 'gohan', hiragana: 'ごはん', romaji: 'gohan', accepted: ['gohan'], english: 'Rice / Meal', difficulty: 'intermediate' },
  { id: 'ringo', hiragana: 'りんご', romaji: 'ringo', accepted: ['ringo'], english: 'Apple', difficulty: 'intermediate' },
  { id: 'tamago', hiragana: 'たまご', romaji: 'tamago', accepted: ['tamago'], english: 'Egg', difficulty: 'intermediate' },
  { id: 'megane', hiragana: 'めがね', romaji: 'megane', accepted: ['megane'], english: 'Glasses', difficulty: 'intermediate' },
  { id: 'tegami', hiragana: 'てがみ', romaji: 'tegami', accepted: ['tegami'], english: 'Letter', difficulty: 'intermediate' },
  { id: 'kaban', hiragana: 'かばん', romaji: 'kaban', accepted: ['kaban'], english: 'Bag', difficulty: 'intermediate' },
  { id: 'enpitsu', hiragana: 'えんぴつ', romaji: 'enpitsu', accepted: ['enpitsu', 'enpitu', 'empitsu'], english: 'Pencil', difficulty: 'intermediate' },
  { id: 'sanpo', hiragana: 'さんぽ', romaji: 'sanpo', accepted: ['sanpo', 'sampo'], english: 'Walk / Stroll', difficulty: 'intermediate' },
  { id: 'ongaku', hiragana: 'おんがく', romaji: 'ongaku', accepted: ['ongaku'], english: 'Music', difficulty: 'intermediate' },
  { id: 'eiga', hiragana: 'えいが', romaji: 'eiga', accepted: ['eiga'], english: 'Movie', difficulty: 'intermediate' },
  { id: 'jikan', hiragana: 'じかん', romaji: 'jikan', accepted: ['jikan', 'zikan'], english: 'Time', difficulty: 'intermediate' },
  { id: 'kotoba', hiragana: 'ことば', romaji: 'kotoba', accepted: ['kotoba'], english: 'Word / Language', difficulty: 'intermediate' },
  { id: 'tenpura', hiragana: 'てんぷら', romaji: 'tenpura', accepted: ['tenpura', 'tempura'], english: 'Tempura', difficulty: 'intermediate' },
  { id: 'tabemono', hiragana: 'たべもの', romaji: 'tabemono', accepted: ['tabemono'], english: 'Food', difficulty: 'intermediate' },
  { id: 'densha', hiragana: 'でんしゃ', romaji: 'densha', accepted: ['densha', 'densya'], english: 'Train', difficulty: 'intermediate' },
  { id: 'yakusoku', hiragana: 'やくそく', romaji: 'yakusoku', accepted: ['yakusoku'], english: 'Promise', difficulty: 'intermediate' },
  { id: 'omoide', hiragana: 'おもいで', romaji: 'omoide', accepted: ['omoide'], english: 'Memory', difficulty: 'intermediate' },
  { id: 'wasureru', hiragana: 'わすれる', romaji: 'wasureru', accepted: ['wasureru'], english: 'To forget', difficulty: 'intermediate' },
  { id: 'seikatsu', hiragana: 'せいかつ', romaji: 'seikatsu', accepted: ['seikatsu', 'seikatu'], english: 'Daily life', difficulty: 'intermediate' },
  { id: 'unten', hiragana: 'うんてん', romaji: 'unten', accepted: ['unten'], english: 'Driving', difficulty: 'intermediate' },
  { id: 'shinbun', hiragana: 'しんぶん', romaji: 'shinbun', accepted: ['shinbun', 'shimbun', 'sinbun'], english: 'Newspaper', difficulty: 'intermediate' },

  // --- ADVANCED Hiragana Words (28 — JLPT N4/N3+ compounds, adjectives & expressions) ---
  { id: 'toshokan', hiragana: 'としょかん', romaji: 'toshokan', accepted: ['toshokan', 'tosyokan'], english: 'Library', difficulty: 'advanced' },
  { id: 'benkyou', hiragana: 'べんきょう', romaji: 'benkyou', accepted: ['benkyou', 'benkyo'], english: 'Study', difficulty: 'advanced' },
  { id: 'omoshiroi', hiragana: 'おもしろい', romaji: 'omoshiroi', accepted: ['omoshiroi', 'omosiroi'], english: 'Interesting', difficulty: 'advanced' },
  { id: 'atatakai', hiragana: 'あたたかい', romaji: 'atatakai', accepted: ['atatakai'], english: 'Warm', difficulty: 'advanced' },
  { id: 'keiken', hiragana: 'けいけん', romaji: 'keiken', accepted: ['keiken'], english: 'Experience', difficulty: 'advanced' },
  { id: 'setsumei', hiragana: 'せつめい', romaji: 'setsumei', accepted: ['setsumei', 'setumei'], english: 'Explanation', difficulty: 'advanced' },
  { id: 'muzukashii', hiragana: 'むずかしい', romaji: 'muzukashii', accepted: ['muzukashii', 'muzukasii', 'muzukashi'], english: 'Difficult', difficulty: 'advanced' },
  { id: 'utsukushii', hiragana: 'うつくしい', romaji: 'utsukushii', accepted: ['utsukushii', 'utukusii', 'utsukushi'], english: 'Beautiful', difficulty: 'advanced' },
  { id: 'subarashii', hiragana: 'すばらしい', romaji: 'subarashii', accepted: ['subarashii', 'subarasii', 'subarashi'], english: 'Wonderful', difficulty: 'advanced' },
  { id: 'kangaeru', hiragana: 'かんがえる', romaji: 'kangaeru', accepted: ['kangaeru'], english: 'To think', difficulty: 'advanced' },
  { id: 'machigaeru', hiragana: 'まちがえる', romaji: 'machigaeru', accepted: ['machigaeru', 'matigaeru'], english: 'To make a mistake', difficulty: 'advanced' },
  { id: 'otsukaresama', hiragana: 'おつかれさま', romaji: 'otsukaresama', accepted: ['otsukaresama', 'otukaresama'], english: 'Good work', difficulty: 'advanced' },
  { id: 'kimochiii', hiragana: 'きもちいい', romaji: 'kimochiii', accepted: ['kimochiii', 'kimotiii', 'kimochii'], english: 'Feels great', difficulty: 'advanced' },
  { id: 'anshinsuru', hiragana: 'あんしんする', romaji: 'anshinsuru', accepted: ['anshinsuru', 'ansinsuru'], english: 'To feel relieved', difficulty: 'advanced' },
  { id: 'shinpaisuru', hiragana: 'しんぱいする', romaji: 'shinpaisuru', accepted: ['shinpaisuru', 'shimpaisuru', 'sinpaisuru'], english: 'To worry', difficulty: 'advanced' },
  { id: 'yakunitatsu', hiragana: 'やくにたつ', romaji: 'yakunitatsu', accepted: ['yakunitatsu', 'yakunitatu'], english: 'To be useful', difficulty: 'advanced' },
  { id: 'renshuu', hiragana: 'れんしゅう', romaji: 'renshuu', accepted: ['renshuu', 'renshu', 'rensyuu', 'rensyu'], english: 'Practice', difficulty: 'advanced' },
  { id: 'chuushajou', hiragana: 'ちゅうしゃじょう', romaji: 'chuushajou', accepted: ['chuushajou', 'chushajo', 'tyuusyajou'], english: 'Parking lot', difficulty: 'advanced' },
  { id: 'atarashii', hiragana: 'あたらしい', romaji: 'atarashii', accepted: ['atarashii', 'atarasii', 'atarashi'], english: 'New', difficulty: 'advanced' },
  { id: 'isogashii', hiragana: 'いそがしい', romaji: 'isogashii', accepted: ['isogashii', 'isogasii', 'isogashi'], english: 'Busy', difficulty: 'advanced' },
  { id: 'tanoshimi', hiragana: 'たのしみ', romaji: 'tanoshimi', accepted: ['tanoshimi', 'tanosimi'], english: 'Looking forward to', difficulty: 'advanced' },
  { id: 'tanjoubi', hiragana: 'たんじょうび', romaji: 'tanjoubi', accepted: ['tanjoubi', 'tanjobi', 'tanzyoubi'], english: 'Birthday', difficulty: 'advanced' },
  { id: 'shukudai', hiragana: 'しゅくだい', romaji: 'shukudai', accepted: ['shukudai', 'syukudai'], english: 'Homework', difficulty: 'advanced' },
  { id: 'byouin', hiragana: 'びょういん', romaji: 'byouin', accepted: ['byouin', 'byoin'], english: 'Hospital', difficulty: 'advanced' },
  { id: 'taisetsu', hiragana: 'たいせつ', romaji: 'taisetsu', accepted: ['taisetsu', 'taisetu'], english: 'Important / Precious', difficulty: 'advanced' },
  { id: 'junbi', hiragana: 'じゅんび', romaji: 'junbi', accepted: ['junbi', 'jumbi', 'zyunbi'], english: 'Preparation', difficulty: 'advanced' },
  { id: 'setsumeisho', hiragana: 'せつめいしょ', romaji: 'setsumeisho', accepted: ['setsumeisho', 'setumeisyo'], english: 'Instruction manual', difficulty: 'advanced' },
  { id: 'yoyakusuru', hiragana: 'よやくする', romaji: 'yoyakusuru', accepted: ['yoyakusuru'], english: 'To reserve', difficulty: 'advanced' },
];

const RAW_KATAKANA_WORDS = [
  // --- BEGINNER Katakana Loanwords (16) ---
  { id: 'kat_kamera', katakana: 'カメラ', romaji: 'kamera', accepted: ['kamera', 'camera'], english: 'Camera', difficulty: 'beginner' },
  { id: 'kat_terebi', katakana: 'テレビ', romaji: 'terebi', accepted: ['terebi'], english: 'TV', difficulty: 'beginner' },
  { id: 'kat_hoteru', katakana: 'ホテル', romaji: 'hoteru', accepted: ['hoteru', 'hotel'], english: 'Hotel', difficulty: 'beginner' },
  { id: 'kat_pan', katakana: 'パン', romaji: 'pan', accepted: ['pan'], english: 'Bread', difficulty: 'beginner' },
  { id: 'kat_basu', katakana: 'バス', romaji: 'basu', accepted: ['basu', 'bus'], english: 'Bus', difficulty: 'beginner' },
  { id: 'kat_anime', katakana: 'アニメ', romaji: 'anime', accepted: ['anime'], english: 'Anime', difficulty: 'beginner' },
  { id: 'kat_geemu', katakana: 'ゲーム', romaji: 'geemu', accepted: ['geemu', 'gemu', 'game'], english: 'Game', difficulty: 'beginner' },
  { id: 'kat_raamen', katakana: 'ラーメン', romaji: 'raamen', accepted: ['raamen', 'ramen'], english: 'Ramen', difficulty: 'beginner' },
  { id: 'kat_koohii', katakana: 'コーヒー', romaji: 'koohii', accepted: ['koohii', 'kohi', 'koohi', 'kohii', 'coffee'], english: 'Coffee', difficulty: 'beginner' },
  { id: 'kat_pen', katakana: 'ペン', romaji: 'pen', accepted: ['pen'], english: 'Pen', difficulty: 'beginner' },
  { id: 'kat_doa', katakana: 'ドア', romaji: 'doa', accepted: ['doa', 'door'], english: 'Door', difficulty: 'beginner' },
  { id: 'kat_tesuto', katakana: 'テスト', romaji: 'tesuto', accepted: ['tesuto', 'test'], english: 'Test', difficulty: 'beginner' },
  { id: 'kat_nooto', katakana: 'ノート', romaji: 'nooto', accepted: ['nooto', 'noto', 'note'], english: 'Notebook', difficulty: 'beginner' },
  { id: 'kat_keeki', katakana: 'ケーキ', romaji: 'keeki', accepted: ['keeki', 'keki', 'cake'], english: 'Cake', difficulty: 'beginner' },
  { id: 'kat_kurasu', katakana: 'クラス', romaji: 'kurasu', accepted: ['kurasu', 'class'], english: 'Class', difficulty: 'beginner' },
  { id: 'kat_piano', katakana: 'ピアノ', romaji: 'piano', accepted: ['piano'], english: 'Piano', difficulty: 'beginner' },

  // --- INTERMEDIATE Katakana Loanwords (16) ---
  { id: 'kat_pasokon', katakana: 'パソコン', romaji: 'pasokon', accepted: ['pasokon'], english: 'PC', difficulty: 'intermediate' },
  { id: 'kat_resutoran', katakana: 'レストラン', romaji: 'resutoran', accepted: ['resutoran', 'restaurant'], english: 'Restaurant', difficulty: 'intermediate' },
  { id: 'kat_karendaa', katakana: 'カレンダー', romaji: 'karendaa', accepted: ['karendaa', 'karenda', 'calendar'], english: 'Calendar', difficulty: 'intermediate' },
  { id: 'kat_erebeetaa', katakana: 'エレベーター', romaji: 'erebeetaa', accepted: ['erebeetaa', 'erebeta', 'erebeeta', 'elevator'], english: 'Elevator', difficulty: 'intermediate' },
  { id: 'kat_dezain', katakana: 'デザイン', romaji: 'dezain', accepted: ['dezain', 'design'], english: 'Design', difficulty: 'intermediate' },
  { id: 'kat_enerugii', katakana: 'エネルギー', romaji: 'enerugii', accepted: ['enerugii', 'enerugi', 'energy'], english: 'Energy', difficulty: 'intermediate' },
  { id: 'kat_aisukuriimu', katakana: 'アイスクリーム', romaji: 'aisukuriimu', accepted: ['aisukuriimu', 'aisukurimu', 'icecream'], english: 'Ice cream', difficulty: 'intermediate' },
  { id: 'kat_hanbaagaa', katakana: 'ハンバーガー', romaji: 'hanbaagaa', accepted: ['hanbaagaa', 'hanbaga', 'hambaagaa', 'hamburger'], english: 'Hamburger', difficulty: 'intermediate' },
  { id: 'kat_sakkaa', katakana: 'サッカー', romaji: 'sakkaa', accepted: ['sakkaa', 'sakka', 'soccer'], english: 'Soccer', difficulty: 'intermediate' },
  { id: 'kat_chiketto', katakana: 'チケット', romaji: 'chiketto', accepted: ['chiketto', 'tiketto', 'ticket'], english: 'Ticket', difficulty: 'intermediate' },
  { id: 'kat_suupaa', katakana: 'スーパー', romaji: 'suupaa', accepted: ['suupaa', 'supa', 'super'], english: 'Supermarket', difficulty: 'intermediate' },
  { id: 'kat_takushii', katakana: 'タクシー', romaji: 'takushii', accepted: ['takushii', 'takushi', 'takusii', 'taxi'], english: 'Taxi', difficulty: 'intermediate' },
  { id: 'kat_konbini', katakana: 'コンビニ', romaji: 'konbini', accepted: ['konbini', 'kombini'], english: 'Convenience store', difficulty: 'intermediate' },
  { id: 'kat_purezento', katakana: 'プレゼント', romaji: 'purezento', accepted: ['purezento', 'present'], english: 'Present / Gift', difficulty: 'intermediate' },
  { id: 'kat_supootsu', katakana: 'スポーツ', romaji: 'supootsu', accepted: ['supootsu', 'supotsu', 'supootu', 'sports'], english: 'Sports', difficulty: 'intermediate' },
  { id: 'kat_arubaito', katakana: 'アルバイト', romaji: 'arubaito', accepted: ['arubaito'], english: 'Part-time job', difficulty: 'intermediate' },

  // --- ADVANCED Katakana Loanwords (16) ---
  { id: 'kat_intaanetto', katakana: 'インターネット', romaji: 'intaanetto', accepted: ['intaanetto', 'intanetto', 'internet'], english: 'Internet', difficulty: 'advanced' },
  { id: 'kat_sumaatofon', katakana: 'スマートフォン', romaji: 'sumaatofon', accepted: ['sumaatofon', 'sumatofon', 'sumaatohon', 'smartphone'], english: 'Smartphone', difficulty: 'advanced' },
  { id: 'kat_chokoreeto', katakana: 'チョコレート', romaji: 'chokoreeto', accepted: ['chokoreeto', 'chokoreto', 'tyokoreeto', 'chocolate'], english: 'Chocolate', difficulty: 'advanced' },
  { id: 'kat_puroguramingu', katakana: 'プログラミング', romaji: 'puroguramingu', accepted: ['puroguramingu', 'programming'], english: 'Programming', difficulty: 'advanced' },
  { id: 'kat_adobenchaa', katakana: 'アドベンチャー', romaji: 'adobenchaa', accepted: ['adobenchaa', 'adobencha', 'adobentyaa', 'adventure'], english: 'Adventure', difficulty: 'advanced' },
  { id: 'kat_tekunorojii', katakana: 'テクノロジー', romaji: 'tekunorojii', accepted: ['tekunorojii', 'tekunoroji', 'tekunorozii', 'technology'], english: 'Technology', difficulty: 'advanced' },
  { id: 'kat_apurikeeshon', katakana: 'アプリケーション', romaji: 'apurikeeshon', accepted: ['apurikeeshon', 'apurikeshon', 'application'], english: 'Application', difficulty: 'advanced' },
  { id: 'kat_entaateinmento', katakana: 'エンターテインメント', romaji: 'entaateinmento', accepted: ['entaateinmento', 'entateinmento', 'entertainment'], english: 'Entertainment', difficulty: 'advanced' },
  { id: 'kat_komyunikeeshon', katakana: 'コミュニケーション', romaji: 'komyunikeeshon', accepted: ['komyunikeeshon', 'komyunikeshon', 'communication'], english: 'Communication', difficulty: 'advanced' },
  { id: 'kat_purojekuto', katakana: 'プロジェクト', romaji: 'purojekuto', accepted: ['purojekuto', 'purozekuto', 'project'], english: 'Project', difficulty: 'advanced' },
  { id: 'kat_sukejuuru', katakana: 'スケジュール', romaji: 'sukejuuru', accepted: ['sukejuuru', 'sukejuru', 'sukezyuuru', 'schedule'], english: 'Schedule', difficulty: 'advanced' },
  { id: 'kat_pafoomansu', katakana: 'パフォーマンス', romaji: 'pafoomansu', accepted: ['pafoomansu', 'pafomansu', 'performance'], english: 'Performance', difficulty: 'advanced' },
  { id: 'kat_insupireeshon', katakana: 'インスピレーション', romaji: 'insupireeshon', accepted: ['insupireeshon', 'insupireshon', 'inspiration'], english: 'Inspiration', difficulty: 'advanced' },
  { id: 'kat_shimyureeshon', katakana: 'シミュレーション', romaji: 'shimyureeshon', accepted: ['shimyureeshon', 'shimyureshon', 'simyureeshon', 'simulation'], english: 'Simulation', difficulty: 'advanced' },
  { id: 'kat_arugorizumu', katakana: 'アルゴリズム', romaji: 'arugorizumu', accepted: ['arugorizumu', 'algorithm'], english: 'Algorithm', difficulty: 'advanced' },
  { id: 'kat_borantia', katakana: 'ボランティア', romaji: 'borantia', accepted: ['borantia', 'boranteia', 'volunteer'], english: 'Volunteer', difficulty: 'advanced' },
];

function computeHasDakuten(chars) {
  return chars.some((ch) => Boolean(KANA_BY_CHAR[ch]?.dakuten));
}

export const WORDS = RAW_HIRAGANA_WORDS.map((w) => {
  const chars = Array.from(w.hiragana);
  return {
    ...w,
    script: SCRIPTS.HIRAGANA,
    text: w.hiragana,
    chars,
    hasDakuten: computeHasDakuten(chars),
  };
});

export const KATAKANA_WORDS = RAW_KATAKANA_WORDS.map((w) => {
  const chars = Array.from(w.katakana);
  return {
    ...w,
    script: SCRIPTS.KATAKANA,
    text: w.katakana,
    hiragana: w.katakana, // backward-compatible display alias
    chars,
    hasDakuten: computeHasDakuten(chars),
  };
});

export const ALL_WORDS = [...WORDS, ...KATAKANA_WORDS];

/**
 * Normalizes user-entered romaji: lowercases, trims, and strips spaces, hyphens, and apostrophes.
 * @param {string} str
 * @returns {string}
 */
export function normalizeRomaji(str) {
  if (typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .trim()
    .replace(/[\s\-''`’]+/g, '');
}
