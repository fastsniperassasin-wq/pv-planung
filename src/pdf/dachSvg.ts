import type { Dachflaeche } from "../model/types";
import { slotInfos } from "../logic/dach";
import { zonenRechtecke, type DachMontage } from "../logic/montage";
import { STRANG_FARBEN } from "../logic/strings";

const z = (n: number) => Math.round(n * 1000) / 1000;

function esc(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Dachfläche als SVG-Text für das PDF (Koordinaten in m).
 * modus „montage“: Sparren, Schienen, Haken; „strings“: Module nach Strang.
 */
export function dachSvg(
  d: Dachflaeche,
  montage: DachMontage,
  strangVon: Map<string, number>,
  modus: "montage" | "strings",
): string | null {
  if (!d.breite || !d.hoehe) return null;
  const B = d.breite;
  const H = d.hoehe;
  const info = slotInfos(d);
  const r = info.raster;
  const teile: string[] = [];

  teile.push(
    `<rect x="0" y="0" width="${z(B)}" height="${z(H)}" fill="#f3d9cc" stroke="#8a3b22" stroke-width="0.04"/>`,
  );

  const modul = (key: string, x: number, y: number) => {
    let fill = "#c9d3e0";
    if (modus === "strings") {
      const nr = strangVon.get(key);
      fill = nr ? STRANG_FARBEN[(nr - 1) % STRANG_FARBEN.length] : "#16365c";
    }
    teile.push(
      `<rect x="${z(x)}" y="${z(y)}" width="${z(r.modulB)}" height="${z(r.modulH)}" fill="${fill}" stroke="#ffffff" stroke-width="0.02"/>`,
    );
    if (modus === "strings") {
      const nr = strangVon.get(key);
      if (nr) {
        teile.push(
          `<text x="${z(x + r.modulB / 2)}" y="${z(y + r.modulH / 2 + 0.1)}" text-anchor="middle" font-size="0.3" fill="#ffffff">S${nr}</text>`,
        );
      }
    }
  };
  for (const s of info.slots) if (s.zustand === "aktiv") modul(`s${s.index}`, s.x, s.y);
  for (const f of d.freieModule) modul(`f${f.id}`, f.x, f.y);

  for (const h of d.hindernisse) {
    teile.push(
      `<rect x="${z(h.x)}" y="${z(h.y)}" width="${z(h.breite)}" height="${z(h.hoehe)}" fill="#ffffff" stroke="#1c2433" stroke-width="0.03"/>`,
    );
    if (h.breite >= 0.5 && h.hoehe >= 0.35) {
      teile.push(
        `<text x="${z(h.x + h.breite / 2)}" y="${z(h.y + h.hoehe / 2 + 0.06)}" text-anchor="middle" font-size="0.16" fill="#1c2433">${esc(h.name)}</text>`,
      );
    }
  }

  if (modus === "montage") {
    if (montage.zonen) {
      const zr = zonenRechtecke(B, H, montage.zonen);
      for (const [x, y, w, h] of zr.rand) {
        teile.push(`<rect x="${z(x)}" y="${z(y)}" width="${z(w)}" height="${z(h)}" fill="#dc2626" fill-opacity="0.15"/>`);
      }
      for (const [x, y, w, h] of zr.eck) {
        teile.push(`<rect x="${z(x)}" y="${z(y)}" width="${z(w)}" height="${z(h)}" fill="#dc2626" fill-opacity="0.25"/>`);
      }
    }
    for (const x of montage.sparren) {
      teile.push(
        `<line x1="${z(x)}" y1="0" x2="${z(x)}" y2="${z(H)}" stroke="#a0522d" stroke-width="0.02" stroke-dasharray="0.1 0.08"/>`,
      );
    }
    for (const st of montage.straenge) {
      st.schienenY.forEach((y, j) => {
        teile.push(
          `<line x1="${z(st.x1)}" y1="${z(y)}" x2="${z(st.x2)}" y2="${z(y)}" stroke="#4b5563" stroke-width="0.05"/>`,
        );
        for (const hx of st.haken[j]) {
          teile.push(
            `<rect x="${z(hx - 0.07)}" y="${z(y - 0.07)}" width="0.14" height="0.14" fill="#f59e0b" stroke="#1c2433" stroke-width="0.02"/>`,
          );
        }
      });
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.05 -0.05 ${z(B + 0.1)} ${z(H + 0.1)}" ` +
    `width="${z(B + 0.1)}" height="${z(H + 0.1)}">${teile.join("")}</svg>`
  );
}
