import { useState } from 'react';
import { Button } from './ui/Button';

/**
 * Resposta escrita das atividades de voz (alternativa ao audio). Colar e arrastar texto sao bloqueados: a
 * atividade avalia o que o aluno lembra e explica, nao uma resposta pronta. Barreira so do navegador (nao ha
 * como o servidor distinguir texto colado de digitado).
 */
export function TypedAnswer({
  value,
  onChange,
  onSubmit,
  busy = false,
  error = null,
  rows = 8,
  submitLabel = 'Enviar',
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  busy?: boolean;
  error?: string | null;
  rows?: number;
  submitLabel?: string;
}) {
  const [blocked, setBlocked] = useState(false);
  const block = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setBlocked(true);
  };
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setBlocked(false);
        }}
        onPaste={block}
        onDrop={block}
        onBeforeInput={(e) => {
          const type = (e.nativeEvent as InputEvent).inputType;
          if (type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertFromYank') block(e);
        }}
        disabled={busy}
        maxLength={8000}
        rows={rows}
        autoComplete="off"
        placeholder="Escreva aqui, com as suas palavras."
        aria-label="Sua resposta escrita"
        className="w-full resize-none border-2 border-stroke bg-base px-4 py-3 text-corpo text-primary focus:border-stroke-strong focus:outline-none"
      />
      {blocked && <p className="text-pequeno text-alert">Colar não vale aqui: escreva com as suas palavras.</p>}
      {error && <p className="text-pequeno text-alert">{error}</p>}
      {onSubmit && (
        <div>
          <Button loading={busy} disabled={value.trim().length === 0} onClick={onSubmit}>
            {submitLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
