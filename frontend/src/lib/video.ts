import { extractYouTubeId } from './youtube';

export type FonteVideo = { tipo: 'youtube'; id: string } | { tipo: 'arquivo'; src: string };

/**
 * De onde a etapa de video toca (Fase 126). `/videos/<nome>.mp4` = arquivo proprio, no bucket R2; o resto so vale se for
 * YouTube. O conteudo guarda o caminho sem dominio: `VITE_VIDEOS_BASE_URL` diz qual host entrega (ver docker-compose.yml).
 */
export function fonteDoVideo(url: string | null, base: string = import.meta.env.VITE_VIDEOS_BASE_URL ?? ''): FonteVideo | null {
  if (url && /^\/videos\/[a-z0-9-]+\.mp4$/.test(url)) return { tipo: 'arquivo', src: base.replace(/\/$/, '') + url };
  const id = extractYouTubeId(url);
  return id ? { tipo: 'youtube', id } : null;
}
