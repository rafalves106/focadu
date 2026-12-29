import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, selectComposition } from '@remotion/renderer';
/** Empacota o projeto e abre a composição da sessão (ex.: wstg-43). */
export async function abrir(id) {
  if (!id) throw new Error('Informe a sessão, ex.: wstg-43');
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.tsx') });
  const puppeteerInstance = await openBrowser('chrome');
  return { serveUrl, puppeteerInstance, composition: await selectComposition({ serveUrl, id, puppeteerInstance }) };
}
