import { useState } from 'react';
import type { CreatedIntegrationTokenDto } from '../../api/types';
import { formatDay, scopeList } from '../../lib/integrationTokens';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Modal } from '../ui/Modal';

/**
 * Segredo recém-criado (Fase 121, Figma 173:8639 e 173:8706): é a única vez que o token inteiro existe. A janela é
 * travada: só fecha por "Concluir", e só depois de marcar "Guardei o token" (Esc e clique fora não fecham). Copiar
 * não é obrigatório, mas o texto ao lado diz se já copiou. O segredo vive só neste estado: ao fechar, some.
 */
export function IntegrationSecretModal({ created, onDone }: { created: CreatedIntegrationTokenDto; onDone: () => void }) {
  const { token, secret } = created;
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const [saved, setSaved] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  return (
    <Modal sheet label="Token criado" eyebrow={`Integrações · ${token.name}`} sheetEyebrow="Token criado" title="Token criado" onClose={onDone} width={640} locked>
      <p className="text-corpo text-primary">
        Copie agora e cole no Muse. Este token não aparece de novo: depois que esta janela fechar, nem você nem a Focadu conseguem ver ele inteiro.
      </p>

      <p className="select-all break-all border-2 border-stroke-strong bg-surface-alt p-4 font-mono text-corpo text-primary" data-testid="integration-secret">
        {secret}
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <Button kind="secundario" onClick={copy}>
          {copied === 'yes' ? 'Copiado' : 'Copiar token'}
        </Button>
        <p className={`text-pequeno ${copied === 'yes' ? 'text-accent' : copied === 'failed' ? 'text-alert' : 'text-muted'}`} role="status">
          {copied === 'yes' ? 'Copiado.' : copied === 'failed' ? 'Não deu pra copiar. Selecione o texto e copie à mão.' : 'Ainda não copiado.'}
        </p>
      </div>

      <p className="text-pequeno text-secondary">
        <span className="md:hidden">{token.name} · lê</span>
        <span className="max-md:hidden">Lê</span> {scopeList(token.scopes, ' e ')} · expira em {formatDay(token.expiresAtUtc)} · perdeu? Revogue e crie outro.
      </p>

      <Checkbox checked={saved} onChange={(e) => setSaved(e.target.checked)}>
        Guardei o token em um lugar seguro.
      </Checkbox>

      <div className="flex flex-wrap items-center gap-4">
        <Button disabled={!saved} onClick={onDone} className="max-md:w-full">
          Concluir
        </Button>
        {!saved && <p className="text-pequeno text-muted">Marque que guardou o token para fechar.</p>}
      </div>
    </Modal>
  );
}
