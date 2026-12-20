const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const jwt = require('jsonwebtoken');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'chatinterno-search-ui-'));
fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });
const checks = [];
function passed(name) { checks.push(name); console.log('OK ' + name); }
let browser, child;
(async () => {
  const data = path.join(storage, 'data');
  const uploads = path.join(storage, 'uploads');
  fs.mkdirSync(data); fs.mkdirSync(uploads);
  const users = [
    { id: 1, nome: 'João de teste', email: 'joao@example.test', ativo: 1, admin: 1, auth_version: 0 },
    { id: 2, nome: 'Ana de teste', email: 'ana@example.test', ativo: 1, admin: 0, auth_version: 0 },
    { id: 3, nome: 'Bruno reservado', email: 'bruno@example.test', ativo: 1, admin: 0, auth_version: 0 }
  ];
  const messages = Array.from({ length: 250 }, (_, index) => ({
    id: 10000 + index, usuario_id: index % 2 ? 1 : 2, usuario_destino_id: index % 2 ? 2 : 1,
    conteudo: `Certidão de nascimento · Exame Biológico ${index}${index === 1 ? ' · Zebrúnio antigo' : ''}`,
    tipo: 'texto', criado_em: new Date(Date.UTC(2026, 11, 20, 10, 0, index)).toISOString(), reacoes: {}, lido: true
  }));
  messages.push(...Array.from({ length: 93 }, (_, index) => ({ id: 20000 + index, usuario_id: index % 2 ? 1 : 2, grupo_id: 101, conteudo: `Certidão de nascimento · Exame Biológico do grupo ${index}`, tipo: 'texto', criado_em: new Date(Date.UTC(2026, 11, 20, 11, 0, index)).toISOString(), reacoes: {}, leituras_grupo: [] })));
  messages.push({ id: 30000, usuario_id: 1, grupo_id: 102, conteudo: 'Exame Biológico segredo', tipo: 'texto', criado_em: '2026-12-20T13:00:00Z' });
  messages.push({ id: 40000, usuario_id: 1, usuario_destino_id: 2, tipo: 'arquivo', conteudo: '', arquivo_nome_original: 'Relatório de teste.pdf', arquivo_nome_salvo: 'relatorio-teste.pdf', arquivo_url: '/api/uploads/relatorio-teste.pdf', criado_em: '2026-12-20T14:00:00Z', lido: true });
  const fixtures = {
    'usuarios.json': users,
    'grupos.json': [{ id: 101, nome: 'Equipe de teste', tipo: 'grupo', visibilidade: 'privado' }, { id: 102, nome: 'Reservado', tipo: 'grupo', visibilidade: 'privado' }],
    'membros.json': [{ id: 1, grupo_id: 101, usuario_id: 1 }, { id: 2, grupo_id: 101, usuario_id: 2 }, { id: 3, grupo_id: 102, usuario_id: 1 }],
    'mensagens.json': messages,
    'codigo-normas-extrajudicial-tjsc-2026.json': { titulo: 'Índice de teste', url: 'https://example.test', trechos: [{ id: 1, texto: 'Norma de teste' }] }
  };
  for (const [name, value] of Object.entries(fixtures)) fs.writeFileSync(path.join(data, name), JSON.stringify(value));
  fs.writeFileSync(path.join(uploads, 'relatorio-teste.pdf'), '%PDF-1.4\nTeste sintético');
  const listener = net.createServer();
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const secret = crypto.randomBytes(48).toString('base64url');
  child = spawn(process.execPath, ['-e', "global.fetch=async()=>{throw new Error('Rede externa bloqueada no ensaio')};require('./server-simple')"], {
    cwd: root, env: { ...process.env, PORT: String(port), STORAGE_ROOT: storage, SECRET_KEY: secret, CORS_ORIGINS: base, CHAT_INTERNO_AI_EVAL: 'false', VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '' }, stdio: 'ignore'
  });
  let ready = false;
  for (let index = 0; index < 100; index++) {
    if (child.exitCode !== null) throw new Error('Servidor de ensaio encerrou');
    try { if ((await fetch(base + '/health')).ok) { ready = true; break; } } catch {}
    await sleep(100);
  }
  assert.ok(ready);
  browser = await chromium.launch({ ...(process.env.SEARCH_UI_BROWSER_PATH ? { executablePath: process.env.SEARCH_UI_BROWSER_PATH } : {}), headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, timezoneId: 'Europe/London', serviceWorkers: 'block' });
  await context.addCookies([{ name: 'chatinterno_session', value: jwt.sign({ id: 2, auth_version: 0 }, secret, { expiresIn: '15m' }), url: base }]);
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (process.env.SEARCH_UI_SOURCE === '1' && url.pathname === '/assets/app.min.js') return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(root, 'assets/app.js')) });
    if (process.env.SEARCH_UI_SOURCE === '1' && url.pathname === '/assets/app.min.css') return route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(root, 'assets/app.css')) });
    return route.continue();
  });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await page.waitForFunction(() => !document.getElementById('chatContainer').classList.contains('hidden'));
  await page.locator('#contatosList .chat-item').filter({ hasText: 'João de teste' }).click();
  await page.locator('[data-message-id="10249"]').waitFor();
  assert.equal(await page.locator('[data-message-id="10001"]').count(), 0);
  await page.locator('#messageInput').fill('Rascunho preservado no ensaio');
  await page.locator('#messageSearchInput').click();
  assert.equal(await page.locator('#globalSearchScope').inputValue(), 'conversa');
  assert.equal(await page.locator('#globalSearchInput').evaluate(element => element === document.activeElement), true);
  await page.locator('#globalSearchInput').fill('zebrunio');
  await page.locator('#globalSearchStatus').filter({ hasText: '1–1 de 1' }).waitFor();
  await page.locator('.global-search-result').click();
  await page.waitForFunction(() => !document.getElementById('globalSearchModal').classList.contains('active'));
  await page.locator('[data-message-id="10001"]').waitFor();
  assert.equal(await page.locator('#messageInput').inputValue(), 'Rascunho preservado no ensaio');
  passed('busca no histórico não carregado abre contexto antigo e preserva rascunho');
  await page.getByRole('button', { name: /Voltar aos resultados da busca/ }).click();
  await page.locator('#globalSearchStatus').filter({ hasText: '1–1 de 1' }).waitFor();
  assert.equal(await page.locator('#globalSearchInput').inputValue(), 'zebrunio');
  passed('retomar resultados conserva consulta e escopo');
  await page.locator('#globalSearchInput').fill('biologico certidao');
  await page.locator('#globalSearchStatus').filter({ hasText: 'de 250' }).waitFor();
  assert.equal(await page.locator('.global-search-result').count(), 40);
  assert.ok(await page.locator('.global-search-result mark').count() >= 80);
  await page.locator('#globalSearchScope').selectOption('todas');
  await page.locator('#globalSearchStatus').filter({ hasText: 'de 343' }).waitFor();
  await page.locator('#globalSearchNext').click();
  await page.locator('#globalSearchStatus').filter({ hasText: '41–80 de 343' }).waitFor();
  assert.equal(await page.locator('#globalSearchPage').innerText(), 'Página 2 de 9');
  await page.locator('#globalSearchNext').click();
  await page.locator('#globalSearchStatus').filter({ hasText: '81–120 de 343' }).waitFor();
  passed('termos fora de ordem, contagem autorizada e páginas além dos antigos 80');
  await page.screenshot({ path: path.join(root, 'tmp/busca-desktop-claro.png') });
  await page.evaluate(() => document.body.classList.add('theme-dark'));
  await page.screenshot({ path: path.join(root, 'tmp/busca-desktop-escuro.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Escape');
  await page.locator('#messageSearchInput').click();
  assert.equal(await page.locator('#globalSearchFilters').evaluate(element => element.open), false);
  await page.locator('#globalSearchScope').selectOption('todas');
  await page.locator('#globalSearchInput').fill('biologico certidao');
  await page.locator('#globalSearchStatus').filter({ hasText: 'de 343' }).waitFor();
  await page.screenshot({ path: path.join(root, 'tmp/busca-celular-escuro.png') });
  const bounds = await page.locator('.search-dialog').boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => document.body.classList.remove('theme-dark'));
  await page.screenshot({ path: path.join(root, 'tmp/busca-celular-claro.png') });
  await page.setViewportSize({ width: 360, height: 640 });
  const smallBounds = await page.locator('.search-dialog').boundingBox();
  assert.ok(smallBounds.x >= 0 && smallBounds.x + smallBounds.width <= 361);
  assert.ok(await page.locator('#globalSearchNext').isVisible());
  passed('layout responsivo em 390 e 360 px, temas claro e escuro');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator('#globalSearchFilters > summary').click();
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
  await page.locator('#globalSearchInput').fill('relatorio');
  await page.locator('#globalSearchFiles').check();
  await page.locator('#globalSearchStatus').filter({ hasText: '1–1 de 1' }).waitFor();
  await page.locator('#globalSearchFrom').fill('2026-12-20');
  await page.locator('#globalSearchTo').fill('2026-12-20');
  await page.locator('#globalSearchResults[aria-busy="false"]').waitFor();
  await page.locator('#globalSearchStatus').filter({ hasText: '1–1 de 1' }).waitFor();
  assert.equal(await page.locator('#globalSearchFilterCount').textContent(), '3 ativos');
  const searchDate = await page.locator('.global-search-result small').innerText();
  assert.ok(searchDate.includes('20/12/2026') && searchDate.includes('11:00'));
  await page.locator('#globalSearchFilters > summary').click();
  assert.ok(await page.locator('#globalSearchFilterCount').isVisible());
  passed('arquivo e período inclusivo Brasília em navegador de outro fuso');
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
  let failOnce = true;
  const failHandler = route => { if (failOnce) { failOnce = false; return route.abort('failed'); } return route.continue(); };
  await page.route('**/api/busca-global?**', failHandler);
  await page.locator('#globalSearchInput').fill('biologico');
  await page.locator('#globalSearchError:not(.hidden)').waitFor();
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await page.locator('#globalSearchStatus').filter({ hasText: 'de 343' }).waitFor();
  await page.unroute('**/api/busca-global?**', failHandler);
  passed('erro de rede não vira resultado vazio e permite repetir');
  let slowStarted;
  const slowReady = new Promise(resolve => { slowStarted = resolve; });
  const raceHandler = async route => {
    if (new URL(route.request().url()).searchParams.get('q') !== 'biologico') return route.continue();
    const response = await route.fetch(); slowStarted(); await sleep(700);
    try { await route.fulfill({ response }); } catch {}
  };
  await page.route('**/api/busca-global?**', raceHandler);
  await page.locator('#globalSearchInput').fill('outro');
  await page.locator('#globalSearchStatus').filter({ hasText: 'Nenhuma mensagem' }).waitFor();
  await page.locator('#globalSearchInput').fill('biologico');
  await slowReady;
  await page.locator('#globalSearchInput').fill('zebrunio');
  await page.locator('#globalSearchStatus').filter({ hasText: '1–1 de 1' }).waitFor();
  await sleep(900);
  assert.equal(await page.locator('.global-search-result').count(), 1);
  assert.ok((await page.locator('#globalSearchStatus').innerText()).includes('1–1 de 1'));
  await page.unroute('**/api/busca-global?**', raceHandler);
  passed('resposta antiga não substitui uma pesquisa mais recente');
  const viewSnapshot = () => page.evaluate(() => ({ ids: currentMessagesCache.map(message => message.id), header: document.getElementById('headerTitle').textContent, draft: document.getElementById('messageInput').value, unread: JSON.stringify(unreadState) }));
  const beforeMissing = await viewSnapshot();
  const aroundFail = route => route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ erro: 'Mensagem não disponível nesta conversa.' }) });
  await page.route('**/api/mensagens/privadas/*?*around=*', aroundFail);
  await page.locator('.global-search-result').click();
  await page.locator('#globalSearchStatus').filter({ hasText: 'Não foi possível abrir' }).waitFor();
  assert.ok(await page.locator('#globalSearchModal.active').isVisible());
  assert.equal(await page.locator('.global-search-result').count(), 1);
  assert.deepEqual(await viewSnapshot(), beforeMissing);
  await page.unroute('**/api/mensagens/privadas/*?*around=*', aroundFail);
  passed('mensagem indisponível conserva resultados e informa a falha');
  const shrinkPages = [];
  const shrinkHandler = route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('q') !== 'encolhimento') return route.continue();
    const pageNumber = Number(params.get('pagina')); shrinkPages.push(pageNumber);
    const total = shrinkPages.length === 1 ? 41 : 40;
    const results = pageNumber === 1 ? Array.from({ length: 40 }, (_, index) => ({ id: 10050 + index, tipoChat: 'privado', chatId: 1, chatNome: 'João de teste', usuario_nome: 'Ana de teste', conteudo: `Registro sintético ${index}`, criado_em: '2026-12-20T12:00:00Z' })) : [];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ resultados: results, total, pagina: pageNumber, por_pagina: 40, total_paginas: Math.ceil(total / 40), hasMore: total > 40 && pageNumber === 1, timezone: 'America/Sao_Paulo' }) });
  };
  await page.route('**/api/busca-global?**', shrinkHandler);
  await page.locator('#globalSearchInput').fill('encolhimento');
  await page.locator('#globalSearchStatus').filter({ hasText: '1–40 de 41' }).waitFor();
  await page.locator('#globalSearchNext').click();
  await page.locator('#globalSearchStatus').filter({ hasText: '1–40 de 40' }).waitFor();
  assert.deepEqual(shrinkPages, [1, 2, 1]);
  assert.equal(await page.locator('#globalSearchNext').isDisabled(), true);
  await page.unroute('**/api/busca-global?**', shrinkHandler);
  passed('página removida por alteração dos resultados se reajusta uma única vez');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#globalSearchModal.active').count(), 0);
  await page.locator('#messageSearchInput').click();
  await page.locator('#globalSearchNext').focus();
  // O último controle habilitado volta ao primeiro com Tab.
  await page.locator('#globalSearchInput').fill('biologico');
  await page.locator('#globalSearchStatus').filter({ hasText: 'de 250' }).waitFor();
  await page.locator('#globalSearchNext').focus(); await page.keyboard.press('Tab');
  assert.ok(await page.locator('#globalSearchModal').evaluate(element => element.contains(document.activeElement)));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#messageSearchInput').evaluate(element => element === document.activeElement), true);
  passed('teclado, Escape e devolução de foco');
  await page.evaluate(() => carregarChat('privado', 1, 'João de teste'));
  await page.locator('[data-message-id="10249"]').waitFor();
  const beforeCancel = await viewSnapshot();
  await page.locator('#messageSearchInput').click();
  await page.locator('#globalSearchInput').fill('zebrunio');
  await page.locator('#globalSearchStatus').filter({ hasText: '1–1 de 1' }).waitFor();
  let aroundStarted;
  const aroundReady = new Promise(resolve => { aroundStarted = resolve; });
  const aroundSlow = async route => { const response = await route.fetch(); aroundStarted(); await sleep(600); try { await route.fulfill({ response }); } catch {} };
  await page.route('**/api/mensagens/privadas/*?*around=*', aroundSlow);
  await page.locator('.global-search-result').click();
  await aroundReady; await page.keyboard.press('Escape'); await sleep(900);
  assert.deepEqual(await viewSnapshot(), beforeCancel);
  await page.unroute('**/api/mensagens/privadas/*?*around=*', aroundSlow);
  passed('cancelar abertura de contexto preserva conversa, rascunho e não lidas');
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(root, 'tmp/search-ui-results.json'), JSON.stringify({ result: 'passed', verifiedAt: new Date().toISOString(), checks, pageErrors: errors, syntheticDataOnly: true, bundled: process.env.SEARCH_UI_SOURCE !== '1' }, null, 2));
  console.log(JSON.stringify({ result: 'passed', checks: checks.length, pageErrors: errors }));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (child && child.exitCode === null) { child.kill(); await new Promise(resolve => child.once('exit', resolve)); }
  const resolved = path.resolve(storage);
  assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
  assert.ok(path.basename(resolved).startsWith('chatinterno-search-ui-'));
  fs.rmSync(resolved, { recursive: true, force: true });
});
