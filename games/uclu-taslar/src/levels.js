export const TILE_TYPES = [
  { id: 0, key: 'strawberry', name: 'Çilek', bg: '#FFE4EC', accent: '#FF4D79' },
  { id: 1, key: 'orange', name: 'Portakal', bg: '#FFF0DC', accent: '#FF8A2B' },
  { id: 2, key: 'watermelon', name: 'Karpuz', bg: '#E3FCEF', accent: '#28B872' },
  { id: 3, key: 'blueberry', name: 'Yaban Mersini', bg: '#E6EEFF', accent: '#4C7DFF' },
  { id: 4, key: 'kiwi', name: 'Kivi', bg: '#EEFAD6', accent: '#75C92A' },
  { id: 5, key: 'lemon', name: 'Limon', bg: '#FFFBD6', accent: '#F2C200' },
  { id: 6, key: 'donut', name: 'Donut', bg: '#FDE8F7', accent: '#E85DC4' },
  { id: 7, key: 'star', name: 'Yıldız', bg: '#FFF4D4', accent: '#FFB21A' },
  { id: 8, key: 'gem', name: 'Kristal', bg: '#DCF9FF', accent: '#12B5E5' },
  { id: 9, key: 'sakura', name: 'Çiçek', bg: '#FFE9F2', accent: '#FF70A6' },
  { id: 10, key: 'clover', name: 'Yonca', bg: '#DDF9E8', accent: '#22B573' },
  { id: 11, key: 'heart', name: 'Kalp', bg: '#F1E6FF', accent: '#9B6BFF' },
];

function rect(x0, y0, cols, rows, layer, stepX = 1, stepY = 1) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({ x: x0 + c * stepX, y: y0 + r * stepY, layer });
    }
  }
  return out;
}

function exclude(cells, skipSet) {
  return cells.filter((c) => !skipSet.has(`${c.x},${c.y}`));
}

function pts(layer, coords) {
  return coords.map(([x, y]) => ({ x, y, layer }));
}

