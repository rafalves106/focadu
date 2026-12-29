import { Composition, registerRoot } from 'remotion';
import { FPS } from './base';
import { sessaoDeDados, type Roteiro } from './pecas';
import wstg40 from './sessoes/wstg-40';
import wstg43 from './sessoes/wstg-43';

// Todo roteiros/<id>.json com "cenas" (e já narrado) vira vídeo. O 40 e o 43 são os pilotos, escritos cena a cena.
declare const require: { context(dir: string, sub: boolean, re: RegExp): { keys(): string[]; (k: string): unknown } };
const arqs = require.context('../roteiros', false, /\.json$/);
const deDados = arqs.keys().filter((k) => !k.endsWith('.dur.json')).flatMap((k) => {
  const r = arqs(k) as Roteiro, dur = k.replace('.json', '.dur.json');
  return Array.isArray(r.cenas) && arqs.keys().includes(dur) ? [sessaoDeDados(k.slice(2, -5), r, arqs(dur) as Record<string, number[]>)] : [];
});
registerRoot(() => (
  <>{[wstg40, wstg43, ...deDados].map((s) => <Composition key={s.id} id={s.id} component={s.Video} width={1280} height={720} fps={FPS} durationInFrames={s.quadros} />)}</>
));
