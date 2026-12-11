import { Link } from 'react-router-dom';

export type ProfileTab = 'voce' | 'integracoes';

const TABS: { key: ProfileTab; label: string; to: string }[] = [
  { key: 'voce', label: 'Você', to: '/perfil' },
  { key: 'integracoes', label: 'Integrações', to: '/perfil?aba=integracoes' },
];

/** Abas do Perfil (Fase 121, Figma 171:7925): "Você" é o Perfil de sempre; "Integrações" lista os tokens do agente externo. */
export function ProfileTabs({ current }: { current: ProfileTab }) {
  return (
    <nav aria-label="Seções do perfil" className="flex gap-8 border-b-2 border-stroke">
      {TABS.map((t) => (
        <Link
          key={t.key}
          to={t.to}
          replace
          aria-current={current === t.key ? 'page' : undefined}
          className={`-mb-0.5 flex h-12 items-center text-rotulo-sm ${current === t.key ? 'border-b-4 border-accent text-accent' : 'text-secondary hover:text-primary'}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
