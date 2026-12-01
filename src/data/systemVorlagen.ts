import type { Montagesystem } from "../model/types";
import { SKIZZE_CROSSHOOK_3S } from "./hakenSkizzen";

/**
 * K2 Systems – Werte aus Herstellerunterlagen.
 *
 * Dachhaken SingleHook 3S (früher CrossHook 3S): ETA-16/0709 vom 2025-04-09,
 * Tabelle B.1, charakteristische Tragfähigkeit F_Rk in kN (Sparren C24).
 * Bemessungswerte nach Abschnitt 3.4 der ETA:
 *   Druck, Schub (Aluminium, EN 1999-1-1): F_Rd = F_Rk / γM1, γM1 = 1,1
 *   Zug/Sog (Schraubenauszug, EN 1995-1-1): F_Rd = kmod · F_Rk / γM, kmod = 0,9 (Wind), γM = 1,3
 *   Werte auf 0,01 kN abgerundet.
 *
 * Schienen (Aluminium EN AW-6063 T66, f0 = 200 N/mm², γM1 = 1,1, elastisch):
 *   SingleRail 50: Wy = 3,98 cm³ (K2-Datenblatt 2002459) → M_Rd = 0,72 kNm
 *   SingleRail 36: W = 2,14 cm³ (Händlerangabe, K2-Datenblatt nur mit Login) → M_Rd = 0,38 kNm
 *   Lieferlänge 4,80 m (K2-Online-Katalog).
 */

export interface K2HakenVariante {
  key: string;
  text: string; // für Name und Auswahl
  frk: { druck: number; schub: number; zug: number }; // ETA Tab. B.1
  schrauben: number;
  schraubeText: string;
}

export const K2_HAKEN_VARIANTEN: K2HakenVariante[] = [
  { key: "m-6x80", text: "mittig, 2 Schrauben 6×80", frk: { druck: 1.65, schub: 1.2, zug: 1.5 }, schrauben: 2, schraubeText: "Holzschraube 6×80 (oder länger)" },
  { key: "m-6x60", text: "mittig, 2 Schrauben 6×60", frk: { druck: 1.65, schub: 1.09, zug: 1.36 }, schrauben: 2, schraubeText: "Holzschraube 6×60 (oder länger)" },
  { key: "m-8x80", text: "mittig, 2 Schrauben 8×80", frk: { druck: 1.65, schub: 1.09, zug: 1.36 }, schrauben: 2, schraubeText: "Holzschraube 8×80 (oder länger)" },
  { key: "a-4-6x80", text: "außermittig, 4 Schrauben 6×80", frk: { druck: 1.56, schub: 1.18, zug: 1.67 }, schrauben: 4, schraubeText: "Holzschraube 6×80 (oder länger)" },
  { key: "a-4-6x60", text: "außermittig, 4 Schrauben 6×60", frk: { druck: 1.56, schub: 0.85, zug: 1.2 }, schrauben: 4, schraubeText: "Holzschraube 6×60 (oder länger)" },
  { key: "a-4-8x80", text: "außermittig, 4 Schrauben 8×80", frk: { druck: 1.56, schub: 0.95, zug: 1.34 }, schrauben: 4, schraubeText: "Holzschraube 8×80 (oder länger)" },
  { key: "a-2-8x80", text: "außermittig, 2 Schrauben 8×80", frk: { druck: 1.56, schub: 0.68, zug: 0.96 }, schrauben: 2, schraubeText: "Holzschraube 8×80 (oder länger)" },
];

export interface K2Schiene {
  key: string;
  name: string;
  moment: number; // kNm M_Rd
  quelle: string;
}

export const K2_SCHIENEN: K2Schiene[] = [
  { key: "sr50", name: "SingleRail 50", moment: 0.72, quelle: "K2-Datenblatt SingleRail 50 (Wy 3,98 cm³)" },
  { key: "sr36", name: "SingleRail 36", moment: 0.38, quelle: "Widerstandsmoment 2,14 cm³ laut Händlerangabe – K2-Datenblatt prüfen" },
];

const ab = (n: number) => Math.floor(n * 100 + 1e-9) / 100;

/** Bemessungswerte aus den charakteristischen ETA-Werten. */
export function k2Bemessung(frk: K2HakenVariante["frk"]): { druck: number; schub: number; sog: number } {
  return { druck: ab(frk.druck / 1.1), schub: ab(frk.schub / 1.1), sog: ab((0.9 * frk.zug) / 1.3) };
}

export function k2System(schieneKey: string, hakenKey: string): Omit<Montagesystem, "id"> {
  const sch = K2_SCHIENEN.find((x) => x.key === schieneKey) ?? K2_SCHIENEN[0];
  const v = K2_HAKEN_VARIANTEN.find((x) => x.key === hakenKey) ?? K2_HAKEN_VARIANTEN[0];
  const rd = k2Bemessung(v.frk);
  return {
    hersteller: "K2 Systems",
    name: `${sch.name} + SingleHook 3S (${v.text})`,
    hakenName: "SingleHook 3S (ehem. CrossHook 3S)",
    hakenDruck: rd.druck,
    hakenSog: rd.sog,
    hakenSchub: rd.schub,
    schieneName: sch.name,
    schieneMoment: sch.moment,
    schienenLaenge: 4.8,
    maxHakenabstand: 2.0,
    maxKragarm: 0.5,
    schraubenJeHaken: v.schrauben,
    bild: SKIZZE_CROSSHOOK_3S,
    notiz:
      `Haken: ETA-16/0709 (09.04.2025) Tab. B.1, ${v.text}: F_Rk Druck ${v.frk.druck} / Schub ${v.frk.schub} / Zug ${v.frk.zug} kN → ` +
      `Bemessung Druck/Schub ÷ 1,1, Zug × 0,9 ÷ 1,3. Sparren mind. C24, ${v.schraubeText}, Edelstahl nach ETA. ` +
      `Schiene: ${sch.quelle}. ` +
      `K2-Montageregeln: Schienenverbinder immer zwischen zwei Haken (kein Kragarm hinter dem letzten Haken), ` +
      `mind. 50 mm Schienenende bis Modulrahmen, Schienenzuschnitt ≥ 700 mm, thermische Trennung spätestens nach 17,6 m, ` +
      `unter dem Hakenausleger Metalldachplatte/Blechersatzziegel. Max. Hakenabstand 2,0 m und Überstand 0,5 m sind App-Annahmen – mit K2 Base gegenprüfen.`,
  };
}
