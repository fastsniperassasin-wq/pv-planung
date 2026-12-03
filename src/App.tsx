import { useEffect, useState } from "react";
import {
  ladeAlles,
  sofortAutoSicherung,
  useAppZustand,
  verschiebeSicherungsBanner,
} from "./store/store";
import { geheZu, useRoute } from "./ui/router";
import Kalender from "./pages/Kalender";
import Liste from "./pages/Liste";
import ProjektPage from "./pages/Projekt";
import Sicherung from "./pages/Sicherung";
import Systeme from "./pages/Systeme";

const MENUE = [
  { titel: "Kalender", symbol: "📅", route: { name: "kalender" } as const },
  { titel: "Projekt-Liste", symbol: "📋", route: { name: "liste" } as const },
  { titel: "Montagesysteme", symbol: "🔩", route: { name: "systeme" } as const },
  { titel: "Datensicherung", symbol: "💾", route: { name: "sicherung" } as const },
];

export default function App() {
  const route = useRoute();
  const [menueOffen, setMenueOffen] = useState(false);
  const { projekte, letzteExterneSicherung, sicherungsBannerVerschobenAm } =
    useAppZustand();

  useEffect(() => {
    void ladeAlles();
    // Beim Verlassen/Minimieren der App sofort eine automatische Kopie schreiben
    const aufSichtbarkeit = () => {
      if (document.visibilityState === "hidden") void sofortAutoSicherung();
    };
    document.addEventListener("visibilitychange", aufSichtbarkeit);
    return () =>
      document.removeEventListener("visibilitychange", aufSichtbarkeit);
  }, []);

  // Erinnerung an die externe Sicherung (alle 7 Tage, höchstens 1× am Tag)
  const heute = new Date().toISOString().slice(0, 10);
  const tageSeitSicherung = letzteExterneSicherung
    ? Math.floor(
        (Date.now() - new Date(letzteExterneSicherung).getTime()) / 86400000,
      )
    : null;
  const zeigeSicherungsBanner =
    projekte.length > 0 &&
    (tageSeitSicherung === null || tageSeitSicherung >= 7) &&
    sicherungsBannerVerschobenAm !== heute &&
    route.name !== "sicherung";

  const titel =
    route.name === "liste"
      ? "PV-Projekte"
      : route.name === "sicherung"
        ? "Datensicherung"
        : route.name === "systeme"
          ? "Montagesysteme"
        : route.name === "projekt"
          ? "PV-Projekt"
          : "Kalender";

  const menueKnoepfe = (
    <ul className="flex flex-col gap-2">
      {MENUE.map((m) => (
        <li key={m.titel}>
          <button
            type="button"
            className={
              "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-[16px] font-bold " +
              (route.name === m.route.name
                ? "bg-akzent-hell text-akzent"
                : "text-tinte hover:bg-grund active:bg-grund")
            }
            onClick={() => {
              setMenueOffen(false);
              geheZu(m.route);
            }}
          >
            <span aria-hidden className="text-[20px]">
              {m.symbol}
            </span>
            {m.titel}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="lg:flex">
      {/* Feste Menüleiste auf breiten Bildschirmen */}
      <nav
        aria-label="Hauptmenü"
        className="sticky top-0 hidden h-screen w-64 flex-none border-r-2 border-linie bg-flaeche p-4 lg:block"
      >
        <div className="mb-4 border-b-2 border-linie pb-3">
          <div className="text-[17px] font-bold">PV-Planung</div>
          <div className="text-[13px] text-dezent">Dachdecker Meisterbetrieb Mette</div>
        </div>
        {menueKnoepfe}
        <p className="mt-6 text-[12px] leading-relaxed text-dezent">
          Alle Daten bleiben auf diesem Gerät. Regelmäßig unter
          „Datensicherung“ sichern.
        </p>
      </nav>
    <div className="mx-auto w-full min-w-0 max-w-xl px-3 pb-8 lg:max-w-7xl lg:px-8">
      <header className="mb-3 flex items-center gap-3 border-b-4 border-tinte py-3">
        <button
          type="button"
          aria-label="Menü öffnen"
          className="flex h-12 w-12 flex-none flex-col lg:hidden items-center justify-center gap-1.5 rounded-lg border-2 border-linie bg-flaeche"
          onClick={() => setMenueOffen(true)}
        >
          <span className="h-0.5 w-6 bg-tinte" />
          <span className="h-0.5 w-6 bg-tinte" />
          <span className="h-0.5 w-6 bg-tinte" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-[18px] font-bold leading-tight">{titel}</div>
          <div className="text-[13px] text-dezent">PV-Planung · Mette</div>
        </div>
        {route.name === "projekt" ? (
          <button
            type="button"
            className="min-h-12 flex-none rounded-lg border-2 border-linie bg-flaeche px-4 text-[15px] font-bold"
            onClick={() => history.back()}
          >
            ‹ Zurück
          </button>
        ) : null}
      </header>

      {zeigeSicherungsBanner ? (
        <div className="mb-3 rounded-xl border-2 border-sonne bg-sonne-hell p-3">
          <div className="mb-2 text-[15px] font-semibold">
            💾{" "}
            {tageSeitSicherung === null
              ? "Deine Projekte wurden noch nie extern gesichert."
              : `Letzte externe Sicherung vor ${tageSeitSicherung} Tagen.`}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="min-h-11 flex-1 rounded-lg bg-sonne text-[14px] font-bold text-white"
              onClick={() => geheZu({ name: "sicherung" })}
            >
              Jetzt sichern
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border-2 border-linie bg-flaeche px-3 text-[14px] font-bold text-dezent"
              onClick={() => void verschiebeSicherungsBanner()}
            >
              Morgen erinnern
            </button>
          </div>
        </div>
      ) : null}

      {menueOffen ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMenueOffen(false)}
        >
          <nav
            aria-label="Hauptmenü"
            className="h-full w-72 max-w-[85vw] bg-flaeche p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 border-b-2 border-linie pb-3">
              <div className="text-[17px] font-bold">PV-Planung</div>
              <div className="text-[13px] text-dezent">
                Dachdecker Meisterbetrieb Mette
              </div>
            </div>
            {menueKnoepfe}
            <p className="mt-6 text-[12px] leading-relaxed text-dezent">
              Alle Daten bleiben auf diesem Gerät. Regelmäßig unter
              „Datensicherung“ sichern.
            </p>
          </nav>
        </div>
      ) : null}

      {route.name === "liste" ? (
        <Liste />
      ) : route.name === "sicherung" ? (
        <Sicherung />
      ) : route.name === "systeme" ? (
        <Systeme />
      ) : route.name === "projekt" ? (
        <ProjektPage id={route.id} />
      ) : (
        <Kalender />
      )}
    </div>
    </div>
  );
}
