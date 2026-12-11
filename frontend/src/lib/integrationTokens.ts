import type { IntegrationScope, IntegrationTokenDto } from '../api/types';

/** Fase 121 (Figma 171:7925): os quatro escopos de leitura, com o nome que o aluno enxerga e o que cada um libera. */
export const INTEGRATION_SCOPES: { scope: IntegrationScope; label: string; description: string; short: string }[] = [
  { scope: 'ler:today', label: 'Dia de hoje', description: 'O Dia atual e em que pé ele está.', short: 'O Dia atual e em que pé ele está.' },
  { scope: 'ler:progresso', label: 'Progresso', description: 'Seus cursos, o calendário de estudo e quanto já avançou.', short: 'Seus cursos, calendário de estudo e avanço.' },
  { scope: 'ler:notas', label: 'Caderninho', description: 'Suas notas, tags e revisões.', short: 'Suas notas, tags e revisões.' },
  { scope: 'ler:gamificacao', label: 'Gems e sequência', description: 'Gems, sequência e troféus.', short: 'Gems, sequência e troféus.' },
];

export const MAX_ACTIVE_TOKENS = 10;
export const MAX_TOKEN_NAME = 60;
export const DEFAULT_TOKEN_DAYS = 90;
export const MIN_TOKEN_DAYS = 1;
export const MAX_TOKEN_DAYS = 365;

export function scopeLabel(scope: IntegrationScope): string {
  return INTEGRATION_SCOPES.find((s) => s.scope === scope)?.label ?? scope;
}

/** "Dia de hoje e Progresso" (frase) ou "Dia de hoje · Progresso" (lista): o separador muda conforme o lugar. */
export function scopeList(scopes: IntegrationScope[], separator: string): string {
  const labels = scopes.map(scopeLabel);
  if (separator === ' e ' && labels.length > 1) return `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
  return labels.join(separator);
}

export function activeTokens(tokens: IntegrationTokenDto[]): number {
  return tokens.filter((t) => t.status === 'ativo').length;
}

/** Ativos primeiro (mais novo antes), depois revogados e expirados, também do mais novo pro mais antigo. */
export function sortTokens(tokens: IntegrationTokenDto[]): IntegrationTokenDto[] {
  const rank = (t: IntegrationTokenDto) => (t.status === 'ativo' ? 0 : 1);
  return [...tokens].sort((a, b) => rank(a) - rank(b) || b.createdAtUtc.localeCompare(a.createdAtUtc));
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR');
}

/** "hoje, 14:32" ou "04/12/2026, 22:10"; nulo = o token nunca foi usado. */
export function lastUseWhen(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${date.toDateString() === now.toDateString() ? 'hoje' : formatDay(iso)}, ${time}`;
}

/** "Último uso: hoje, 14:32" ou "Ainda não usado". */
export function formatLastUse(iso: string | null): string {
  const when = lastUseWhen(iso);
  return when ? `Último uso: ${when}` : 'Ainda não usado';
}

/** Quando um token criado agora expira (a API conta a validade em dias a partir da criação). */
export function expiryFromNow(days: number, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('pt-BR');
}
