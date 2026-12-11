import { useState } from 'react';
import { api, ApiError } from '../../api/client';
import type { IntegrationTokenDto } from '../../api/types';
import { lastUseWhen, scopeList } from '../../lib/integrationTokens';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

/** Revogar (Fase 121, Figma 173:8958): o 1º clique é na linha, o 2º aqui. Vermelho porque não dá pra desfazer. */
export function IntegrationRevokeModal({ token, onClose, onRevoked }: { token: IntegrationTokenDto; onClose: () => void; onRevoked: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revoke() {
    setSaving(true);
    setError(null);
    try {
      await api.revokeIntegrationToken(token.id);
      onRevoked();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não deu pra revogar agora. Tente de novo.');
      setSaving(false);
    }
  }

  return (
    <Modal sheet label="Revogar token" eyebrow="Integrações" title={`Revogar "${token.name}"?`} onClose={onClose} width={560}>
      <p className="text-corpo text-primary">O Muse para de ler seus dados na hora. Não dá para desfazer: para ligar de novo, crie outro token.</p>
      <p className="text-pequeno text-secondary">
        {token.tokenPrefix} · lê {scopeList(token.scopes, ' e ')} · {lastUseWhen(token.lastUsedAtUtc) ? `último uso ${lastUseWhen(token.lastUsedAtUtc)}` : 'nunca usado'}
      </p>
      {error && (
        <p role="alert" className="text-pequeno text-alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button kind="perigo" loading={saving} onClick={revoke}>
          Revogar token
        </Button>
        <Button kind="secundario" onClick={onClose} disabled={saving}>
          Voltar
        </Button>
      </div>
    </Modal>
  );
}
