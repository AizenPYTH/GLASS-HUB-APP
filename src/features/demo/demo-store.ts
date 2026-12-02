/**
 * Stock du présentoir de démonstration, tenu en mémoire sur l'appareil uniquement.
 *
 * - Aucune donnée n'est écrite sur le serveur ni enregistrée sur l'appareil : quitter la démo ou
 *   relancer l'application repart du même stock de démonstration.
 * - Les règles reproduisent celles des fonctions serveur (record_sale, record_stock_movement,
 *   set_stock_settings, apply_stock_movement) avec les mêmes codes d'erreur GH_* : les écrans
 *   affichent donc exactement les mêmes messages qu'en situation réelle.
 */
import type { DisplayOverview, MovementType, StockLine, StockMovement } from '@/features/stock/api';

export type DemoProduct = {
  productId: string;
  code: string | null;
  status: string;
  slotNumber: number | null;
  unitPriceCents: number | null;
};

type DemoLevel = { quantity: number; alertThreshold: number; targetQuantity: number | null };

type DemoSnapshot = { active: boolean; startedAt: string | null };

const DEFAULT_ALERT_THRESHOLD = 2;
const DEFAULT_TARGET = 8;
const DEMO_REASON = 'Stock de démonstration';

/**
 * Quantités de démonstration, identiques à chaque lancement : environ 75 % des cases en stock,
 * 15 % en stock faible (1-2 unités) et 10 % en rupture, pour tester tous les cas.
 */
const QUANTITY_PATTERN = [6, 4, 0, 7, 2, 5, 8, 3, 1, 6, 5, 4, 7, 0, 3, 6, 2, 8, 5, 4];

export function demoQuantityForSlot(slotNumber: number | null): number {
  const index = Math.max(0, (slotNumber ?? 1) - 1) % QUANTITY_PATTERN.length;
  return QUANTITY_PATTERN[index] ?? 0;
}

type State = {
  active: boolean;
  startedAt: string | null;
  products: Map<string, DemoProduct>;
  levels: Map<string, DemoLevel>;
  movements: StockMovement[];
  /** Anti-doublon : identifiant de requête → résultat déjà appliqué. */
  requests: Map<string, { productId: string; quantity: number }>;
  nextMovementId: number;
};

function emptyState(): State {
  return {
    active: false,
    startedAt: null,
    products: new Map(),
    levels: new Map(),
    movements: [],
    requests: new Map(),
    nextMovementId: 1,
  };
}

let state: State = emptyState();
let snapshot: DemoSnapshot = { active: false, startedAt: null };
const listeners = new Set<() => void>();

function publish() {
  snapshot = { active: state.active, startedAt: state.startedAt };
  for (const listener of listeners) listener();
}

