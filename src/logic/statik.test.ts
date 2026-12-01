import { describe, expect, it } from "vitest";
import { leereDachflaeche } from "./dach";
import { dachMontage, STANDARD_MONTAGE_PROJEKT } from "./montage";
import {
  beispielSystem,
  bereichAn,
  boeengeschwindigkeitsdruck,
  dachStatik,
  formbeiwert,
  schneelastBoden,
  STANDARD_STATIK,
} from "./statik";

function dach(neigung = 35) {
  return { ...leereDachflaeche("d1", "Süd"), breite: 10, hoehe: 6, neigung };
}
const statik = { ...STANDARD_STATIK, system: beispielSystem("s1") };

describe("Schnee", () => {
  it("nimmt die Mindestwerte im Flachland", () => {
    expect(schneelastBoden("1", 50)).toBeCloseTo(0.65);
    expect(schneelastBoden("2", 50)).toBeCloseTo(0.85);
    expect(schneelastBoden("2a", 50)).toBeCloseTo(1.0625);
    expect(schneelastBoden("3", 50)).toBeCloseTo(1.1);
  });
  it("steigt mit der Höhe", () => {
    // Zone 2, 600 m: 0,25 + 1,91·((740)/760)² ≈ 2,06
    expect(schneelastBoden("2", 600)).toBeCloseTo(2.06, 2);
  });
  it("Formbeiwert nach Neigung", () => {
    expect(formbeiwert(20)).toBe(0.8);
    expect(formbeiwert(45)).toBeCloseTo(0.4);
    expect(formbeiwert(65)).toBe(0);
  });
});

describe("Wind", () => {
  it("Böengeschwindigkeitsdruck nach Zone und Höhe", () => {
    expect(boeengeschwindigkeitsdruck(2, false, 8)).toBe(0.65);
    expect(boeengeschwindigkeitsdruck(2, false, 15)).toBe(0.8);
    expect(boeengeschwindigkeitsdruck(4, true, 20)).toBe(1.55);
  });
  it("teilt die Fläche in Rand-, Eck- und Innenbereich (e = 2h = 20 → min(b=10))", () => {
    // e = 10 → Rand 1,0 m, Eck 2,5 m lang
    const d = dach();
    expect(bereichAn(d, statik, 0.5, 0.5)).toBe("eck");
    expect(bereichAn(d, statik, 4, 0.5)).toBe("rand");
    expect(bereichAn(d, statik, 0.5, 3)).toBe("rand");
    expect(bereichAn(d, statik, 5, 3)).toBe("innen");
  });
});

describe("Hakenabstand aus Statik", () => {
  it("rechnet Lasten und Abstände je Bereich", () => {
    const s = dachStatik(dach(), statik, statik.system);
    // Zone 2 / 50 m / 35°: s = 0,667·0,85 ≈ 0,567
    expect(s.s).toBeCloseTo(0.567, 3);
    expect(s.bereiche.innen.druck).toBeCloseTo(1.146, 2);
    // Druck je Haken begrenzt: 1,8 kN / (1,146 · 0,861 m) ≈ 1,82 m
    expect(s.bereiche.innen.maxAbstand).toBeCloseTo(1.82, 2);
    expect(s.bereiche.innen.massgebend).toBe("Haken Druck (Schnee)");
    expect(s.bereiche.eck.sog).toBeGreaterThan(s.bereiche.innen.sog);
    expect(s.warnungen).toEqual([]);
  });
  it("viel Schnee → engere Haken, ggf. Warnung", () => {
    const s = dachStatik(dach(25), { ...statik, schneelastzone: "3", hoeheNN: 700 }, statik.system);
    expect(s.bereiche.innen.maxAbstand).toBeLessThan(0.8);
    expect(s.warnungen.join()).toContain("überlastet");
  });
  it("mit System: jeder zweite Sparren statt jeder", () => {
    const ohne = dachMontage(dach(), STANDARD_MONTAGE_PROJEKT, null);
    const mit = dachMontage(dach(), STANDARD_MONTAGE_PROJEKT, statik);
    expect(ohne.haken).toBe(72);
    expect(mit.haken).toBeLessThan(ohne.haken);
    expect(mit.zonen).not.toBeNull();
    for (const st of mit.straenge) {
      for (const h of st.haken) {
        for (let i = 1; i < h.length; i++) expect(h[i] - h[i - 1]).toBeLessThanOrEqual(1.82 + 1e-9);
      }
    }
  });
});

describe("K2-Vorlagen", () => {
  it("rechnet mit ETA-Werten und Schub-Nachweis", async () => {
    const { k2System, k2Bemessung } = await import("../data/systemVorlagen");
    const k2 = { ...k2System("sr50", "m-6x80"), id: "k2" };
    // ETA-16/0709 (2025): F_Rk Druck 1,65 → 1,50; Schub 1,20 → 1,09; Zug 1,50·0,9/1,3 → 1,03
    expect(k2.hakenDruck).toBe(1.5);
    expect(k2.hakenSchub).toBe(1.09);
    expect(k2.hakenSog).toBe(1.03);
    expect(k2Bemessung({ druck: 1.56, schub: 0.68, zug: 0.96 })).toEqual({ druck: 1.41, schub: 0.61, sog: 0.66 });
    const st = { ...STANDARD_STATIK, system: k2 };
    const s = dachStatik(dach(), st, k2);
    // Schub hangabwärts bei 35° > 0, Druck + Schub begrenzt den Abstand
    expect(s.bereiche.innen.schub).toBeGreaterThan(0.3);
    expect(s.bereiche.innen.massgebend).toBe("Haken Druck + Schub (Schnee)");
    const ohneSchub = dachStatik(dach(), st, { ...k2, hakenSchub: 0 });
    expect(s.bereiche.innen.maxAbstand).toBeLessThan(ohneSchub.bereiche.innen.maxAbstand);
    console.log("K2 SR50+3S Zone2/W2/35°:", s.bereiche.innen.maxAbstand, s.bereiche.rand.maxAbstand, s.bereiche.eck.maxAbstand,
      "Haken:", dachMontage(dach(), STANDARD_MONTAGE_PROJEKT, st).haken);
  });
});
