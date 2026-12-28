// Roket Atölyesi — Parça Kataloğu, Ekonomi ve Kayıt Sistemi
// Koordinat sistemi: yerel roket koordinatları santimetre (cm) cinsindendir.
// x = 0 merkez eksen, +y yukarı (burun yönü), -y aşağı (kuyruk yönü).

export const STORAGE_KEY = 'roket_atolyesi_v1';

export const CATEGORIES = [
  { id: 'body', label: 'Gövde' },
  { id: 'motor', label: 'Motor' },
  { id: 'nose', label: 'Burun' },
  { id: 'fin', label: 'Fin' },
  { id: 'parachute', label: 'Paraşüt' },
  { id: 'servo', label: 'Servo' },
];

export const PARTS = [
  // ===================== GÖVDELER (BODY) =====================
  {
    id: 'body_pet',
    category: 'body',
    name: 'PET Şişe Gövde',
    desc: 'Hafif başlangıç PET şişe gövdesi.',
    cost: 0,
    starter: true,
    mass: 0.09,
    width: 10,
    height: 44,
    color: '#7DD3FC',
    accent: '#0284C7',
    dragCd: 0.28,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'body_pet',
  },
  {
    id: 'body_cardboard',
    category: 'body',
    name: 'Sert Karton Tüp',
    desc: 'İnce sarmal kraft model tüpü.',
    cost: 65,
    starter: false,
    mass: 0.11,
    width: 8.5,
    height: 50,
    color: '#D6A874',
    accent: '#9A6B3A',
    dragCd: 0.18,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'body_cardboard',
  },
  {
    id: 'body_fiberglass',
    category: 'body',
    name: 'Fiberglas Gövde',
    desc: 'Pürüzsüz düşük dirençli kompozit gövde.',
    cost: 190,
    starter: false,
    mass: 0.14,
    width: 8,
    height: 56,
    color: '#F1F5F9',
    accent: '#EF4444',
    dragCd: 0.12,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'body_fiberglass',
  },
  {
    id: 'body_carbon',
    category: 'body',
    name: 'Karbon Fiber Gövde',
    desc: 'Ultra hafif stratosfer karbon gövde.',
    cost: 420,
    starter: false,
    mass: 0.12,
    width: 7.2,
    height: 62,
    color: '#1E293B',
    accent: '#F59E0B',
    dragCd: 0.08,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'body_carbon',
  },

  // ===================== MOTORLAR (MOTOR) =====================
  {
    id: 'motor_water',
    category: 'motor',
    name: 'Su Roketi Motoru',
    desc: 'Basınçlı su püskürtmeli başlangıç motoru.',
    cost: 0,
    starter: true,
    mass: 0.04,
    width: 7,
    height: 8,
    color: '#38BDF8',
    accent: '#0369A1',
    dragCd: 0.06,
    thrust: 24,
    burnTime: 0.72,
    fuelMass: 0.07,
    fuelType: 'water',
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'motor_water',
  },
  {
    id: 'motor_water_hp',
    category: 'motor',
    name: 'Yüksek Basınçlı Su Motoru',
    desc: '8 bar güçlendirilmiş su roketi motoru.',
    cost: 60,
    starter: false,
    mass: 0.05,
    width: 7.5,
    height: 9,
    color: '#0EA5E9',
    accent: '#FACC15',
    dragCd: 0.05,
    thrust: 42,
    burnTime: 0.96,
    fuelMass: 0.10,
    fuelType: 'water',
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'motor_water_hp',
  },
  {
    id: 'motor_solid_a',
    category: 'motor',
    name: 'A-Sınıfı Katı Motor',
    desc: 'Giriş seviyesi katı yakıtlı motor.',
    cost: 120,
    starter: false,
    mass: 0.065,
    width: 6.8,
    height: 10,
    color: '#94A3B8',
    accent: '#F97316',
    dragCd: 0.04,
    thrust: 42,
    burnTime: 1.65,
    fuelMass: 0.095,
    fuelType: 'solid',
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'motor_solid_a',
  },
  {
    id: 'motor_solid_b',
    category: 'motor',
    name: 'B-Sınıfı Katı Motor',
    desc: 'Orta irtifa güçlü katı motor.',
    cost: 240,
    starter: false,
    mass: 0.085,
    width: 7.2,
    height: 11,
    color: '#64748B',
    accent: '#EF4444',
    dragCd: 0.04,
    thrust: 70,
    burnTime: 2.18,
    fuelMass: 0.135,
    fuelType: 'solid',
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'motor_solid_b',
  },
  {
    id: 'motor_solid_c',
    category: 'motor',
    name: 'C-Sınıfı Yüksek İtki',
    desc: 'Stratosfer kapısına çıkan yüksek itki.',
    cost: 460,
    starter: false,
    mass: 0.11,
    width: 7.6,
    height: 12,
    color: '#475569',
    accent: '#EAB308',
    dragCd: 0.035,
    thrust: 132,
    burnTime: 2.8,
    fuelMass: 0.20,
    fuelType: 'solid',
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'motor_solid_c',
  },
  {
    id: 'motor_hybrid',
    category: 'motor',
    name: 'Hibrit Uzay Motoru',
    desc: 'Titanyum nozullu uzay sınıfı hibrit motor.',
    cost: 820,
    starter: false,
    mass: 0.13,
    width: 7.8,
    height: 13,
    color: '#334155',
    accent: '#22D3EE',
    dragCd: 0.03,
    thrust: 198,
    burnTime: 3.65,
    fuelMass: 0.28,
    fuelType: 'hybrid',
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'motor_hybrid',
  },

  // ===================== BURUN KONİLERİ (NOSE) =====================
  {
    id: 'nose_flat',
    category: 'nose',
    name: 'Düz Şişe Kapağı',
    desc: 'Basit ağırlıklı kapak (yüksek direnç).',
    cost: 0,
    starter: true,
    mass: 0.12,
    width: 10,
    height: 8,
    color: '#38BDF8',
    accent: '#E0F2FE',
    dragCd: 0.62,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'nose_flat',
  },
  {
    id: 'nose_round',
    category: 'nose',
    name: 'Parabolik Burun',
    desc: 'Yuvarlatılmış düşük dirençli kubbe.',
    cost: 45,
    starter: false,
    mass: 0.13,
    width: 9,
    height: 13,
    color: '#F87171',
    accent: '#FEE2E2',
    dragCd: 0.36,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'nose_round',
  },
  {
    id: 'nose_conical',
    category: 'nose',
    name: 'Sivri Konik Burun',
    desc: 'Yüksek hız için sivri burun konisi.',
    cost: 135,
    starter: false,
    mass: 0.15,
    width: 8.2,
    height: 17,
    color: '#F97316',
    accent: '#FFEDD5',
    dragCd: 0.22,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'nose_conical',
  },
  {
    id: 'nose_ogive',
    category: 'nose',
    name: 'Karbon Ogive Burun',
    desc: 'Süpersonik kavisli karbon burun.',
    cost: 310,
    starter: false,
    mass: 0.17,
    width: 7.4,
    height: 20,
    color: '#0F172A',
    accent: '#38BDF8',
    dragCd: 0.13,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'nose_ogive',
  },

  // ===================== FİNLER (FIN) =====================
  {
    id: 'fin_cardboard',
    category: 'fin',
    name: 'Karton Fin',
    desc: 'Başlangıç karton kuyruk kanatçığı.',
    cost: 0,
    starter: true,
    mass: 0.015,
    width: 9,
    height: 14,
    color: '#D9A773',
    accent: '#926033',
    dragCd: 0.045,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 85,
    liftSlope: 1.05,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'fin_cardboard',
  },
  {
    id: 'fin_plastic',
    category: 'fin',
    name: 'ABS Plastik Fin',
    desc: 'İnce kesitli dayanıklı plastik fin.',
    cost: 40,
    starter: false,
    mass: 0.016,
    width: 9.5,
    height: 15,
    color: '#38BDF8',
    accent: '#0284C7',
    dragCd: 0.032,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 102,
    liftSlope: 1.2,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'fin_plastic',
  },
  {
    id: 'fin_swept',
    category: 'fin',
    name: 'Ok Kanat Fin',
    desc: 'Geriye eğimli yüksek denge fini.',
    cost: 115,
    starter: false,
    mass: 0.018,
    width: 10.5,
    height: 16,
    color: '#F43F5E',
    accent: '#BE123C',
    dragCd: 0.024,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 120,
    liftSlope: 1.35,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'fin_swept',
  },
  {
    id: 'fin_delta',
    category: 'fin',
    name: 'Karbon Delta Fin',
    desc: 'Maksimum verimli karbon delta fin.',
    cost: 230,
    starter: false,
    mass: 0.016,
    width: 11,
    height: 18,
    color: '#1E293B',
    accent: '#22D3EE',
    dragCd: 0.018,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 138,
    liftSlope: 1.5,
    chuteArea: 0,
    servoGain: 0,
    visualType: 'fin_delta',
  },

  // ===================== PARAŞÜTLER (PARACHUTE) =====================
  {
    id: 'chute_bag',
    category: 'parachute',
    name: 'Poşet Paraşüt',
    desc: 'Zirvede açılır, +%40 iniş bonusu verir.',
    cost: 25,
    starter: false,
    mass: 0.025,
    width: 7,
    height: 7,
    color: '#F97316',
    accent: '#FFF7ED',
    dragCd: 0.01,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0.16,
    servoGain: 0,
    visualType: 'chute_bag',
  },
  {
    id: 'chute_ripstop',
    category: 'parachute',
    name: 'Ripstop Pro Paraşüt',
    desc: 'Ağır roketler için geniş naylon kubbe.',
    cost: 150,
    starter: false,
    mass: 0.04,
    width: 7.5,
    height: 8,
    color: '#EF4444',
    accent: '#F8FAFC',
    dragCd: 0.008,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0.44,
    servoGain: 0,
    visualType: 'chute_ripstop',
  },

  // ===================== SERVOLAR (SERVO) =====================
  {
    id: 'servo_micro',
    category: 'servo',
    name: 'Mikro Fin Servosu',
    desc: 'Finleri saptırarak rüzgârı dengeler.',
    cost: 260,
    starter: false,
    mass: 0.032,
    width: 6.5,
    height: 6.5,
    color: '#14B8A6',
    accent: '#FDE047',
    dragCd: 0.01,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 0.95,
    visualType: 'servo_micro',
  },
  {
    id: 'servo_pid',
    category: 'servo',
    name: 'PID Akıllı Uçuş Servosu',
    desc: 'Jiroskoplu aktif PID uçuş sabitleyici.',
    cost: 520,
    starter: false,
    mass: 0.042,
    width: 7,
    height: 7.5,
    color: '#06B6D4',
    accent: '#F59E0B',
    dragCd: 0.008,
    thrust: 0,
    burnTime: 0,
    fuelMass: 0,
    fuelType: null,
    finArea: 0,
    liftSlope: 0,
    chuteArea: 0,
    servoGain: 1.85,
    visualType: 'servo_pid',
  },
];

