import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, selectComposition } from '@remotion/renderer';
/** Empacota o projeto uma vez e devolve como abrir a composição de cada sessão (ex.: wstg-43). */
export async function preparar(ids) {
  if (!ids.length) throw new Error('Informe a sessão, ex.: wstg-43');
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.tsx') });
  const puppeteerInstance = await openBrowser('chrome');
  return {
    abrir: async (id) => ({ serveUrl, puppeteerInstance, composition: await selectComposition({ serveUrl, id, puppeteerInstance }) }),
    fechar: () => puppeteerInstance.close({ silent: true }),
  };
}
