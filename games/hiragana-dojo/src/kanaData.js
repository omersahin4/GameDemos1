/**
 * Hiragana Dojo — Complete Hiragana & Vocabulary Dataset
 * 46 Basic Gojuon + 25 Dakuten/Handakuten = 71 Hiragana characters
 * 64 Everyday Japanese words (40 basic + 24 dakuten/handakuten)
 */

export const STORAGE_KEY = 'hiragana_dojo_v1';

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
  { char: 'あ', romaji: 'a', aliases: [], row: 'a', dakuten: false },
  { char: 'い', romaji: 'i', aliases: [], row: 'a', dakuten: false },
  { char: 'う', romaji: 'u', aliases: [], row: 'a', dakuten: false },
  { char: 'え', romaji: 'e', aliases: [], row: 'a', dakuten: false },
  { char: 'お', romaji: 'o', aliases: [], row: 'a', dakuten: false },

  // ka-row (5)
  { char: 'か', romaji: 'ka', aliases: [], row: 'ka', dakuten: false },
  { char: 'き', romaji: 'ki', aliases: [], row: 'ka', dakuten: false },
  { char: 'く', romaji: 'ku', aliases: [], row: 'ka', dakuten: false },
  { char: 'け', romaji: 'ke', aliases: [], row: 'ka', dakuten: false },
  { char: 'こ', romaji: 'ko', aliases: [], row: 'ka', dakuten: false },

  // sa-row (5)
  { char: 'さ', romaji: 'sa', aliases: [], row: 'sa', dakuten: false },
  { char: 'し', romaji: 'shi', aliases: ['si'], row: 'sa', dakuten: false },
  { char: 'す', romaji: 'su', aliases: [], row: 'sa', dakuten: false },
  { char: 'せ', romaji: 'se', aliases: [], row: 'sa', dakuten: false },
  { char: 'そ', romaji: 'so', aliases: [], row: 'sa', dakuten: false },

  // ta-row (5)
  { char: 'た', romaji: 'ta', aliases: [], row: 'ta', dakuten: false },
  { char: 'ち', romaji: 'chi', aliases: ['ti'], row: 'ta', dakuten: false },
  { char: 'つ', romaji: 'tsu', aliases: ['tu'], row: 'ta', dakuten: false },
  { char: 'て', romaji: 'te', aliases: [], row: 'ta', dakuten: false },
  { char: 'と', romaji: 'to', aliases: [], row: 'ta', dakuten: false },

  // na-row (5)
  { char: 'な', romaji: 'na', aliases: [], row: 'na', dakuten: false },
  { char: 'に', romaji: 'ni', aliases: [], row: 'na', dakuten: false },
  { char: 'ぬ', romaji: 'nu', aliases: [], row: 'na', dakuten: false },
  { char: 'ね', romaji: 'ne', aliases: [], row: 'na', dakuten: false },
  { char: 'の', romaji: 'no', aliases: [], row: 'na', dakuten: false },

  // ha-row (5)
  { char: 'は', romaji: 'ha', aliases: [], row: 'ha', dakuten: false },
  { char: 'ひ', romaji: 'hi', aliases: [], row: 'ha', dakuten: false },
  { char: 'ふ', romaji: 'fu', aliases: ['hu'], row: 'ha', dakuten: false },
  { char: 'へ', romaji: 'he', aliases: [], row: 'ha', dakuten: false },
  { char: 'ほ', romaji: 'ho', aliases: [], row: 'ha', dakuten: false },

  // ma-row (5)
  { char: 'ま', romaji: 'ma', aliases: [], row: 'ma', dakuten: false },
  { char: 'み', romaji: 'mi', aliases: [], row: 'ma', dakuten: false },
  { char: 'む', romaji: 'mu', aliases: [], row: 'ma', dakuten: false },
  { char: 'め', romaji: 'me', aliases: [], row: 'ma', dakuten: false },
  { char: 'も', romaji: 'mo', aliases: [], row: 'ma', dakuten: false },

  // ya-row (3)
  { char: 'や', romaji: 'ya', aliases: [], row: 'ya', dakuten: false },
  { char: 'ゆ', romaji: 'yu', aliases: [], row: 'ya', dakuten: false },
  { char: 'よ', romaji: 'yo', aliases: [], row: 'ya', dakuten: false },

  // ra-row (5)
  { char: 'ら', romaji: 'ra', aliases: [], row: 'ra', dakuten: false },
  { char: 'り', romaji: 'ri', aliases: [], row: 'ra', dakuten: false },
  { char: 'る', romaji: 'ru', aliases: [], row: 'ra', dakuten: false },
  { char: 'れ', romaji: 're', aliases: [], row: 'ra', dakuten: false },
  { char: 'ろ', romaji: 'ro', aliases: [], row: 'ra', dakuten: false },

  // wa-row (3)
  { char: 'わ', romaji: 'wa', aliases: [], row: 'wa', dakuten: false },
  { char: 'を', romaji: 'wo', aliases: ['o'], row: 'wa', dakuten: false },
  { char: 'ん', romaji: 'n', aliases: ['nn'], row: 'wa', dakuten: false },
];

