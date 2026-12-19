export const pearlStatus = 'Жемчужина водоёма'

export const pearls: Record<string, { fish: string; g: number; chance: number; habitat: string }> = {
  loc_01: {
    fish: 'fish_010',
    g: 780,
    chance: 0.01,
    habitat: 'Карась держится в тихих заводях, где мягкое дно и растительность у берега.',
  },
  loc_02: {
    fish: 'fish_007',
    g: 1120,
    chance: 0.009,
    habitat: 'Краснопёрка любит прогретые участки среди кувшинок и камыша.',
  },
  loc_03: {
    fish: 'fish_016',
    g: 1720,
    chance: 0.008,
    habitat: 'Голавль встречается на течении, у перекатов и береговых укрытий.',
  },
  loc_04: {
    fish: 'fish_020',
    g: 2250,
    chance: 0.007,
    habitat: 'Налим держится у дна в прохладной воде. Активнее вечером и ночью.',
  },
  loc_05: {
    fish: 'fish_061',
    g: 185,
    chance: 0.008,
    habitat: 'Бычок-песочник держится у дна на песчаных участках реки.',
  },
}
