/** Commandes annoncées en direct à l'équipe SNOWOLF (logique pure, testée). */
export type OrderRow = {
  id?: string;
  status?: string;
  reference?: string | null;
  submitted_at?: string | null;
};

/** Une commande envoyée il y a moins de 10 min est annoncée ; au-delà, elle est seulement listée. */
export function isFreshSubmission(order: OrderRow | null | undefined, now = Date.now()): boolean {
  if (!order?.id || order.status !== 'submitted' || !order.submitted_at) return false;
  const age = now - new Date(order.submitted_at).getTime();
  return age >= -60_000 && age < 10 * 60_000;
}
