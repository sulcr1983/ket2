/**
 * Shared, pure words session result. It has no pet fields and no writes.
 * Words produces this; the page/orchestrator passes it to pet.settlePet.
 */
export function computeSessionResult({ right, total }) {
  if (!total || total <= 0) return { right: 0, total: 0, acc: 0, stars: 0 };
  const acc = right / total;
  const stars = acc >= 0.8 ? 3 : acc >= 0.6 ? 2 : 1;
  return { right, total, acc, stars };
}
