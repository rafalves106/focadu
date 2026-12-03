import { useState } from 'react';
import type { RoomBlock, RoomDoc } from '../../api/rooms';
import { Chip } from '../ui/Chip';

// Fase 117: abas Anexos e Cheat sheet da sala por capítulo (Figma "Salas práticas (proposta)": 125:2173 e 125:2485).
// Anexo e cheat sheet usam os mesmos blocos do sala.json: texto, opcoes, tabela e codigo.

const sectionLabel = 'text-rotulo-sm text-secondary';

/** Um bloco de documento: título em Rótulo/10, e o corpo conforme o tipo. */
function Block({ block }: { block: RoomBlock }) {
  return (
    <div className="flex flex-col gap-3">
      {block.titulo && <p className={sectionLabel}>{block.titulo}</p>}
      {block.tipo === 'texto' && <p className="whitespace-pre-line text-corpo text-primary">{block.texto}</p>}
      {block.tipo === 'opcoes' && (
        <ul className="flex flex-col gap-3">
          {block.itens.map((item) => (
            <li key={item.chave} className="flex gap-4">
              <code className="w-40 shrink-0 break-words text-codigo text-accent">{item.chave}</code>
              <span className="min-w-0 flex-1 text-pequeno text-primary">{item.descricao}</span>
            </li>
          ))}
        </ul>
      )}
      {block.tipo === 'tabela' && (
        <div className="flex flex-col border-2 border-stroke bg-surface-alt">
          <div className="flex gap-4 px-4 py-2">
            {block.colunas.map((col, i) => (
              <span key={col} className={`text-rotulo-sm text-secondary ${i === 0 ? 'w-40 shrink-0' : 'min-w-0 flex-1'}`}>
                {col}
              </span>
            ))}
          </div>
          {block.linhas.map((row) => (
            <div key={row.join('|')} className="flex gap-4 px-4 py-2">
              {row.map((cell, i) => (
                <span key={`${i}-${cell}`} className={`text-codigo text-primary ${i === 0 ? 'w-40 shrink-0' : 'min-w-0 flex-1'}`}>
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
      {block.tipo === 'codigo' && (
        <>
          <pre className="overflow-x-auto border-2 border-stroke bg-surface-alt px-4 py-3 text-codigo whitespace-pre-wrap text-primary">{block.codigo}</pre>
          {block.nota && <p className="text-pequeno text-muted">{block.nota}</p>}
        </>
      )}
    </div>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="border-2 border-dashed border-stroke-strong p-6 text-corpo text-secondary">{children}</p>;
}

/** Aba Anexos: lista à esquerda, leitura à direita, só leitura. */
export function AttachmentsPane({ docs, selected, onSelect }: { docs: RoomDoc[]; selected: number; onSelect: (index: number) => void }) {
  if (docs.length === 0) return <Empty>Esta sala não tem anexos.</Empty>;
  const doc = docs[Math.min(selected, docs.length - 1)];
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <ul aria-label="Anexos" className="flex w-[280px] shrink-0 flex-col gap-2">
        {docs.map((d, i) => {
          const active = d === doc;
          return (
            <li key={d.nome}>
              <button
                type="button"
                aria-current={active || undefined}
                onClick={() => onSelect(i)}
                className={`flex w-full flex-col gap-1 border-2 px-4 py-3 text-left ${active ? 'border-accent bg-accent-tint' : 'border-stroke bg-surface hover:border-stroke-strong'}`}
              >
                <span className={`break-all text-rotulo ${active ? 'text-accent' : 'text-primary'}`}>{d.nome}</span>
                {d.tipo && <span className="text-pequeno text-secondary">{d.tipo}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <article className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto border-2 border-stroke bg-surface p-6">
        <header className="flex items-center justify-between gap-4">
          <h2 className="min-w-0 break-all text-lead text-primary">{doc.nome}</h2>
          <span className="shrink-0 text-rotulo-sm text-muted">
            Anexo {docs.indexOf(doc) + 1} de {docs.length} · só leitura
          </span>
        </header>
        {doc.blocos.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </article>
    </div>
  );
}

function docText(doc: RoomDoc): string {
  const parts = [doc.nome, doc.resumo ?? '', doc.tipo ?? ''];
  for (const b of doc.blocos) {
    parts.push(b.titulo ?? '');
    if (b.tipo === 'texto') parts.push(b.texto);
    if (b.tipo === 'opcoes') b.itens.forEach((it) => parts.push(it.chave, it.descricao));
    if (b.tipo === 'tabela') parts.push(...b.colunas, ...b.linhas.flat());
    if (b.tipo === 'codigo') parts.push(b.codigo, b.nota ?? '');
  }
  return parts.join(' ').toLowerCase();
}

/** Aba Cheat sheet: busca no topo, ferramentas à esquerda, uma por vez à direita. */
export function CheatSheetPane({ docs }: { docs: RoomDoc[] }) {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  if (docs.length === 0) return <Empty>Esta sala não tem cheat sheet.</Empty>;
  const q = query.trim().toLowerCase();
  const found = q ? docs.filter((d) => docText(d).includes(q)) : docs;
  const doc = found.find((d) => d.nome === chosen) ?? found[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <label className="flex h-12 shrink-0 items-center border-2 border-stroke-strong bg-surface px-4 focus-within:border-accent">
        <span className="sr-only">Buscar no cheat sheet</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar no cheat sheet: nmap, -p, curl..."
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-corpo text-primary outline-none placeholder:text-muted"
        />
      </label>
      <div className="flex min-h-0 flex-1 gap-4">
        <ul aria-label="Ferramentas" className="flex w-[220px] shrink-0 flex-col gap-2">
          {found.map((d) => {
            const active = d === doc;
            return (
              <li key={d.nome}>
                <button
                  type="button"
                  aria-current={active || undefined}
                  onClick={() => setChosen(d.nome)}
                  className={`flex w-full border-2 px-4 py-2.5 text-left text-rotulo ${active ? 'border-accent bg-accent-tint text-accent' : 'border-stroke bg-surface text-primary hover:border-stroke-strong'}`}
                >
                  {d.nome}
                </button>
              </li>
            );
          })}
          {found.length === 0 && <li className="text-pequeno text-muted">Nada com "{query}".</li>}
        </ul>
        {doc && (
          <article className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto border-2 border-stroke bg-surface p-6">
            <h2 className="text-lead text-primary">{doc.nome}</h2>
            {doc.resumo && <p className="text-corpo text-secondary">{doc.resumo}</p>}
            {doc.blocos.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </article>
        )}
      </div>
    </div>
  );
}

/** Etiqueta do teste do guia (WSTG-INFO-04), com o link pra página dele quando a curadoria deu um. */
export function TestTag({ id, url }: { id: string; url?: string | null }) {
  if (!url) return <Chip>{id}</Chip>;
  return (
    <a href={url} target="_blank" rel="noreferrer" aria-label={`${id}: abrir o teste no guia`} className="hover:opacity-80">
      <Chip>{id} · abrir no guia</Chip>
    </a>
  );
}
