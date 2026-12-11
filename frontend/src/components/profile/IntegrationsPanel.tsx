import { useState } from 'react';
import { useIsMobile } from '../../lib/useIsMobile';
import { api } from '../../api/client';
import type { CreatedIntegrationTokenDto, IntegrationTokenDto } from '../../api/types';
import { useApiResource } from '../../api/useApiResource';
import { activeTokens, MAX_ACTIVE_TOKENS, sortTokens } from '../../lib/integrationTokens';
import focadaNeutra from '../../assets/pixel/focada-neutra.png';
import { Centered } from '../Layout';
import { ApiErrorScreen } from '../errors/ApiErrorScreen';
import { Breadcrumb } from '../ui/Breadcrumb';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FocadaLine } from '../ui/FocadaLine';
import { IntegrationCreateModal } from './IntegrationCreateModal';
import { IntegrationRevokeModal } from './IntegrationRevokeModal';
import { IntegrationSecretModal } from './IntegrationSecretModal';
import { IntegrationTokenRow } from './IntegrationTokenRow';
import { ProfileTabs } from './ProfileTabs';

/** O Perfil não rola por fora: lista longa vira páginas ("Mais antigos →"), com 2 por página no celular (Figma 174:8942). */
const PAGE_SIZE_MOBILE = 2;
const PAGE_SIZE_DESKTOP = 6;

type Dialog = { kind: 'create' } | { kind: 'secret'; created: CreatedIntegrationTokenDto } | { kind: 'revoke'; token: IntegrationTokenDto } | null;

/**
 * Aba "Integrações" do Perfil (Fase 121; Figma 171:7925): os tokens pessoais que deixam um agente externo (o Muse)
 * LER os estudos do aluno. Só leitura: nenhum token responde atividade, muda nota ou conclui dia. Lista à esquerda
 * (ativos primeiro), resumo à direita com a Fala e o "Como funciona". Criar, ver o segredo (uma vez) e revogar abrem
 * modais; revogar é a 2ª etapa de um clique na linha.
 */
export function IntegrationsPanel() {
  const { data: tokens, error, loading, retry } = useApiResource(() => api.listIntegrationTokens(), []);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [page, setPage] = useState(0);
  const mobile = useIsMobile();

  if (loading && !tokens) return <Centered text="Carregando integrações..." />;
  if (error) return <ApiErrorScreen error={error} onRetry={retry} />;
  if (!tokens) return null;

  const afterCreate = (created: CreatedIntegrationTokenDto) => {
    retry();
    setDialog({ kind: 'secret', created });
  };
  const afterRevoke = () => {
    retry();
    setDialog(null);
  };
  const sorted = sortTokens(tokens);
  const pageSize = mobile ? PAGE_SIZE_MOBILE : PAGE_SIZE_DESKTOP;
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages - 1);
  const shown = sorted.slice(current * pageSize, (current + 1) * pageSize);
  const active = activeTokens(tokens);
  const full = active >= MAX_ACTIVE_TOKENS;
  const createButton = (fullWidth = false) => (
    <Button kind="secundario" full={fullWidth} disabled={full} onClick={() => setDialog({ kind: 'create' })}>
      Criar token
    </Button>
  );

  return (
    <div className="tela-cheia flex gap-6 p-4 md:p-6 wide:p-8">
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
        <Breadcrumb parts={[{ label: 'Perfil', to: '/perfil' }, 'Integrações']} />
        <ProfileTabs current="integracoes" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-lead text-primary md:text-titulo">Integrações</h1>
            <p className="text-pequeno text-muted">
              {tokens.length === 0 ? 'nenhum token' : `${active} de ${MAX_ACTIVE_TOKENS} ativos${mobile ? '' : ' · só leitura'}`}
            </p>
          </div>
        </div>

        {tokens.length === 0 ? (
          <section className="flex flex-col gap-4 border-2 border-dashed border-stroke p-6">
            <img src={focadaNeutra} alt="" aria-hidden="true" className="size-10 border-2 border-stroke bg-surface-alt pixelated" />
            <h2 className="text-lead text-primary">Nenhum token ainda</h2>
            <p className="text-corpo text-secondary">
              Sem token, nenhum app de fora lê seus estudos. Crie um quando for ligar o Muse ou outro app em que você confia. O token só lê: nunca responde atividade, muda nota ou conclui dia.
            </p>
            <div className="xl:hidden">{createButton(true)}</div>
          </section>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {shown.map((token) => (
                <IntegrationTokenRow key={token.id} token={token} onRevoke={(t) => setDialog({ kind: 'revoke', token: t })} />
              ))}
            </ul>
            {pages > 1 && (
              <div className="flex items-center gap-4 text-pequeno text-muted">
                <p>
                  {current * pageSize + 1} a {current * pageSize + shown.length} de {sorted.length}
                </p>
                {current > 0 && (
                  <button type="button" onClick={() => setPage(current - 1)} className="text-rotulo-sm text-accent">
                    ← Mais novos
                  </button>
                )}
                {current < pages - 1 && (
                  <button type="button" onClick={() => setPage(current + 1)} className="text-rotulo-sm text-accent">
                    Mais antigos →
                  </button>
                )}
              </div>
            )}
            <div className="xl:hidden">{createButton(true)}</div>
          </>
        )}
        {full && <p className="text-pequeno text-project">Você chegou a {MAX_ACTIVE_TOKENS} tokens ativos. Revogue algum para criar outro.</p>}
      </div>

      <aside aria-label="Sobre as integrações" className="hidden w-[400px] shrink-0 flex-col gap-6 xl:flex">
        <FocadaLine size="devolutiva">Um token deixa outro app ler seus estudos. Só ler, nada mais.</FocadaLine>
        <Card eyebrow="Como funciona">
          <ul className="flex flex-col gap-3 text-pequeno text-secondary">
            <li>Você escolhe o que cada token lê e por quantos dias vale.</li>
            <li>O token aparece uma vez só, quando você cria. Cole direto no app que vai usar.</li>
            <li>Nenhum token responde atividade, muda nota ou conclui dia.</li>
            <li>Revogar corta o acesso na hora.</li>
          </ul>
          <div className="flex flex-wrap items-center gap-4">
            {createButton()}
            <p className="text-pequeno text-muted">{full ? `Limite de ${MAX_ACTIVE_TOKENS} ativos atingido` : `Até ${MAX_ACTIVE_TOKENS} ativos`}</p>
          </div>
        </Card>
      </aside>

      {dialog?.kind === 'create' && (
        <IntegrationCreateModal onClose={() => setDialog(null)} onCreated={(created) => afterCreate(created)} />
      )}
      {dialog?.kind === 'secret' && <IntegrationSecretModal created={dialog.created} onDone={() => setDialog(null)} />}
      {dialog?.kind === 'revoke' && (
        <IntegrationRevokeModal token={dialog.token} onClose={() => setDialog(null)} onRevoked={afterRevoke} />
      )}
    </div>
  );
}
