export function decideUpdate({ available, dirty, saving, online, otherClients, attempted }) {
  if (!online) return 'offline';
  if (!available) return 'current';
  if (attempted) return 'manual';
  if (dirty || saving || otherClients) return 'waiting';
  return 'apply';
}
