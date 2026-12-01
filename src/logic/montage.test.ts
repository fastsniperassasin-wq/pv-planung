import { describe, expect, it } from "vitest";
import { leereDachflaeche } from "./dach";
import { dachMontage, hakenFuerSchiene, projektMontage, sparrenLagen, STANDARD_MONTAGE_PROJEKT } from "./montage";

function dach(breite: number, hoehe: number) {
  return { ...leereDachflaeche("d1", "Test"), breite, hoehe };
}

describe("sparrenLagen", () => {
  it("legt Sparren ab dem ersten Achsmaß über die ganze Breite", () => {
    const s = sparrenLagen(dach(3, 5));
    expect(s).toEqual([0.4, 1.2, 2, 2.8]);
  });
});

describe("hakenFuerSchiene", () => {
  const sparren = [0.3, 0.9, 1.5, 2.1, 2.7, 3.3, 3.9];
  it("nimmt jeden zweiten Sparren, wenn der Abstand es erlaubt", () => {
    const { haken, zuWeit } = hakenFuerSchiene(0.2, 4.0, sparren, 1.2);
    expect(haken).toEqual([0.3, 1.5, 2.7, 3.9]);
    expect(zuWeit).toBe(false);
  });
  it("setzt am Ende einen Haken, wenn der Überstand zu groß wäre", () => {
    const { haken } = hakenFuerSchiene(0.2, 3.4, sparren, 1.2);
    expect(haken).toEqual([0.3, 1.5, 2.7, 3.3]);
  });
  it("meldet zu große Sparrenabstände", () => {
    const { haken, zuWeit } = hakenFuerSchiene(0, 3, [0.2, 1.7, 2.9], 1.2);
    expect(haken).toEqual([0.2, 1.7, 2.9]);
    expect(zuWeit).toBe(true);
  });
});

describe("dachMontage", () => {
  it("rechnet Schienen, Haken und Klemmen für ein 8×3-Feld", () => {
    const m = dachMontage(dach(10, 6), STANDARD_MONTAGE_PROJEKT);
    expect(m.module).toBe(24);
    expect(m.straenge).toHaveLength(3); // 3 Reihen, je ein Schienenpaar
    const s = m.straenge[0];
    expect(s.laenge).toBeCloseTo(9.312, 3);
    expect(s.stueckJeSchiene).toBe(3);
    expect(m.schienenStueck).toBe(3 * 2 * 3);
    expect(m.verbinder).toBe(2 * 2 * 3);
    // Sparren alle 0,80 m, max. 1,20 m → jeder Sparren in der Schiene
    expect(s.haken[0]).toHaveLength(12);
    expect(s.haken[1]).toHaveLength(12);
    expect(m.haken).toBe(12 * 2 * 3);
    expect(m.mittelklemmen).toBe(7 * 2 * 3);
    expect(m.endklemmen).toBe(4 * 3);
    expect(m.warnungen).toEqual([]);
  });
  it("teilt Reihen an Lücken in eigene Schienen", () => {
    const d = { ...dach(10, 6), deaktiviert: [3, 4] }; // obere Reihe Mitte frei
    const m = dachMontage(d, STANDARD_MONTAGE_PROJEKT);
    expect(m.straenge).toHaveLength(4);
    expect(m.straenge[0].module).toBe(3);
    expect(m.straenge[1].module).toBe(3);
    expect(m.endklemmen).toBe(4 * 4);
    expect(m.mittelklemmen).toBe((2 + 2) * 2 + 7 * 2 * 2);
  });
  it("nimmt bei engen Sparren nur jeden zweiten", () => {
    const d = { ...dach(10, 6), montage: { sparrenAbstand: 0.6, ersterSparren: 0.3, hakenMaxAbstand: 1.2 } };
    const m = dachMontage(d, STANDARD_MONTAGE_PROJEKT);
    const h0 = m.straenge[0].haken[0];
    const abst = h0.slice(1).map((x, i) => x - h0[i]);
    expect(Math.max(...abst)).toBeLessThanOrEqual(1.2 + 1e-9);
    expect(h0.length).toBeLessThan(10);
  });
  it("summiert über alle Dachflächen", () => {
    const p = {
      dachflaechen: [dach(10, 6), { ...dach(10, 6), id: "d2" }],
      montage: STANDARD_MONTAGE_PROJEKT,
    };
    const m = projektMontage(p);
    expect(m.module).toBe(48);
    expect(m.schrauben).toBe(m.haken * 2);
  });
});

describe("Montageregeln", () => {
  it("warnt bei Schienensträngen über 17,6 m", () => {
    const d = { ...leereDachflaeche("d", "lang"), breite: 20, hoehe: 4 };
    const m = dachMontage(d, STANDARD_MONTAGE_PROJEKT);
    expect(m.warnungen.join()).toContain("thermische Trennung");
  });
});