export const PARTS_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

const STARTER_IDS = PARTS.filter((p) => p.starter).map((p) => p.id);

export function createStarterRocket() {
  return [
    { uid: 'starter_body', partId: 'body_pet', x: 0, y: 0, side: 'center' },
    { uid: 'starter_nose', partId: 'nose_flat', x: 0, y: 26, side: 'center' },
    { uid: 'starter_motor', partId: 'motor_water', x: 0, y: -25, side: 'center' },
    { uid: 'starter_fin_l', partId: 'fin_cardboard', x: -9.5, y: -18, side: 'left' },
    { uid: 'starter_fin_r', partId: 'fin_cardboard', x: 9.5, y: -18, side: 'right' },
  ];
}

export function createUnstableDemoRocket() {
  return [
    { uid: 'demo_body', partId: 'body_pet', x: 0, y: 0, side: 'center' },
    { uid: 'demo_nose', partId: 'nose_flat', x: 0, y: 26, side: 'center' },
    { uid: 'demo_motor', partId: 'motor_water', x: 0, y: -25, side: 'center' },
    { uid: 'demo_fin_l', partId: 'fin_cardboard', x: -9.5, y: 15, side: 'left' },
    { uid: 'demo_fin_r', partId: 'fin_cardboard', x: 9.5, y: 15, side: 'right' },
  ];
}

