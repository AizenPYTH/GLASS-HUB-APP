import type { StockTileStatus } from './stock-tile';

/** Rectangle dans la fenêtre (measureInWindow). */
export type WindowRect = { x: number; y: number; width: number; height: number };

/** Mini-case qui part d'un écran vers un onglet de la barre (ajout au panier). */
export type TabFlight = {
  id: number;
  /** Nom de l'onglet visé (ex. « orders »), voir `GlassTabItem.name`. */
  tab: string;
  from: WindowRect;
  tile: { code: string; quantity: number | string; status: StockTileStatus };
};

/** Durée du vol (Atelier : 600 ms) ; le badge de l'onglet rebondit à l'arrivée. */
export const FLIGHT_DURATION = 600;

type Listener = (flight: TabFlight) => void;
const listeners = new Set<Listener>();
let nextId = 1;
/** Fin du dernier vol par onglet : le rebond du badge attend l'arrivée de la mini-case. */
const landings = new Map<string, number>();

export function flyToTab(tab: string, from: WindowRect, tile: TabFlight['tile']) {
  if (listeners.size === 0) return;
  landings.set(tab, Date.now() + FLIGHT_DURATION);
  const flight: TabFlight = { id: nextId++, tab, from, tile };
  listeners.forEach((listener) => listener(flight));
}

export function onTabFlight(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Temps restant avant l'arrivée d'une mini-case sur cet onglet (0 si aucune en vol). */
export function msUntilLanding(tab: string | undefined) {
  if (!tab) return 0;
  return Math.max(0, (landings.get(tab) ?? 0) - Date.now());
}
