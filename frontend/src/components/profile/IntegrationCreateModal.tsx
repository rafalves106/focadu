import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../../api/client';
import { useIsMobile } from '../../lib/useIsMobile';
import type { CreatedIntegrationTokenDto, IntegrationScope } from '../../api/types';
import {
  DEFAULT_TOKEN_DAYS,
  INTEGRATION_SCOPES,
  MAX_TOKEN_DAYS,
  MAX_TOKEN_NAME,
  MIN_TOKEN_DAYS,
  expiryFromNow,
} from '../../lib/integrationTokens';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Field } from '../ui/Field';
import { Modal } from '../ui/Modal';

/**
 * "Criar token" (Fase 121, Figma 173:8169 e 173:8392): nome, validade e o que ele pode ler. A validação só roda ao
 * clicar em Criar token (o botão nunca fica desabilitado antes, pro aluno ver o que falta). Erro da Api (limite
 * de 10 ativos, por exemplo) aparece com a mensagem dela, em português.
 */
const NAME_ID = 'integration-token-name';
const DAYS_ID = 'integration-token-days';
const SCOPES_ID = 'integration-token-scopes';

export function IntegrationCreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: (created: CreatedIntegrationTokenDto) => void }) {
  const [name, setName] = useState('');
  const [days, setDays] = useState(String(DEFAULT_TOKEN_DAYS));
  const [scopes, setScopes] = useState<IntegrationScope[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const mobile = useIsMobile();

  const daysNumber = Number(days);
  const nameError = name.trim() === '' ? 'Dê um nome ao token.' : undefined;
  const daysError =
    !Number.isInteger(daysNumber) || daysNumber < MIN_TOKEN_DAYS || daysNumber > MAX_TOKEN_DAYS
      ? `Use um número de ${MIN_TOKEN_DAYS} a ${MAX_TOKEN_DAYS} dias.`
      : undefined;
  const scopesError = scopes.length === 0 ? 'Marque pelo menos uma coisa para ele ler.' : undefined;

  function toggle(scope: IntegrationScope) {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);
    if (nameError || daysError || scopesError) {
      // O modal rola no celular: leva o foco (e a vista) ao primeiro campo com erro, senão o erro fica fora da tela.
      document.getElementById(nameError ? NAME_ID : daysError ? DAYS_ID : SCOPES_ID)?.focus();
      return;
    }
    setSaving(true);
    try {
      onCreated(await api.createIntegrationToken(name.trim(), scopes, daysNumber));
    } catch (err) {
      setApiError(err instanceof ApiError ? err.message : 'Não deu pra criar o token agora. Tente de novo.');
      setSaving(false);
    }
  }

  return (
    <Modal sheet label="Criar token de integração" eyebrow="Integrações" sheetEyebrow="Criar token" title="Criar token" onClose={onClose} width={640}>
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <p className="text-corpo text-primary">O token só lê o que você marcar abaixo. Ele nunca responde atividade, muda nota ou conclui dia.</p>

        <div className="grid grid-cols-[1fr_96px] items-start gap-4 md:grid-cols-[1fr_200px]">
          <Field
            id={NAME_ID}
            label="Nome"
            value={name}
            maxLength={MAX_TOKEN_NAME}
            onChange={(e) => setName(e.target.value)}
            placeholder="Muse no notebook"
            error={submitted ? nameError : undefined}
            hint={mobile ? undefined : `${name.length} de ${MAX_TOKEN_NAME} · para você reconhecer depois`}
            autoFocus
          />
          <Field
            id={DAYS_ID}
            label={mobile ? 'Dias' : 'Vale por (dias)'}
            type="number"
            inputMode="numeric"
            min={MIN_TOKEN_DAYS}
            max={MAX_TOKEN_DAYS}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            error={submitted ? daysError : undefined}
            hint={daysError ? undefined : mobile ? `${MIN_TOKEN_DAYS} a ${MAX_TOKEN_DAYS}` : `De ${MIN_TOKEN_DAYS} a ${MAX_TOKEN_DAYS} · expira em ${expiryFromNow(daysNumber)}`}
          />
        </div>

        <fieldset id={SCOPES_ID} tabIndex={-1} className="flex flex-col gap-2 outline-none">
          <legend className="text-rotulo-sm text-secondary">O que ele pode ler{mobile ? '' : ' · marque pelo menos um'}</legend>
          <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
            {INTEGRATION_SCOPES.map((s) => (
              <Checkbox key={s.scope} checked={scopes.includes(s.scope)} onChange={() => toggle(s.scope)} error={submitted && Boolean(scopesError)} className="items-start! py-2">
                <span className="flex flex-col gap-1">
                  <span className="text-primary">{s.label}</span>
                  <span className="text-pequeno text-secondary">{mobile ? s.short : s.description}</span>
                  {!mobile && <span className="font-mono text-pequeno text-muted">{s.scope}</span>}
                </span>
              </Checkbox>
            ))}
          </div>
          {submitted && scopesError && (
            <p role="alert" className="text-pequeno text-alert">
              {scopesError}
            </p>
          )}
        </fieldset>

        {apiError && (
          <p role="alert" className="text-pequeno text-alert">
            {apiError}
          </p>
        )}

        <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center">
          <Button type="submit" loading={saving} className="w-full md:w-auto">
            Criar token
          </Button>
          {/* Celular: sem Cancelar (o "Fechar · Esc" da barra já fecha, Figma 175:9151). */}
          {!mobile && (
            <Button kind="secundario" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
          )}
          <p className="text-pequeno text-muted md:min-w-0 md:flex-1">
            {mobile && !daysError ? `Expira em ${expiryFromNow(daysNumber)}. ` : ''}O token aparece uma vez só, na próxima tela.
          </p>
        </div>
      </form>
    </Modal>
  );
}
