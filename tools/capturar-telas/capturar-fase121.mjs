#!/usr/bin/env node
// Fase 121: captura a aba "Integracoes" do Perfil (so ambiente local). Uso:
//   node capturar-fase121.mjs [urlBase] [pastaSaida] [--limpar]
// Pre-requisitos: Api em :5282 com Cors__AllowedOrigins__0 = urlBase, Postgres no container focadu-postgres.
// Cria usuarios descartaveis muse-captura-<n>@example.com (senha aleatoria so em memoria), matricula no Linux,
// cria 2 tokens ativos + 1 revogado + 1 expirado (UPDATE no Postgres local) e fotografa. NUNCA aponte para producao.
// --limpar: so apaga os usuarios muse-captura-% (e seus tokens/matriculas) do banco local e sai.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const BASE = (args[0] ?? 'http://localhost:5173').replace(/\/$/, '')
const API = 'http://localhost:5282'
const SAIDA = path.resolve(args[1] ?? path.join(aqui, '../../docs/design/prints/fase-121'))
const TAM = {
  desktop: { width: 1440, height: 900 },
  notebook: { width: 1366, height: 768 },
  celular: { width: 390, height: 844 },
}
const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const sql = (q) =>
  execFileSync('docker', ['exec', 'focadu-postgres', 'psql', '-U', 'focadu', '-d', 'focadu', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' })

function limpar() {
  const ids = `(SELECT "Id" FROM "Users" WHERE "Email" LIKE 'muse-captura-%@example.com')`
  sql(`DELETE FROM "IntegrationTokens" WHERE "UserId" IN ${ids}`)
  sql(`DELETE FROM "Users" WHERE "Email" LIKE 'muse-captura-%@example.com'`)
  console.log('usuarios muse-captura-% apagados')
}
if (process.argv.includes('--limpar')) {
  limpar()
  process.exit(0)
}

const senha = 'Cap-' + crypto.randomBytes(9).toString('hex') // so em memoria
let contador = Date.now() % 100000
const manifesto = []

async function chamar(ctx, metodo, url, corpo) {
  const r = await ctx.request.fetch(API + url, {
    method: metodo,
    data: corpo,
    headers: { 'Content-Type': 'application/json', Origin: BASE },
  })
  if (!r.ok()) throw new Error(`${metodo} ${url} -> ${r.status()} ${(await r.text()).slice(0, 200)}`)
  const t = await r.text()
  return t ? JSON.parse(t) : null
}

async function novoUsuario(ctx, { comTokens }) {
  const n = ++contador
  const email = `muse-captura-${n}@example.com`
  await chamar(ctx, 'POST', '/api/auth/register', { email, password: senha, displayName: 'Aluna Muse', acceptTerms: true })
  const cursos = await chamar(ctx, 'GET', '/api/courses')
  const linux = (cursos.items ?? cursos).find((c) => c.name === 'Linux' || c.title === 'Linux')
  if (linux) await chamar(ctx, 'POST', '/api/enrollments', { courseId: linux.id })
  if (comTokens) {
    const mk = (name, scopes, d) => chamar(ctx, 'POST', '/api/users/me/integration-tokens', { name, scopes, expiresInDays: d })
    await mk('Muse no notebook', ['ler:today', 'ler:progresso', 'ler:notas', 'ler:gamificacao'], 90)
    await mk('Muse no celular', ['ler:today', 'ler:progresso'], 30)
    const rev = await mk('Teste antigo', ['ler:today'], 90)
    await mk('Muse na faculdade', ['ler:notas'], 60)
    await chamar(ctx, 'DELETE', `/api/users/me/integration-tokens/${rev.token.id}`)
    sql(`UPDATE "IntegrationTokens" SET "ExpiresAtUtc" = now() - interval '5 days', "CreatedAtUtc" = now() - interval '70 days'
         WHERE "Name" = 'Muse na faculdade' AND "UserId" = (SELECT "Id" FROM "Users" WHERE "Email" = '${email}')`)
  }
  return email
}

async function abrir(browser, tamanho) {
  const ctx = await browser.newContext({
    viewport: TAM[tamanho],
    reducedMotion: 'reduce',
    isMobile: tamanho === 'celular',
    hasTouch: tamanho === 'celular',
    deviceScaleFactor: 1,
  })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log(`[${tamanho}] pageerror`, String(e.message).slice(0, 120)))
  return { ctx, p }
}

async function assentar(p) {
  await p.waitForLoadState('networkidle').catch(() => {})
  await p.evaluate(() => document.fonts.ready)
  await pausa(500)
}

async function capturar(tamanho, browser) {
  const pasta = path.join(SAIDA, tamanho)
  fs.mkdirSync(pasta, { recursive: true })
  let k = 0
  const foto = async (p, nome, estado, extra = '') => {
    const arq = `${String(++k).padStart(2, '0')}-${nome}.png`
    await p.screenshot({ path: path.join(pasta, arq) })
    const rola = await p.evaluate(() => document.documentElement.scrollHeight > innerHeight + 2)
    manifesto.push({ tamanho, arquivo: arq, estado, extra: extra + (rola ? ' [pagina rola na vertical]' : '') })
    console.log(tamanho, arq)
  }

  // Usuario com tokens
  let { ctx, p } = await abrir(browser, tamanho)
  await novoUsuario(ctx, { comTokens: true })
  await p.goto(BASE + '/perfil')
  await assentar(p)
  await foto(p, 'perfil-aba-voce', '/perfil, aba Voce com as abas novas')
  await p.goto(BASE + '/perfil?aba=integracoes')
  await assentar(p)
  await foto(p, 'integracoes-lista', 'lista com 2 ativos, 1 revogado e 1 expirado')

  // Revogar (cancela depois)
  await p.getByRole('button', { name: /Revogar Muse no celular/ }).click()
  await pausa(400)
  await foto(p, 'modal-revogar', 'modal Revogar token (Muse no celular)')
  await p.getByRole('button', { name: 'Voltar' }).click()
  await pausa(300)

  // Criar token / erros
  await p.getByRole('button', { name: 'Criar token' }).locator('visible=true').first().click()
  await pausa(400)
  await foto(p, 'modal-criar', 'modal Criar token vazio')
  await p.getByRole('dialog').getByRole('button', { name: 'Criar token' }).click()
  await pausa(400)
  await foto(p, 'modal-criar-erros', 'Criar token clicado com nome vazio e nenhum escopo')

  // Preenche e cria -> segredo
  await p.getByRole('dialog').getByLabel('Nome').fill('Muse de teste')
  await p.getByRole('dialog').getByText('Dia de hoje').first().click()
  await p.getByRole('dialog').getByRole('button', { name: 'Criar token' }).click()
  await p.getByTestId('integration-secret').waitFor()
  await pausa(400)
  await foto(p, 'modal-segredo', 'segredo recem-criado, antes de marcar Guardei', 'segredo real de teste visivel (usuario descartavel, apagado no fim)')
  await p.keyboard.press('Escape')
  await pausa(300)
  const aindaAberto1 = await p.getByTestId('integration-secret').isVisible()
  await p.mouse.click(5, 5)
  await pausa(300)
  const aindaAberto2 = await p.getByTestId('integration-secret').isVisible()
  const concluirDesab = await p.getByRole('button', { name: 'Concluir' }).isDisabled()
  const verificacao = `Esc nao fecha: ${aindaAberto1}; clique fora nao fecha: ${aindaAberto2}; Concluir desabilitado: ${concluirDesab}`
  console.log(tamanho, verificacao)
  manifesto.push({ tamanho, arquivo: '-', estado: 'verificacao do segredo travado', extra: verificacao })
  await ctx.close()

  // Usuario sem tokens
  ;({ ctx, p } = await abrir(browser, tamanho))
  await novoUsuario(ctx, { comTokens: false })
  await p.goto(BASE + '/perfil?aba=integracoes')
  await assentar(p)
  await foto(p, 'integracoes-vazio', 'usuario sem tokens, estado vazio')
  await ctx.close()
}

const browser = await chromium.launch()
try {
  for (const t of Object.keys(TAM)) await capturar(t, browser)
} finally {
  await browser.close()
  fs.mkdirSync(SAIDA, { recursive: true })
  fs.writeFileSync(path.join(SAIDA, 'manifesto.json'), JSON.stringify(manifesto, null, 2))
}
