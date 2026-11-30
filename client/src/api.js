export async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('Impossible de joindre le serveur API. Vérifie que npm run dev est lancé et que le backend démarre correctement.');
  }
  if (response.status >= 500 && !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Le serveur API est inaccessible. Vérifie que MySQL est démarré et que le backend fonctionne dans le terminal.');
  }
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Une erreur est survenue.');
  return data;
}

export function messageOf(error) {
  return error instanceof Error ? error.message : 'Une erreur est survenue.';
}
