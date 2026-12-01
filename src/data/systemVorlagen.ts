import type { Montagesystem } from "../model/types";
import { SKIZZE_CROSSHOOK_3S } from "./hakenSkizzen";

/**
 * Fertige Montagesysteme aus Herstellerunterlagen.
 *
 * K2 CrossHook 3S – ETA-16/0709 (2016-10-14), Tabelle B.1, charakteristische
 * Tragfähigkeit F_Rk je Haken mit Holzschrauben 6,0 × 80 mm, Sparren C24:
 *   mittig, 2 Schrauben:      Druck 1,65 · Schub 1,20 · Zug 1,50 kN
 *   außermittig, 4 Schrauben: Druck 1,56 · Schub 1,18 · Zug 1,67 kN
 * Bemessungswerte nach Abschnitt 3.9 der ETA:
 *   Druck/Schub (Aluminium, EN 1999-1-1): F_Rd = F_Rk / γM1, γM1 = 1,1
 *   Zug (Schraubenauszug, EN 1995-1-1):   F_Rd = kmod · F_Rk / γM, kmod = 0,9 (Wind), γM = 1,3
 *
 * Schienen (Aluminium EN AW-6063 T66, f0 = 200 N/mm², γM1 = 1,1):
 *   SingleRail 50: Wy = 3,98 cm³ (K2-Datenblatt 2002459) → M_Rd = 0,72 kNm
 *   SingleRail 36: W = 2,14 cm³ (kleinerer Händlerwert, K2-Datenblatt fehlt) → M_Rd = 0,38 kNm
 *   Lieferlängen laut K2-Online-Katalog (SingleRail 36: 2,40/3,65/4,80/5,95 m; Standard 4,80 m).
 */
const QUELLE =
  "Haken: ETA-16/0709 Tab. B.1 (F_Rk), umgerechnet auf Bemessungswerte (Druck/Schub ÷ 1,1; Zug × 0,9 ÷ 1,3), Sparren C24, Schrauben 6×80. " +
  "Max. Hakenabstand 2,0 m und Überstand 0,5 m sind App-Annahmen (keine K2-Angabe) – mit K2 Base gegenprüfen.";

export const SYSTEM_VORLAGEN: Omit<Montagesystem, "id">[] = [
  {
    hersteller: "K2 Systems",
    name: "SingleRail 50 + CrossHook 3S (mittig, 2 Schrauben)",
    hakenName: "CrossHook 3S",
    bild: SKIZZE_CROSSHOOK_3S,
    hakenDruck: 1.5,
    hakenSog: 1.03,
    hakenSchub: 1.09,
    schieneName: "SingleRail 50",
    schieneMoment: 0.72,
    schienenLaenge: 4.8,
    maxHakenabstand: 2.0,
    maxKragarm: 0.5,
    schraubenJeHaken: 2,
    notiz: QUELLE + " Schiene: K2-Datenblatt SingleRail 50 (Wy 3,98 cm³).",
  },
  {
    hersteller: "K2 Systems",
    name: "SingleRail 50 + CrossHook 3S (außermittig, 4 Schrauben)",
    hakenName: "CrossHook 3S",
    bild: SKIZZE_CROSSHOOK_3S,
    hakenDruck: 1.41,
    hakenSog: 1.15,
    hakenSchub: 1.07,
    schieneName: "SingleRail 50",
    schieneMoment: 0.72,
    schienenLaenge: 4.8,
    maxHakenabstand: 2.0,
    maxKragarm: 0.5,
    schraubenJeHaken: 4,
    notiz: QUELLE + " Außermittige Lage der Haken immer mit 4 Schrauben (ETA). Schiene: K2-Datenblatt SingleRail 50.",
  },
  {
    hersteller: "K2 Systems",
    name: "SingleRail 36 + CrossHook 3S (mittig, 2 Schrauben)",
    hakenName: "CrossHook 3S",
    bild: SKIZZE_CROSSHOOK_3S,
    hakenDruck: 1.5,
    hakenSog: 1.03,
    hakenSchub: 1.09,
    schieneName: "SingleRail 36",
    schieneMoment: 0.38,
    schienenLaenge: 4.8,
    maxHakenabstand: 2.0,
    maxKragarm: 0.5,
    schraubenJeHaken: 2,
    notiz:
      QUELLE +
      " Schiene: Widerstandsmoment 2,14 cm³ aus Händlerangabe – K2-Datenblatt SingleRail 36 fehlt noch.",
  },
];
