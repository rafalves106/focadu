import { useSyncExternalStore } from 'react';

const QUERY = '(min-width: 1024px)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** Quantas aulas cabem numa página da lista sem a tela rolar: 8 no computador (grade 2x4), 6 no celular. */
export function useLessonsPageSize(): number {
  return useSyncExternalStore(subscribe, () => (window.matchMedia(QUERY).matches ? 8 : 6), () => 8);
}
