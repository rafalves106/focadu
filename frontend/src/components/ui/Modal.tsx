import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useDialogKeys } from '../../lib/useDialogKeys';

/**
 * Modal do redesign v1 (Fase 109; Figma `13:584`): véu escuro a 72%, caixa com borda forte e sombra
 * sólida neutra de 4px, cabeçalho com o eyebrow em verde e "Fechar · Esc". Um modal nunca abre outro:
 * quem abre de dentro de uma gaveta fecha a gaveta antes. ESC e clique no véu fecham. Se o conteúdo
 * não couber na janela, rola dentro da caixa (último recurso; a página nunca rola). Vai pro `body` por
 * portal: aberto de dentro da Gaveta (confirmação de sair), o véu precisa cobrir a gaveta também.
 */
const noop = () => {};

export function Modal({
  label,
  eyebrow,
  sheetEyebrow,
  title,
  onClose,
  width = 560,
  locked = false,
  sheet = false,
  children,
}: {
  /** Nome acessível do diálogo. */
  label: string;
  eyebrow: string;
  /** Só na gaveta do celular: o rótulo da barra de topo no lugar de `eyebrow`; com ele, o título grande some (Figma 175:8987). */
  sheetEyebrow?: string;
  title?: ReactNode;
  onClose: () => void;
  /** Largura em px no desktop (celular: a tela menos 16 de cada lado). */
  width?: number;
  /** Travado: sem "Fechar", e ESC e clique no véu não fecham (o segredo do token só se fecha por uma ação explícita). */
  locked?: boolean;
  /** No celular vira gaveta de baixo, de largura cheia, com a barra de topo (Figma 175:9478); do `md` pra cima é o modal de sempre. */
  sheet?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogKeys(ref, locked ? noop : onClose);
  const bar = sheet ? 'max-md:border-b-2 max-md:border-stroke max-md:px-6 max-md:py-4' : '';

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-base/72 ${sheet ? 'items-end md:items-center md:p-4' : 'items-center p-4'}`}
      onClick={locked ? undefined : onClose}
      role="presentation"
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={{ maxWidth: width }}
        className={`flex w-full flex-col overflow-y-auto border-2 border-stroke-strong bg-surface shadow-[4px_4px_0_0_var(--color-stroke-strong)] outline-none md:gap-6 md:p-8 ${
          sheet
            ? 'max-h-[calc(100dvh-var(--nav-height))] max-md:border-x-0 max-md:border-b-0 max-md:shadow-none md:max-h-[calc(100dvh-32px)]'
            : 'max-h-[calc(100dvh-32px)] gap-6 p-6'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex items-center justify-between gap-4 ${bar}`}>
          <p className="text-rotulo-sm text-accent">
            {sheetEyebrow ? (
              <>
                <span className="md:hidden">{sheetEyebrow}</span>
                <span className="max-md:hidden">{eyebrow}</span>
              </>
            ) : (
              eyebrow
            )}
          </p>
          {!locked && (
            <button type="button" onClick={onClose} className="text-rotulo-sm text-secondary hover:text-primary">
              Fechar · Esc
            </button>
          )}
        </div>
        {title && <h2 className={`-mt-2 text-titulo text-primary ${sheetEyebrow ? 'max-md:hidden' : ''} ${sheet ? 'max-md:mt-0 max-md:px-6 max-md:pt-6' : ''}`}>{title}</h2>}
        {sheet ? <div className="flex flex-col gap-6 max-md:p-6 max-md:pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:contents">{children}</div> : children}
      </div>
    </div>,
    document.body,
  );
}
