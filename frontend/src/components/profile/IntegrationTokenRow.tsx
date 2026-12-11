import type { IntegrationTokenDto } from '../../api/types';
import { formatDay, formatLastUse, lastUseWhen, scopeList } from '../../lib/integrationTokens';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';

const STATUS_LABEL = { ativo: 'Ativo', expirado: 'Expirado', revogado: 'Revogado' } as const;

/** Uma linha da lista de tokens (Figma `Integração/Token`, 171:7995): ativo tem selo verde e "Revogar"; encerrado, selo neutro e nenhuma ação. */
export function IntegrationTokenRow({ token, onRevoke }: { token: IntegrationTokenDto; onRevoke: (token: IntegrationTokenDto) => void }) {
  const active = token.status === 'ativo';
  const ended =
    token.status === 'revogado' && token.revokedAtUtc
      ? `revogado em ${formatDay(token.revokedAtUtc)}`
      : `${active ? 'expira' : 'expirou'} em ${formatDay(token.expiresAtUtc)}`;
  const chip = <Chip tone={active ? 'verde' : 'neutro'}>{STATUS_LABEL[token.status]}</Chip>;
  const used = lastUseWhen(token.lastUsedAtUtc);
  return (
    <li className={`flex flex-col gap-3 border-2 bg-surface p-4 md:flex-row md:items-center md:gap-6 md:px-6 ${active ? 'border-stroke-strong' : 'border-stroke'}`}>
      <div className="flex min-w-0 items-start justify-between gap-3 md:w-60 md:shrink-0 md:flex-col md:justify-start md:gap-1">
        <div className="flex min-w-0 flex-col gap-1">
          <p className={`truncate text-corpo ${active ? 'text-primary' : 'text-secondary'}`} title={token.name}>
            {token.name}
          </p>
          <p className="font-mono text-corpo text-muted">{token.tokenPrefix}</p>
        </div>
        <span className="md:hidden">{chip}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-pequeno text-secondary">
        <p className="text-primary">
          {active ? 'Lê' : 'Lia'}: {scopeList(token.scopes, ' · ')}
        </p>
        {/* Celular: uma linha só (Figma 174:8942); do md pra cima, Criado e Último uso em linhas próprias. */}
        <p className="md:hidden">
          {ended[0].toUpperCase() + ended.slice(1)} · {used ? `usado ${used}` : 'ainda não usado'}
        </p>
        <p className="max-md:hidden">
          Criado em {formatDay(token.createdAtUtc)} · {ended}
        </p>
        <p className="max-md:hidden">{formatLastUse(token.lastUsedAtUtc)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-4 md:justify-end">
        <span className="max-md:hidden">{chip}</span>
        {active && (
          <Button kind="secundario" onClick={() => onRevoke(token)} aria-label={`Revogar ${token.name}`}>
            Revogar
          </Button>
        )}
      </div>
    </li>
  );
}