function defaultSave() {
  return {
    points: 80,
    highScore: 0,
    ownedIds: [...STARTER_IDS],
    savedParts: null,
    flightsCount: 0,
  };
}

export function loadSave() {
  const base = defaultSave();
  if (typeof localStorage === 'undefined') {
    return base;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;

    const ownedSet = new Set(STARTER_IDS);
    if (Array.isArray(parsed.ownedIds)) {
      for (const id of parsed.ownedIds) {
        if (typeof id === 'string' && PARTS_BY_ID[id]) {
          ownedSet.add(id);
        }
      }
    }

    const savedParts = Array.isArray(parsed.savedParts)
      ? parsed.savedParts.filter(
          (item) =>
            item &&
            typeof item === 'object' &&
            typeof item.partId === 'string' &&
            Boolean(PARTS_BY_ID[item.partId]) &&
            Number.isFinite(item.x) &&
            Number.isFinite(item.y)
        )
      : null;

    return {
      points:
        Number.isFinite(parsed.points) && parsed.points >= 0
          ? Math.round(parsed.points)
          : base.points,
      highScore:
        Number.isFinite(parsed.highScore) && parsed.highScore >= 0
          ? Math.round(parsed.highScore * 10) / 10
          : 0,
      ownedIds: Array.from(ownedSet),
      savedParts: savedParts && savedParts.length > 0 ? savedParts : null,
      flightsCount:
        Number.isFinite(parsed.flightsCount) && parsed.flightsCount >= 0
          ? Math.floor(parsed.flightsCount)
          : 0,
    };
  } catch {
    return base;
  }
}

export function saveProgress(data) {
  if (typeof localStorage === 'undefined' || !data || typeof data !== 'object') {
    return false;
  }
  try {
    const ownedSet = new Set(STARTER_IDS);
    if (Array.isArray(data.ownedIds)) {
      for (const id of data.ownedIds) {
        if (typeof id === 'string' && PARTS_BY_ID[id]) {
          ownedSet.add(id);
        }
      }
    }
    const payload = {
      points: Number.isFinite(data.points) ? Math.max(0, Math.round(data.points)) : 80,
      highScore: Number.isFinite(data.highScore)
        ? Math.max(0, Math.round(data.highScore * 10) / 10)
        : 0,
      ownedIds: Array.from(ownedSet),
      savedParts: Array.isArray(data.savedParts) ? data.savedParts : null,
      flightsCount: Number.isFinite(data.flightsCount)
        ? Math.max(0, Math.floor(data.flightsCount))
        : 0,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
