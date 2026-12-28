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
  {
    id: 1,
    name: 'Çiçek Bahçesi',
    difficulty: 'Kolay',
    symbolCount: 4,
    parMoves: 18,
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
    // Left tower (9 + 4 + 2) + Right tower (9 + 4 + 2) = 30 tiles (3 layers)
    layout: [
      ...rect(0, 0, 3, 3, 0),
      ...rect(4, 0, 3, 3, 0),
      ...rect(0.5, 0.5, 2, 2, 1),
      ...rect(4.5, 0.5, 2, 2, 1),
      ...pts(2, [
        [0.5, 1],
        [1.5, 1],
        [4.5, 1],
        [5.5, 1],
      ]),
    ],
  },
  {
    id: 5,
    name: 'Papatya Tarlası',
    difficulty: 'Orta',
    symbolCount: 6,
    parMoves: 36,
    // Flower silhouette: 21 + 12 + 3 = 36 tiles (3 layers)
    layout: [
      ...exclude(
        rect(0, 0, 5, 5, 0),
        new Set(['0,0', '4,0', '0,4', '4,4'])
      ),
      ...exclude(
        rect(0.5, 0.5, 4, 4, 1),
        new Set(['0.5,0.5', '3.5,0.5', '0.5,3.5', '3.5,3.5'])
      ),
      ...pts(2, [
        [1, 2],
        [2, 2],
        [3, 2],
      ]),
    ],
  },
  {
    id: 6,
    name: 'Gökkuşağı Köprüsü',
    difficulty: 'Orta',
    symbolCount: 7,
    parMoves: 39,
    // Wide arched bridge: 21 + 12 + 6 = 39 tiles (3 layers)
    layout: [
      ...rect(0, 0, 7, 3, 0),
      ...rect(0.5, 0.5, 6, 2, 1),
      ...rect(0.5, 1, 6, 1, 2),
    ],
  },
  {
    id: 7,
    name: 'Elmas Bahçe',
    difficulty: 'Orta',
    symbolCount: 7,
    parMoves: 42,
    // Symmetrical diamond: 23 + 12 + 7 = 42 tiles (3 layers)
    layout: [
      ...pts(0, [
        [2, 0], [3, 0], [4, 0],
        [1, 1], [2, 1], [3, 1], [4, 1], [5, 1],
        [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
        [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
        [2, 4], [3, 4], [4, 4],
      ]),
      ...pts(1, [
        [2.5, 0.5], [3.5, 0.5],
        [1.5, 1.5], [2.5, 1.5], [3.5, 1.5], [4.5, 1.5],
        [1.5, 2.5], [2.5, 2.5], [3.5, 2.5], [4.5, 2.5],
        [2.5, 3.5], [3.5, 3.5],
      ]),
      ...pts(2, [
        [3, 1],
        [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
        [3, 3],
      ]),
    ],
  },
  {
    id: 8,
    name: 'Kelebek Kanadı',
    difficulty: 'Orta',
    symbolCount: 8,
    parMoves: 45,
    // Butterfly wings + center body: 24 + 15 + 6 = 45 tiles (3 layers)
    layout: [
      ...rect(0, 0, 3, 4, 0),
      ...rect(4, 0, 3, 4, 0),
      ...rect(0.5, 0.5, 2, 3, 1),
      ...rect(4.5, 0.5, 2, 3, 1),
      ...pts(1, [
        [3, 0.5],
        [3, 1.5],
        [3, 2.5],
      ]),
      ...pts(2, [
        [1, 1], [1, 2],
        [3, 1], [3, 2],
        [5, 1], [5, 2],
      ]),
    ],
  },
  {
    id: 9,
    name: 'Altın Piramit',
    difficulty: 'Orta',
    symbolCount: 8,
    parMoves: 48,
    // Classic 4-layer pyramid: 25 + 16 + 6 + 1 = 48 tiles (4 layers)
    layout: [
      ...rect(0, 0, 5, 5, 0),
      ...rect(0.5, 0.5, 4, 4, 1),
      ...rect(1, 1.5, 3, 2, 2),
      ...pts(3, [[2, 2]]),
    ],
  },
  {
    id: 10,
    name: 'Kale Surları',
    difficulty: 'Zor',
    symbolCount: 9,
    parMoves: 51,
    // Fortress with twin bastion walls and central keep: 26 + 16 + 7 + 2 = 51 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 6, 5, 0),
        new Set(['2,0', '3,0', '2,4', '3,4'])
      ),
      ...rect(0.5, 0.5, 2, 4, 1),
      ...rect(3.5, 0.5, 2, 4, 1),
      ...pts(2, [
        [1, 1], [2.5, 1], [4, 1],
        [2.5, 2],
        [1, 3], [2.5, 3], [4, 3],
      ]),
      ...pts(3, [
        [2.5, 1.5],
        [2.5, 2.5],
      ]),
    ],
  },
  {
    id: 11,
    name: 'Yıldız Labirenti',
    difficulty: 'Zor',
    symbolCount: 9,
    parMoves: 54,
    // Radiant cross-star mandala: 27 + 16 + 9 + 2 = 54 tiles (4 layers)
    layout: [
      ...exclude(
        rect(0, 0, 7, 5, 0),
        new Set(['0,0', '1,0', '5,0', '6,0', '0,4', '1,4', '5,4', '6,4'])
      ),
      ...rect(1.5, 0.5, 4, 4, 1),
      ...rect(2, 1, 3, 3, 2),
      ...pts(3, [
        [2.5, 2],
        [3.5, 2],
      ]),
    ],
  },
  {
    id: 12,
    name: 'Üçlü Kuleler',
    difficulty: 'Zor',
    symbolCount: 10,
    parMoves: 57,
    // Three tall staggered towers: 24 + 18 + 12 + 3 = 57 tiles (4 layers)
    layout: [
      ...rect(0, 0, 2, 4, 0),
      ...rect(3, 0, 2, 4, 0),
      ...rect(6, 0, 2, 4, 0),
      ...rect(0, 0.5, 2, 3, 1),
      ...rect(3, 0.5, 2, 3, 1),
      ...rect(6, 0.5, 2, 3, 1),
      ...rect(0, 1, 2, 2, 2),
      ...rect(3, 1, 2, 2, 2),
      ...rect(6, 1, 2, 2, 2),
      ...pts(3, [
        [0.5, 1.5],
        [3.5, 1.5],
        [6.5, 1.5],
      ]),
    ],
  },
  {
    id: 13,
    name: 'Kristal Saray',
    difficulty: 'Zor',
    symbolCount: 10,
    parMoves: 60,
    // Grand stepped palace: 30 + 20 + 8 + 2 = 60 tiles (4 layers)
    layout: [
      ...rect(0, 0, 6, 5, 0),
      ...rect(0.5, 0.5, 5, 4, 1),
      ...rect(1, 1.5, 4, 2, 2),
      ...pts(3, [
        [2, 2],
        [3, 2],
      ]),
    ],
  },
  {
    id: 14,
    name: 'Zümrüt Taç',
    difficulty: 'Usta',
    symbolCount: 11,
    parMoves: 66,
    // Emerald Crown: 33 + 22 + 9 + 2 = 66 tiles (4 layers)
    layout: [
      ...exclude(rect(0, 0, 7, 5, 0), new Set(['1,0', '5,0'])),
      ...exclude(rect(0.5, 0.5, 6, 4, 1), new Set(['1.5,0.5', '4.5,0.5'])),
      ...rect(2, 1, 3, 3, 2),
      ...pts(3, [
        [2.5, 2],
        [3.5, 2],
      ]),
    ],
  },
  {
    id: 15,
    name: 'Kraliyet Tacı',
    difficulty: 'Usta',
    symbolCount: 12,
    parMoves: 72,
    // Grand Crown Finale (all 12 symbols): 35 + 24 + 10 + 3 = 72 tiles (4 layers)
    layout: [
      ...rect(0, 0, 7, 5, 0),
      ...rect(0.5, 0.5, 6, 4, 1),
      ...rect(1, 1.5, 5, 2, 2),
      ...pts(3, [
        [2, 2],
        [3, 2],
        [4, 2],
      ]),
    ],
  },
];

export function getLevelById(id) {
  const numId = Number(id);
  return LEVELS.find((lvl) => lvl.id === numId) || LEVELS[0];
}
