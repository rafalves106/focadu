import { Composition, registerRoot } from 'remotion';
import { FPS } from './base';
import wstg40 from './sessoes/wstg-40';
import wstg43 from './sessoes/wstg-43';

const sessoes = [wstg40, wstg43];
registerRoot(() => (
  <>{sessoes.map((s) => <Composition key={s.id} id={s.id} component={s.Video} width={1280} height={720} fps={FPS} durationInFrames={s.quadros} />)}</>
));
