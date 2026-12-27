// Spieldaten: Figuren, Waffen, Räume und Brett-Layout

export const SUSPECTS = [
  'Oberst von Gatow',
  'Fräulein Gloria',
  'Reverend Grün',
  'Baronin von Porz',
  'Professor Bloom',
  'Frau Weiß',
] as const;

export const WEAPONS = [
  'Leuchter',
  'Dolch',
  'Heizungsrohr',
  'Pistole',
  'Seil',
  'Rohrzange',
] as const;

export const ROOMS = [
  'Küche',
  'Ballsaal',
  'Wintergarten',
  'Speisezimmer',
  'Billardzimmer',
  'Bibliothek',
  'Salon',
  'Halle',
  'Arbeitszimmer',
] as const;

export type Suspect = (typeof SUSPECTS)[number];
export type Weapon = (typeof WEAPONS)[number];
export type Room = (typeof ROOMS)[number];
export type CardName = Suspect | Weapon | Room;
export type CardKind = 'suspect' | 'weapon' | 'room';

export const ALL_CARDS: CardName[] = [...SUSPECTS, ...WEAPONS, ...ROOMS];

export function cardKind(card: CardName): CardKind {
  if ((SUSPECTS as readonly string[]).includes(card)) return 'suspect';
  if ((WEAPONS as readonly string[]).includes(card)) return 'weapon';
  return 'room';
}

/** Farbe der Spielfigur */
export const SUSPECT_COLORS: Record<Suspect, string> = {
  'Oberst von Gatow': '#e1b12c',
  'Fräulein Gloria': '#e84118',
  'Reverend Grün': '#44bd32',
  'Baronin von Porz': '#0097e6',
  'Professor Bloom': '#8c7ae6',
  'Frau Weiß': '#f5f6fa',
};

/** Position der Räume auf dem Brett (Spalte, Zeile) im 3x3-Raster, Mitte = Treppenhaus */
export const ROOM_POS: Record<Room, [number, number]> = {
  Küche: [0, 0],
  Ballsaal: [1, 0],
  Wintergarten: [2, 0],
  Speisezimmer: [0, 1],
  Billardzimmer: [2, 1],
  Bibliothek: [2, 2],
  Salon: [0, 3],
  Halle: [1, 3],
  Arbeitszimmer: [2, 3],
};

/** Startfeld aller Figuren: Treppenhaus in der Mitte */
export const START_POS: [number, number] = [1, 1];

/** Geheimgänge (beidseitig) */
export const SECRET_PASSAGES: Partial<Record<Room, Room>> = {
  Küche: 'Arbeitszimmer',
  Arbeitszimmer: 'Küche',
  Wintergarten: 'Salon',
  Salon: 'Wintergarten',
};

/** Schritte zwischen zwei Positionen (4 Felder pro Rasterschritt, mind. 3) */
export function stepsBetween(a: [number, number], b: [number, number]): number {
  const d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  return Math.max(3, d * 4);
}