export const DAKUTEN_KANA = [
  // ga-row (ka + dakuten)
  { char: 'が', romaji: 'ga', aliases: [], row: 'ka', dakuten: true },
  { char: 'ぎ', romaji: 'gi', aliases: [], row: 'ka', dakuten: true },
  { char: 'ぐ', romaji: 'gu', aliases: [], row: 'ka', dakuten: true },
  { char: 'げ', romaji: 'ge', aliases: [], row: 'ka', dakuten: true },
  { char: 'ご', romaji: 'go', aliases: [], row: 'ka', dakuten: true },

  // za-row (sa + dakuten)
  { char: 'ざ', romaji: 'za', aliases: [], row: 'sa', dakuten: true },
  { char: 'じ', romaji: 'ji', aliases: ['zi'], row: 'sa', dakuten: true },
  { char: 'ず', romaji: 'zu', aliases: [], row: 'sa', dakuten: true },
  { char: 'ぜ', romaji: 'ze', aliases: [], row: 'sa', dakuten: true },
  { char: 'ぞ', romaji: 'zo', aliases: [], row: 'sa', dakuten: true },

  // da-row (ta + dakuten)
  { char: 'だ', romaji: 'da', aliases: [], row: 'ta', dakuten: true },
  { char: 'ぢ', romaji: 'ji', aliases: ['di', 'zi', 'dji'], row: 'ta', dakuten: true },
  { char: 'づ', romaji: 'zu', aliases: ['du', 'dzu'], row: 'ta', dakuten: true },
  { char: 'で', romaji: 'de', aliases: [], row: 'ta', dakuten: true },
  { char: 'ど', romaji: 'do', aliases: [], row: 'ta', dakuten: true },

  // ba-row (ha + dakuten)
  { char: 'ば', romaji: 'ba', aliases: [], row: 'ha', dakuten: true },
  { char: 'び', romaji: 'bi', aliases: [], row: 'ha', dakuten: true },
  { char: 'ぶ', romaji: 'bu', aliases: [], row: 'ha', dakuten: true },
  { char: 'べ', romaji: 'be', aliases: [], row: 'ha', dakuten: true },
  { char: 'ぼ', romaji: 'bo', aliases: [], row: 'ha', dakuten: true },

  // pa-row (ha + handakuten)
  { char: 'ぱ', romaji: 'pa', aliases: [], row: 'ha', dakuten: true },
  { char: 'ぴ', romaji: 'pi', aliases: [], row: 'ha', dakuten: true },
  { char: 'ぷ', romaji: 'pu', aliases: [], row: 'ha', dakuten: true },
  { char: 'ぺ', romaji: 'pe', aliases: [], row: 'ha', dakuten: true },
  { char: 'ぽ', romaji: 'po', aliases: [], row: 'ha', dakuten: true },
];

export const ALL_KANA = [...BASIC_KANA, ...DAKUTEN_KANA];

export const KANA_BY_CHAR = Object.fromEntries(
  ALL_KANA.map((item) => [item.char, item])
);

