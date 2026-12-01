/**
 * Eigene, vereinfachte Seitenansichten von Dachhaken (keine Herstellerbilder).
 * CrossHook 3S nach den Maßen der ETA-16/0709, Anhang (Grundplatte 124 mm,
 * Ausleger 154 mm, Höhe ca. 118 mm, Tiefe 115 mm).
 */
function svgUrl(svg: string): string {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export const SKIZZE_CROSSHOOK_3S = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" width="480" height="360">
  <rect width="240" height="180" fill="#ffffff"/>
  <text x="12" y="20" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1c2433">CrossHook 3S</text>
  <text x="12" y="33" font-family="sans-serif" font-size="8" fill="#5b6474">Seitenansicht, Skizze (nicht maßstäblich)</text>
  <!-- Sparren -->
  <rect x="8" y="150" width="224" height="22" fill="#e7c9a0" stroke="#8a6a3b"/>
  <text x="224" y="165" font-family="sans-serif" font-size="9" text-anchor="end" fill="#6b4f2a">Sparren</text>
  <!-- Ziegel -->
  <path d="M95 128 Q150 116 228 120" fill="none" stroke="#c2410c" stroke-width="7" stroke-linecap="round"/>
  <path d="M8 132 Q40 126 70 128" fill="none" stroke="#c2410c" stroke-width="7" stroke-linecap="round"/>
  <text x="224" y="110" font-family="sans-serif" font-size="9" text-anchor="end" fill="#c2410c">Dachziegel</text>
  <!-- Grundplatte mit Schrauben -->
  <rect x="30" y="139" width="110" height="11" rx="2" fill="#b8c2cf" stroke="#3b4655"/>
  <line x1="105" y1="139" x2="105" y2="165" stroke="#3b4655" stroke-width="3"/>
  <line x1="125" y1="139" x2="125" y2="165" stroke="#3b4655" stroke-width="3"/>
  <!-- Ausleger: hoch durch die Ziegelfuge, über den Ziegel, Schiene oben -->
  <path d="M82 139 L82 80 Q82 66 96 66 L178 66 Q190 66 190 56"
        fill="none" stroke="#5b6b80" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Schiene -->
  <rect x="172" y="36" width="36" height="20" rx="2" fill="#9aa6b5" stroke="#3b4655"/>
  <text x="168" y="50" font-family="sans-serif" font-size="9" text-anchor="end" fill="#3b4655">Schiene</text>
  <text x="44" y="100" font-family="sans-serif" font-size="9" fill="#3b4655">Ausleger</text>
</svg>`,
);