export function subscribeDemo(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDemoSnapshot(): DemoSnapshot {
  return snapshot;
}

export function isDemoActive() {
  return state.active;
}

/** Démarre (ou redémarre) la démonstration avec un stock neuf. */
export function startDemo(now: Date = new Date()) {
  state = { ...emptyState(), active: true, startedAt: now.toISOString() };
  publish();
}

export function stopDemo() {
  if (!state.active && state.products.size === 0) return;
  state = emptyState();
  publish();
}

function fail(code: string): never {
  throw new Error(code);
}

function requireActive() {
  if (!state.active) fail('GH_DISPLAY_NOT_FOUND');
}

/**
 * Charge les références du présentoir (lues en lecture seule dans le plan GH76) et leur attribue
 * le stock de démonstration. Sans effet si c'est déjà fait pour cette démonstration.
 */
export function seedDemo(products: readonly DemoProduct[]) {
  requireActive();
  if (state.products.size > 0) return;
  const at = state.startedAt ?? new Date().toISOString();
  const sorted = [...products].sort((a, b) => (a.slotNumber ?? 999) - (b.slotNumber ?? 999));
  for (const product of sorted) {
    const quantity = demoQuantityForSlot(product.slotNumber);
    state.products.set(product.productId, product);
    state.levels.set(product.productId, {
      quantity,
      alertThreshold: DEFAULT_ALERT_THRESHOLD,
      targetQuantity: DEFAULT_TARGET,
    });
    if (quantity > 0) {
      state.movements.push({
        id: state.nextMovementId++,
        movement_type: 'initial',
        quantity_delta: quantity,
        quantity_after: quantity,
        reason: DEMO_REASON,
        performed_at: at,
        product_id: product.productId,
        products: { code: product.code },
      });
    }
  }
}

export function isDemoSeeded() {
  return state.products.size > 0;
}

export function demoStockLines(): StockLine[] {
  requireActive();
  return [...state.products.values()]
    .map((product) => {
      const level = state.levels.get(product.productId)!;
      return {
        productId: product.productId,
        code: product.code,
        status: product.status,
        quantity: level.quantity,
        alertThreshold: level.alertThreshold,
        targetQuantity: level.targetQuantity,
        slotNumber: product.slotNumber,
        unitPriceCents: product.unitPriceCents,
      };
    })
    .sort((a, b) => (a.slotNumber ?? 999) - (b.slotNumber ?? 999));
}

export function demoLevel(productId: string): DemoLevel | undefined {
  return state.levels.get(productId);
}

export function demoOverview(): DisplayOverview {
  requireActive();
  let unitsTotal = 0;
  let outOfStock = 0;
  let lowStock = 0;
  for (const level of state.levels.values()) {
    unitsTotal += level.quantity;
    if (level.quantity <= 0) outOfStock += 1;
    else if (level.quantity <= level.alertThreshold) lowStock += 1;
  }
  const salesToday = state.movements
    .filter((movement) => movement.movement_type === 'sale')
    .reduce((sum, movement) => sum - movement.quantity_delta, 0);
  return {
    references_total: state.levels.size,
    out_of_stock: outOfStock,
    low_stock: lowStock,
    units_total: unitsTotal,
    sales_today: salesToday,
  };
}

export function demoMovements(
  options: { productId?: string; types?: readonly MovementType[]; limit?: number } = {},
): StockMovement[] {
  requireActive();
  const { productId, types, limit = 30 } = options;
  return state.movements
    .filter((movement) => !productId || movement.product_id === productId)
    .filter((movement) => !types || types.length === 0 || types.includes(movement.movement_type))
    .sort((a, b) => b.id - a.id)
    .slice(0, limit);
}

/** Équivalent de private.apply_stock_movement : contrôle du stock, anti-doublon, registre. */
function applyMovement(input: {
  productId: string;
  type: MovementType;
  delta: number;
  reason: string | null;
  requestId?: string;
}): { quantity: number; duplicate: boolean } {
  requireActive();
  const level = state.levels.get(input.productId);
  const product = state.products.get(input.productId);
  if (!level || !product) fail('GH_PRODUCT_NOT_IN_DISPLAY');
  if (input.requestId) {
    const previous = state.requests.get(input.requestId);
    if (previous) {
      if (previous.productId !== input.productId) fail('GH_REQUEST_ID_CONFLICT');
      return { quantity: previous.quantity, duplicate: true };
    }
  }
  if (input.delta === 0) return { quantity: level.quantity, duplicate: false };
  const next = level.quantity + input.delta;
  if (next < 0) fail('GH_STOCK_INSUFFICIENT');
  level.quantity = next;
  state.movements.push({
    id: state.nextMovementId++,
    movement_type: input.type,
    quantity_delta: input.delta,
    quantity_after: next,
    reason: input.reason,
    performed_at: new Date().toISOString(),
    product_id: input.productId,
    products: { code: product.code },
  });
  if (input.requestId) {
    state.requests.set(input.requestId, { productId: input.productId, quantity: next });
  }
  return { quantity: next, duplicate: false };
}

/** Équivalent de record_sale : 1 à 100 unités, jamais au-delà du stock. */
export function demoRecordSale(input: { productId: string; quantity: number; requestId?: string }) {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 100) {
    fail('GH_INVALID_QUANTITY');
  }
  return applyMovement({
    productId: input.productId,
    type: 'sale',
    delta: -input.quantity,
    reason: null,
    requestId: input.requestId,
  });
}

/** Équivalent de record_stock_movement (entrée, sortie, inventaire). */
export function demoRecordMovement(input: {
  productId: string;
  type: 'manual_in' | 'manual_out' | 'adjustment';
  quantity: number;
  reason?: string;
  requestId?: string;
}) {
  if (
    !Number.isInteger(input.quantity) ||
    input.quantity < 0 ||
    input.quantity > 10000 ||
    (input.type !== 'adjustment' && input.quantity === 0)
  ) {
    fail('GH_INVALID_QUANTITY');
  }
  const reason = input.reason?.trim() || null;
  if ((input.type === 'manual_out' || input.type === 'adjustment') && !reason) {
    fail('GH_REASON_REQUIRED');
  }
  requireActive();
  const level = state.levels.get(input.productId);
  if (!level) fail('GH_PRODUCT_NOT_IN_DISPLAY');
  const delta =
    input.type === 'adjustment'
      ? input.quantity - level.quantity
      : input.type === 'manual_in'
        ? input.quantity
        : -input.quantity;
  return applyMovement({
    productId: input.productId,
    type: input.type,
    delta,
    reason,
    requestId: input.requestId,
  });
}

/** Équivalent de set_stock_settings. */
export function demoSetSettings(input: {
  productId: string;
  alertThreshold: number;
  targetQuantity: number | null;
}) {
  if (
    !Number.isInteger(input.alertThreshold) ||
    input.alertThreshold < 0 ||
    input.alertThreshold > 1000 ||
    (input.targetQuantity !== null &&
      (!Number.isInteger(input.targetQuantity) ||
        input.targetQuantity < 0 ||
        input.targetQuantity > 10000))
  ) {
    fail('GH_INVALID_QUANTITY');
  }
  requireActive();
  const level = state.levels.get(input.productId);
  if (!level) fail('GH_PRODUCT_NOT_IN_DISPLAY');
  level.alertThreshold = input.alertThreshold;
  level.targetQuantity = input.targetQuantity;
}
