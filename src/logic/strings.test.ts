import { describe, expect, it } from "vitest";
import { leereDachflaeche } from "./dach";
import { STANDARD_ELEKTRIK, strangBelegung, strangGrenzen, strangLaengen, stringPlan } from "./strings";
import { materialBerechnung, uebernehmeMengen } from "./materialBerechnung";
import { STANDARD_MONTAGE_PROJEKT } from "./montage";
import type { Projekt } from "../model/types";

function dach(id: string, breite: number, hoehe: number) {
  return { ...leereDachflaeche(id, id), breite, hoehe };
}

describe("strangGrenzen", () => {
  it("rechnet Min/Max aus Temperatur und Wechselrichterdaten", () => {
    const g = strangGrenzen(STANDARD_ELEKTRIK);
    expect(g.vocKalt).toBeCloseTo(43.23, 2);
    expect(g.max).toBe(23);
    expect(g.min).toBe(6);
    expect(g.parallelJeMppt).toBe(1);
  });
});

describe("strangLaengen", () => {
  const g = strangGrenzen(STANDARD_ELEKTRIK);
  it("verteilt gleichmäßig auf möglichst wenige Stränge", () => {
    expect(strangLaengen(24, g)).toEqual([12, 12]);
    expect(strangLaengen(23, g)).toEqual([23]);
    expect(strangLaengen(25, g)).toEqual([13, 12]);
  });
});

describe("stringPlan", () => {
  it("weist jeder Dachfläche eigene Tracker zu", () => {
    const p = {
      dachflaechen: [dach("Süd", 10, 6), dach("Ost", 5, 6)],
      elektrik: STANDARD_ELEKTRIK,
    };
    const s = stringPlan(p);
    expect(s.daecher[0].straenge.map((x) => x.mppt)).toEqual(["MPPT A", "MPPT B"]);
    expect(s.daecher[1].module).toBe(9);
    expect(s.daecher[1].straenge[0].mppt).toBe("MPPT C");
    expect(s.mpptBenoetigt).toBe(3);
    expect(s.warnungen.join()).toContain("3 MPP-Tracker");
    expect(s.mc4Paare).toBe(6);
  });
  it("legt zwei gleiche Stränge auf einen Tracker, wenn der Strom reicht", () => {
    const p = {
      dachflaechen: [dach("Süd", 10, 6)],
      elektrik: { ...STANDARD_ELEKTRIK, wrMaxStrom: 32 },
    };
    const s = stringPlan(p);
    expect(s.daecher[0].straenge.map((x) => x.mppt)).toEqual(["MPPT A", "MPPT A"]);
  });
  it("belegt Module in Schlangenlinie je Strang", () => {
    const d = dach("Süd", 10, 6);
    const s = stringPlan({ dachflaechen: [d], elektrik: STANDARD_ELEKTRIK });
    const b = strangBelegung(d, s.daecher[0].straenge);
    expect(b.size).toBe(24);
    expect(b.get("s0")).toBe(1);
    // 2. Reihe läuft rechts → links: s15, s14, s13, s12 gehören noch zu Strang 1
    expect(b.get("s15")).toBe(1);
    expect(b.get("s12")).toBe(1);
    expect(b.get("s11")).toBe(2);
    expect(b.get("s8")).toBe(2);
  });
});

describe("Materialberechnung", () => {
  it("übernimmt Mengen in die Checkliste, ohne Haken zu verlieren", () => {
    const p = {
      dachflaechen: [dach("Süd", 10, 6)],
      elektrik: STANDARD_ELEKTRIK,
      montage: STANDARD_MONTAGE_PROJEKT,
    } as unknown as Projekt;
    const b = materialBerechnung(p);
    expect(b.find((x) => x.text === "Dachhaken")?.menge).toBe("72 Stk.");
    const alt = [
      { id: "1", text: "Dachhaken", menge: "", erledigt: true },
      { id: "2", text: "Gerüst", menge: "1", erledigt: false },
    ];
    let n = 0;
    const neu = uebernehmeMengen(alt, b, () => `n${n++}`);
    expect(neu[0]).toEqual({ id: "1", text: "Dachhaken", menge: "72 Stk.", erledigt: true });
    expect(neu[1].menge).toBe("1");
    expect(neu.some((x) => x.text === "Endkappen Schiene")).toBe(true);
  });
});