export const LEVELS = [
  // =========================================================================
  // KOLAY (Levels 1–4): 18–30 tiles, 2–3 layers, Mahjong + Face-Down + Golden (L3+)
  // =========================================================================
  {
    id: 1,
    name: 'Çiçek Bahçesi',
    difficulty: 'Kolay',
    symbolCount: 4,
    parMoves: 18,
    faceDownRatio: 0.2,
    iceCount: 0,
    doubleIceCount: 0,
    hasGolden: false,
    // 12 + 6 = 18 tiles (2 layers)
    layout: [
      ...rect(0, 0, 4, 3, 0),
      ...rect(0.5, 0.5, 3, 2, 1),
    ],
  },
  {
    id: 2,
    name: 'Güneşli Teras',
    difficulty: 'Kolay',
    symbolCount: 5,
    parMoves: 24,
    faceDownRatio: 0.2,
    iceCount: 0,
    doubleIceCount: 0,
    hasGolden: false,
    // 16 + 8 = 24 tiles (2 layers, sunny ring top)
    layout: [
      ...rect(0, 0, 4, 4, 0),
      ...exclude(rect(0.5, 0.5, 3, 3, 1), new Set(['1.5,1.5'])),
    ],
  },
  {
    id: 3,
    name: 'Küçük Piramit',
    difficulty: 'Kolay',
    symbolCount: 5,
    parMoves: 27,
    faceDownRatio: 0.22,
    iceCount: 0,
    doubleIceCount: 0,
    hasGolden: true,
    // 16 + 9 + 2 = 27 tiles (3 layers)
    layout: [
      ...rect(0, 0, 4, 4, 0),
      ...rect(0.5, 0.5, 3, 3, 1),
      ...pts(2, [
        [1, 1.5],
        [2, 1.5],
      ]),
    ],
  },
  {
    id: 4,
    name: 'İkiz Kuleler',
    difficulty: 'Kolay',
    symbolCount: 6,
    parMoves: 30,
    faceDownRatio: 0.25,
    iceCount: 0,
    doubleIceCount: 0,
    hasGolden: true,
    // Twin towers joined by a 3-tile skybridge: 18 + 9 + 3 = 30 tiles (3 layers)
    layout: [
      ...rect(0, 0, 3, 3, 0),
      ...rect(4, 0, 3, 3, 0),
      ...rect(0.5, 0.5, 2, 2, 1),
      ...rect(4.5, 0.5, 2, 2, 1),
      ...pts(1, [[3, 1]]),
      ...pts(2, [
        [2, 1],
        [3, 1],
        [4, 1],
      ]),
    ],
  },

  // =========================================================================
  // ORTA (Levels 5–10): 36–51 tiles, 3 layers, Transparent Ice starts Level 5!
  // =========================================================================
  {
    id: 5,
    name: 'Buzlu Papatya',
    difficulty: 'Orta',
    symbolCount: 6,
    parMoves: 36,
    faceDownRatio: 0.28,
    iceCount: 3,
    doubleIceCount: 0,
    hasGolden: true,
    // Blossom silhouette with exposed petal tips: 24 + 9 + 3 = 36 tiles (3 layers)
    layout: [
      ...exclude(
        rect(0, 0, 7, 4, 0),
        new Set(['0,0', '6,0', '0,3', '6,3'])
      ),
      ...rect(2, 0.5, 3, 3, 1),
      ...pts(2, [
        [2, 1.5],
        [3, 1.5],
        [4, 1.5],
      ]),
    ],
  },
  {
    id: 6,
    name: 'Gökkuşağı Köprüsü',
    difficulty: 'Orta',
    symbolCount: 7,
    parMoves: 39,
    faceDownRatio: 0.3,
    iceCount: 4,
    doubleIceCount: 0,
    hasGolden: true,
    // Wide arched bridge with 5-tile crest: 24 + 10 + 5 = 39 tiles (3 layers)
    layout: [
      ...rect(0, 0, 8, 3, 0),
      ...rect(1.5, 0.5, 5, 2, 1),
      ...rect(1.5, 1, 5, 1, 2),
    ],
  },
  {
    id: 7,
    name: 'Elmas Bahçe',
    difficulty: 'Orta',
    symbolCount: 7,
    parMoves: 42,
    faceDownRatio: 0.32,
    iceCount: 5,
    doubleIceCount: 0,
    hasGolden: true,
    // Symmetrical faceted diamond garden: 25 + 12 + 5 = 42 tiles (3 layers)
    layout: [
      ...pts(0, [
        [3, 0], [4, 0], [5, 0],
        [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1],
        [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
        [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
        [3, 4], [4, 4], [5, 4],
      ]),
      ...rect(2.5, 1, 4, 3, 1),
      ...pts(2, [
        [4, 1],
        [3, 2], [4, 2], [5, 2],
        [4, 3],
      ]),
    ],
  },
  {
    id: 8,
    name: 'Kelebek Kanadı',
    difficulty: 'Orta',
    symbolCount: 8,
    parMoves: 45,
    faceDownRatio: 0.34,
    iceCount: 5,
    doubleIceCount: 0,
    hasGolden: true,
    // Butterfly wings + interlocking body: 24 + 15 + 6 = 45 tiles (3 layers)
    layout: [
      ...rect(0, 0, 3, 4, 0),
      ...rect(4, 0, 3, 4, 0),
      ...rect(1, 0.5, 2, 3, 1),
      ...rect(4, 0.5, 2, 3, 1),
      ...pts(1, [
        [3, 0.5],
        [3, 1.5],
        [3, 2.5],
      ]),
      ...pts(2, [
        [2, 1], [3, 1], [4, 1],
        [2, 2], [3, 2], [4, 2],
      ]),
    ],
  },
  {
    id: 9,
    name: 'Bahar Köşkü',
    difficulty: 'Orta',
    symbolCount: 8,
    parMoves: 48,
    faceDownRatio: 0.35,
    iceCount: 6,
    doubleIceCount: 0,
    hasGolden: true,
    // Spring pavilion with 5-wide roof ridge: 28 + 15 + 5 = 48 tiles (3 layers)
    layout: [
      ...exclude(
        rect(0, 0, 8, 4, 0),
        new Set(['0,0', '7,0', '0,3', '7,3'])
      ),
      ...rect(1.5, 0.5, 5, 3, 1),
      ...rect(1.5, 1.5, 5, 1, 2),
    ],
  },
  {
    id: 10,
    name: 'Deniz Yıldızı',
    difficulty: 'Orta',
    symbolCount: 8,
    parMoves: 51,
    faceDownRatio: 0.36,
    iceCount: 6,
    doubleIceCount: 0,
    hasGolden: true,
    // Radiant starfish terrace: 27 + 15 + 9 = 51 tiles (3 layers)
    layout: [
      ...exclude(
        rect(0, 0, 7, 5, 0),
        new Set(['0,0', '6,0', '0,1', '6,1', '0,3', '6,3', '0,4', '6,4'])
      ),
      ...rect(1, 1, 5, 3, 1),
      ...rect(2, 1, 3, 3, 2),
    ],
  },

  // =========================================================================
  // ZOR (Levels 11–17): 54–69 tiles, 4 layers, Double-Layer Ice starts Level 13!
  // =========================================================================
  {
    id: 11,
    name: 'Kale Surları',
    difficulty: 'Zor',
    symbolCount: 9,
    parMoves: 54,
    faceDownRatio: 0.38,
    iceCount: 7,
    doubleIceCount: 0,
    hasGolden: true,
    // Fortress bastion walls & central battlement ridge: 24 + 18 + 8 + 4 = 54 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 8, 4, 0),
        new Set(['2,0', '3,0', '4,0', '5,0', '2,3', '3,3', '4,3', '5,3'])
      ),
      ...rect(1, 0.5, 6, 3, 1),
      ...rect(2, 1, 4, 2, 2),
      ...rect(2, 1.5, 4, 1, 3),
    ],
  },
  {
    id: 12,
    name: 'Üçlü Kuleler',
    difficulty: 'Zor',
    symbolCount: 9,
    parMoves: 57,
    faceDownRatio: 0.4,
    iceCount: 8,
    doubleIceCount: 0,
    hasGolden: true,
    // Three tall towers joined by a grand skybridge: 27 + 18 + 9 + 3 = 57 tiles (4 layers)
    layout: [
      ...rect(0, 0, 9, 3, 0),
      ...rect(1, 0, 2, 3, 1),
      ...rect(3.5, 0, 2, 3, 1),
      ...rect(6, 0, 2, 3, 1),
      ...rect(1, 1, 7, 1, 2),
      ...pts(2, [
        [4, 0],
        [4, 2],
      ]),
      ...pts(3, [
        [3, 1],
        [4, 1],
        [5, 1],
      ]),
    ],
  },
  {
    id: 13,
    name: 'Buzul Sarayı',
    difficulty: 'Zor',
    symbolCount: 9,
    parMoves: 60,
    faceDownRatio: 0.42,
    iceCount: 9,
    doubleIceCount: 2,
    hasGolden: true,
    // Stepped glacial palace (introduces double-layer ice!): 32 + 18 + 6 + 4 = 60 tiles (4 layers)
    layout: [
      ...rect(0, 0, 8, 4, 0),
      ...rect(1, 0.5, 6, 3, 1),
      ...rect(2.5, 1, 3, 2, 2),
      ...rect(2, 1.5, 4, 1, 3),
    ],
  },
  {
    id: 14,
    name: 'Kristal Katedral',
    difficulty: 'Zor',
    symbolCount: 10,
    parMoves: 60,
    faceDownRatio: 0.43,
    iceCount: 9,
    doubleIceCount: 3,
    hasGolden: true,
    // Grand cathedral cross: 33 + 15 + 9 + 3 = 60 tiles (4 layers)
    layout: [
      ...rect(0, 1, 9, 3, 0),
      ...rect(3, 0, 3, 1, 0),
      ...rect(3, 4, 3, 1, 0),
      ...rect(2, 1, 5, 3, 1),
      ...rect(3, 1, 3, 3, 2),
      ...pts(3, [
        [3, 2],
        [4, 2],
        [5, 2],
      ]),
    ],
  },
  {
    id: 15,
    name: 'Yıldız Labirenti',
    difficulty: 'Zor',
    symbolCount: 10,
    parMoves: 63,
    faceDownRatio: 0.44,
    iceCount: 10,
    doubleIceCount: 3,
    hasGolden: true,
    // Radiant cross-star mandala: 33 + 18 + 9 + 3 = 63 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 9, 5, 0),
        new Set([
          '0,0', '1,0', '7,0', '8,0',
          '0,1', '8,1',
          '0,3', '8,3',
          '0,4', '1,4', '7,4', '8,4',
        ])
      ),
      ...rect(1.5, 1, 6, 3, 1),
      ...rect(3, 1, 3, 3, 2),
      ...pts(3, [
        [3, 2],
        [4, 2],
        [5, 2],
      ]),
    ],
  },
  {
    id: 16,
    name: 'Zümrüt Çelenk',
    difficulty: 'Zor',
    symbolCount: 10,
    parMoves: 66,
    faceDownRatio: 0.46,
    iceCount: 10,
    doubleIceCount: 4,
    hasGolden: true,
    // Hollow emerald courtyard wreath: 36 + 20 + 8 + 2 = 66 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 9, 5, 0),
        new Set(['0,0', '8,0', '0,4', '8,4', '3,2', '4,2', '5,2', '4,1', '4,3'])
      ),
      ...exclude(
        rect(1, 0.5, 7, 4, 1),
        new Set(['3,1.5', '4,1.5', '5,1.5', '3,2.5', '4,2.5', '5,2.5', '4,0.5', '4,3.5'])
      ),
      ...pts(2, [
        [3, 0.5], [5, 0.5],
        [1.5, 1.5], [6.5, 1.5],
        [1.5, 2.5], [6.5, 2.5],
        [3, 3.5], [5, 3.5],
      ]),
      ...pts(3, [
        [1.5, 2],
        [6.5, 2],
      ]),
    ],
  },
  {
    id: 17,
    name: 'Doğu Tapınağı',
    difficulty: 'Zor',
    symbolCount: 11,
    parMoves: 69,
    faceDownRatio: 0.48,
    iceCount: 11,
    doubleIceCount: 4,
    hasGolden: true,
    // Layered eastern pagoda: 37 + 18 + 10 + 4 = 69 tiles (4 layers)
    layout: [
      ...rect(0, 1, 9, 3, 0),
      ...rect(2, 0, 5, 1, 0),
      ...rect(2, 4, 5, 1, 0),
      ...rect(1.5, 1, 6, 3, 1),
      ...rect(2, 1.5, 5, 2, 2),
      ...rect(2.5, 2, 4, 1, 3),
    ],
  },

  // =========================================================================
  // USTA (Levels 18–24): 72–87 tiles, 4 layers, 11–12 symbols, High Mystery & Ice
  // =========================================================================
  {
    id: 18,
    name: 'Kraliyet Bahçesi',
    difficulty: 'Usta',
    symbolCount: 11,
    parMoves: 72,
    faceDownRatio: 0.5,
    iceCount: 11,
    doubleIceCount: 4,
    hasGolden: true,
    // Grand stepped royal terrace: 36 + 21 + 10 + 5 = 72 tiles (4 layers)
    layout: [
      ...rect(0, 0, 9, 4, 0),
      ...rect(1, 0.5, 7, 3, 1),
      ...rect(2, 1, 5, 2, 2),
      ...rect(2, 1.5, 5, 1, 3),
    ],
  },
  {
    id: 19,
    name: 'Safir Köprü',
    difficulty: 'Usta',
    symbolCount: 11,
    parMoves: 75,
    faceDownRatio: 0.51,
    iceCount: 12,
    doubleIceCount: 5,
    hasGolden: true,
    // Sapphire twin-flank bridge: 39 + 21 + 12 + 3 = 75 tiles (4 layers)
    layout: [
      ...rect(0, 1, 9, 3, 0),
      ...rect(1.5, 0, 6, 1, 0),
      ...rect(1.5, 4, 6, 1, 0),
      ...rect(1, 1, 7, 3, 1),
      ...rect(2.5, 1, 4, 3, 2),
      ...pts(3, [
        [3, 2],
        [4, 2],
        [5, 2],
      ]),
    ],
  },
  {
    id: 20,
    name: 'Altın Lotus',
    difficulty: 'Usta',
    symbolCount: 11,
    parMoves: 78,
    faceDownRatio: 0.52,
    iceCount: 12,
    doubleIceCount: 5,
    hasGolden: true,
    // Blooming golden lotus mandala: 41 + 21 + 12 + 4 = 78 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 9, 5, 0),
        new Set(['0,0', '8,0', '0,4', '8,4'])
      ),
      ...rect(1, 1, 7, 3, 1),
      ...rect(1.5, 1.5, 6, 2, 2),
      ...rect(2.5, 2, 4, 1, 3),
    ],
  },
  {
    id: 21,
    name: 'Ejderha Sırtı',
    difficulty: 'Usta',
    symbolCount: 12,
    parMoves: 78,
    faceDownRatio: 0.53,
    iceCount: 13,
    doubleIceCount: 5,
    hasGolden: true,
    // Dense 10-wide classic Mahjong dragon spine: 40 + 24 + 10 + 4 = 78 tiles (4 layers)
    layout: [
      ...rect(0, 0, 10, 4, 0),
      ...rect(1, 0.5, 8, 3, 1),
      ...rect(2.5, 1, 5, 2, 2),
      ...rect(3, 1.5, 4, 1, 3),
    ],
  },
  {
    id: 22,
    name: 'Buz Kalesi',
    difficulty: 'Usta',
    symbolCount: 12,
    parMoves: 81,
    faceDownRatio: 0.54,
    iceCount: 13,
    doubleIceCount: 6,
    hasGolden: true,
    // Fortified ice citadel: 41 + 24 + 12 + 4 = 81 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 9, 5, 0),
        new Set(['4,0', '4,4', '0,2', '8,2'])
      ),
      ...rect(1.5, 0.5, 6, 4, 1),
      ...rect(2.5, 1, 4, 3, 2),
      ...rect(2.5, 2, 4, 1, 3),
    ],
  },
  {
    id: 23,
    name: 'İmparatorluk Mührü',
    difficulty: 'Usta',
    symbolCount: 12,
    parMoves: 84,
    faceDownRatio: 0.54,
    iceCount: 14,
    doubleIceCount: 6,
    hasGolden: true,
    // Full imperial seal pyramid: 45 + 24 + 12 + 3 = 84 tiles (4 layers)
    layout: [
      ...rect(0, 0, 9, 5, 0),
      ...rect(1.5, 0.5, 6, 4, 1),
      ...rect(2.5, 1, 4, 3, 2),
      ...pts(3, [
        [3, 2],
        [4, 2],
        [5, 2],
      ]),
    ],
  },
  {
    id: 24,
    name: 'Göklerin Şatosu',
    difficulty: 'Usta',
    symbolCount: 12,
    parMoves: 87,
    faceDownRatio: 0.55,
    iceCount: 14,
    doubleIceCount: 6,
    hasGolden: true,
    // Grand sky citadel: 46 + 24 + 12 + 5 = 87 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 10, 5, 0),
        new Set(['0,0', '9,0', '0,4', '9,4'])
      ),
      ...rect(1, 1, 8, 3, 1),
      ...rect(2, 1.5, 6, 2, 2),
      ...rect(2.5, 2, 5, 1, 3),
    ],
  },

  // =========================================================================
  // EFSANE (Level 25): GRAND FINALE — 96 tiles, 5 layers, 12 symbols!
  // =========================================================================
  {
    id: 25,
    name: 'Büyük Final • Anne Tacı',
    difficulty: 'Efsane',
    symbolCount: 12,
    parMoves: 96,
    faceDownRatio: 0.55,
    iceCount: 15,
    doubleIceCount: 7,
    hasGolden: true,
    goldenOnCrownPeak: true,
    // Majestic 5-layer Crown: 39 + 27 + 18 + 9 + 3 = 96 tiles (5 layers!)
    layout: [
      // Layer 0 (39 tiles): Regal base cushion + 3 outer crown spires
      ...rect(0, 1, 9, 4, 0),
      ...pts(0, [
        [0, 0],
        [4, 0],
        [8, 0],
      ]),
      // Layer 1 (27 tiles): Golden band & inner gallery
      ...rect(1, 1, 7, 3, 1),
      ...rect(1.5, 4, 6, 1, 1),
      // Layer 2 (18 tiles): Sculpted crown arch
      ...rect(1.5, 1.5, 6, 3, 2),
      // Layer 3 (9 tiles): Royal inner dais + top crest jewel
      ...rect(2.5, 1.5, 4, 2, 3),
      ...pts(3, [[4, 0.5]]),
      // Layer 4 (3 tiles): Gleaming Golden Crown Peak triplet!
      ...pts(4, [
        [2.5, 2],
        [4, 2],
        [5.5, 2],
      ]),
    ],
  },
];

export function getLevelById(id) {
  const numId = Number(id);
  return LEVELS.find((lvl) => lvl.id === numId) || LEVELS[0];
}