const RAW_WORDS = [
  // --- 40 Basic Words (hasDakuten: false) ---
  { id: 'konnichiwa', hiragana: 'こんにちは', romaji: 'konnichiwa', accepted: ['konnichiwa', 'konnichiha', 'konnitiwa', 'konnitiha'], english: 'Hello', hasDakuten: false },
  { id: 'sakura', hiragana: 'さくら', romaji: 'sakura', accepted: ['sakura'], english: 'Cherry blossom', hasDakuten: false },
  { id: 'neko', hiragana: 'ねこ', romaji: 'neko', accepted: ['neko'], english: 'Cat', hasDakuten: false },
  { id: 'inu', hiragana: 'いぬ', romaji: 'inu', accepted: ['inu'], english: 'Dog', hasDakuten: false },
  { id: 'yama', hiragana: 'やま', romaji: 'yama', accepted: ['yama'], english: 'Mountain', hasDakuten: false },
  { id: 'umi', hiragana: 'うみ', romaji: 'umi', accepted: ['umi'], english: 'Sea', hasDakuten: false },
  { id: 'sora', hiragana: 'そら', romaji: 'sora', accepted: ['sora'], english: 'Sky', hasDakuten: false },
  { id: 'hana', hiragana: 'はな', romaji: 'hana', accepted: ['hana'], english: 'Flower', hasDakuten: false },
  { id: 'hoshi', hiragana: 'ほし', romaji: 'hoshi', accepted: ['hoshi', 'hosi'], english: 'Star', hasDakuten: false },
  { id: 'tsuki', hiragana: 'つき', romaji: 'tsuki', accepted: ['tsuki', 'tuki'], english: 'Moon', hasDakuten: false },
  { id: 'sensei', hiragana: 'せんせい', romaji: 'sensei', accepted: ['sensei'], english: 'Teacher', hasDakuten: false },
  { id: 'ohayou', hiragana: 'おはよう', romaji: 'ohayou', accepted: ['ohayou', 'ohayo'], english: 'Good morning', hasDakuten: false },
  { id: 'sayounara', hiragana: 'さようなら', romaji: 'sayounara', accepted: ['sayounara', 'sayonara'], english: 'Goodbye', hasDakuten: false },
  { id: 'sushi', hiragana: 'すし', romaji: 'sushi', accepted: ['sushi', 'susi'], english: 'Sushi', hasDakuten: false },
  { id: 'kokoro', hiragana: 'こころ', romaji: 'kokoro', accepted: ['kokoro'], english: 'Heart', hasDakuten: false },
  { id: 'ame', hiragana: 'あめ', romaji: 'ame', accepted: ['ame'], english: 'Rain', hasDakuten: false },
  { id: 'yuki', hiragana: 'ゆき', romaji: 'yuki', accepted: ['yuki'], english: 'Snow', hasDakuten: false },
  { id: 'mori', hiragana: 'もり', romaji: 'mori', accepted: ['mori'], english: 'Forest', hasDakuten: false },
  { id: 'kawa', hiragana: 'かわ', romaji: 'kawa', accepted: ['kawa'], english: 'River', hasDakuten: false },
  { id: 'nomu', hiragana: 'のむ', romaji: 'nomu', accepted: ['nomu'], english: 'To drink', hasDakuten: false },
  { id: 'miru', hiragana: 'みる', romaji: 'miru', accepted: ['miru'], english: 'To see', hasDakuten: false },
  { id: 'iku', hiragana: 'いく', romaji: 'iku', accepted: ['iku'], english: 'To go', hasDakuten: false },
  { id: 'nihon', hiragana: 'にほん', romaji: 'nihon', accepted: ['nihon'], english: 'Japan', hasDakuten: false },
  { id: 'asa', hiragana: 'あさ', romaji: 'asa', accepted: ['asa'], english: 'Morning', hasDakuten: false },
  { id: 'yoru', hiragana: 'よる', romaji: 'yoru', accepted: ['yoru'], english: 'Night', hasDakuten: false },
  { id: 'haru', hiragana: 'はる', romaji: 'haru', accepted: ['haru'], english: 'Spring', hasDakuten: false },
  { id: 'natsu', hiragana: 'なつ', romaji: 'natsu', accepted: ['natsu', 'natu'], english: 'Summer', hasDakuten: false },
  { id: 'aki', hiragana: 'あき', romaji: 'aki', accepted: ['aki'], english: 'Autumn', hasDakuten: false },
  { id: 'fuyu', hiragana: 'ふゆ', romaji: 'fuyu', accepted: ['fuyu', 'huyu'], english: 'Winter', hasDakuten: false },
  { id: 'tori', hiragana: 'とり', romaji: 'tori', accepted: ['tori'], english: 'Bird', hasDakuten: false },
  { id: 'sakana', hiragana: 'さかな', romaji: 'sakana', accepted: ['sakana'], english: 'Fish', hasDakuten: false },
  { id: 'kumo', hiragana: 'くも', romaji: 'kumo', accepted: ['kumo'], english: 'Cloud', hasDakuten: false },
  { id: 'ie', hiragana: 'いえ', romaji: 'ie', accepted: ['ie'], english: 'House', hasDakuten: false },
  { id: 'michi', hiragana: 'みち', romaji: 'michi', accepted: ['michi', 'miti'], english: 'Road / Path', hasDakuten: false },
  { id: 'kuruma', hiragana: 'くるま', romaji: 'kuruma', accepted: ['kuruma'], english: 'Car', hasDakuten: false },
  { id: 'hon', hiragana: 'ほん', romaji: 'hon', accepted: ['hon'], english: 'Book', hasDakuten: false },
  { id: 'yume', hiragana: 'ゆめ', romaji: 'yume', accepted: ['yume'], english: 'Dream', hasDakuten: false },
  { id: 'hikari', hiragana: 'ひかり', romaji: 'hikari', accepted: ['hikari'], english: 'Light', hasDakuten: false },
  { id: 'uta', hiragana: 'うた', romaji: 'uta', accepted: ['uta'], english: 'Song', hasDakuten: false },
  { id: 'sekai', hiragana: 'せかい', romaji: 'sekai', accepted: ['sekai'], english: 'World', hasDakuten: false },

  // --- 24 Dakuten & Handakuten Words (hasDakuten: true) ---
  { id: 'arigatou', hiragana: 'ありがとう', romaji: 'arigatou', accepted: ['arigatou', 'arigato'], english: 'Thank you', hasDakuten: true },
  { id: 'mizu', hiragana: 'みず', romaji: 'mizu', accepted: ['mizu'], english: 'Water', hasDakuten: true },
  { id: 'tomodachi', hiragana: 'ともだち', romaji: 'tomodachi', accepted: ['tomodachi', 'tomodati'], english: 'Friend', hasDakuten: true },
  { id: 'kaze', hiragana: 'かぜ', romaji: 'kaze', accepted: ['kaze'], english: 'Wind', hasDakuten: true },
  { id: 'taberu', hiragana: 'たべる', romaji: 'taberu', accepted: ['taberu'], english: 'To eat', hasDakuten: true },
  { id: 'genki', hiragana: 'げんき', romaji: 'genki', accepted: ['genki'], english: 'Energetic / Fine', hasDakuten: true },
  { id: 'daisuki', hiragana: 'だいすき', romaji: 'daisuki', accepted: ['daisuki'], english: 'Love / Favorite', hasDakuten: true },
  { id: 'gohan', hiragana: 'ごはん', romaji: 'gohan', accepted: ['gohan'], english: 'Rice / Meal', hasDakuten: true },
  { id: 'ringo', hiragana: 'りんご', romaji: 'ringo', accepted: ['ringo'], english: 'Apple', hasDakuten: true },
  { id: 'tamago', hiragana: 'たまご', romaji: 'tamago', accepted: ['tamago'], english: 'Egg', hasDakuten: true },
  { id: 'mado', hiragana: 'まど', romaji: 'mado', accepted: ['mado'], english: 'Window', hasDakuten: true },
  { id: 'kagi', hiragana: 'かぎ', romaji: 'kagi', accepted: ['kagi'], english: 'Key', hasDakuten: true },
  { id: 'megane', hiragana: 'めがね', romaji: 'megane', accepted: ['megane'], english: 'Glasses', hasDakuten: true },
  { id: 'tegami', hiragana: 'てがみ', romaji: 'tegami', accepted: ['tegami'], english: 'Letter', hasDakuten: true },
  { id: 'kaban', hiragana: 'かばん', romaji: 'kaban', accepted: ['kaban'], english: 'Bag', hasDakuten: true },
  { id: 'enpitsu', hiragana: 'えんぴつ', romaji: 'enpitsu', accepted: ['enpitsu', 'enpitu', 'empitsu'], english: 'Pencil', hasDakuten: true },
  { id: 'sanpo', hiragana: 'さんぽ', romaji: 'sanpo', accepted: ['sanpo', 'sampo'], english: 'Walk / Stroll', hasDakuten: true },
  { id: 'ongaku', hiragana: 'おんがく', romaji: 'ongaku', accepted: ['ongaku'], english: 'Music', hasDakuten: true },
  { id: 'eiga', hiragana: 'えいが', romaji: 'eiga', accepted: ['eiga'], english: 'Movie', hasDakuten: true },
  { id: 'jikan', hiragana: 'じかん', romaji: 'jikan', accepted: ['jikan', 'zikan'], english: 'Time', hasDakuten: true },
  { id: 'chizu', hiragana: 'ちず', romaji: 'chizu', accepted: ['chizu', 'tizu'], english: 'Map', hasDakuten: true },
  { id: 'kotoba', hiragana: 'ことば', romaji: 'kotoba', accepted: ['kotoba'], english: 'Word / Language', hasDakuten: true },
  { id: 'pan', hiragana: 'ぱん', romaji: 'pan', accepted: ['pan'], english: 'Bread', hasDakuten: true },
  { id: 'tenpura', hiragana: 'てんぷら', romaji: 'tenpura', accepted: ['tenpura', 'tempura'], english: 'Tempura', hasDakuten: true },
];

export const WORDS = RAW_WORDS.map((w) => ({
  ...w,
  chars: Array.from(w.hiragana),
}));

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
