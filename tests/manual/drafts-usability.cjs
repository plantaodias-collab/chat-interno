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
const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'chatinterno-drafts-ui-'));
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
    'templates.json': [{ id: 3001, nome: 'Certidão de nascimento', texto: 'Olá! A certidão está pronta para conferência. <b>Texto literal</b>' }],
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
  browser = await chromium.launch({ ...(process.env.DRAFTS_UI_BROWSER_PATH ? { executablePath: process.env.DRAFTS_UI_BROWSER_PATH } : {}), headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, timezoneId: 'Europe/London', serviceWorkers: 'block' });
  await context.addCookies([{ name: 'chatinterno_session', value: jwt.sign({ id: 2, auth_version: 0 }, secret, { expiresIn: '15m' }), url: base }]);
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (process.env.DRAFTS_UI_SOURCE === '1' && url.pathname === '/assets/app.min.js') return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(root, 'assets/app.js')) });
    if (process.env.DRAFTS_UI_SOURCE === '1' && url.pathname === '/assets/app.min.css') return route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(root, 'assets/app.css')) });
    return route.continue();
  });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await page.waitForFunction(() => !document.getElementById('chatContainer').classList.contains('hidden'));
  const input = page.locator('#messageInput');
  const group = () => page.locator('.chat-item').filter({ hasText: 'Equipe de teste' }).first();
  const contact = () => page.locator('#contatosList .chat-item').filter({ hasText: 'João de teste' });
  const legacy = JSON.stringify({ 'grupo-101': 'Rascunho antigo sem proprietário confirmado' });
  await page.evaluate(value => localStorage.setItem('chatinterno.messageDrafts', value), legacy);
  await group().click();
  await page.locator('[data-message-id="20092"]').waitFor();
  assert.equal(await input.inputValue(), '');
  await input.fill('Rascunho da Ana no grupo');
  await page.locator('.chat-draft-indicator[data-draft-key="grupo-101"]:not(.hidden)').waitFor();
  await contact().click();
  await page.locator('[data-message-id="10249"]').waitFor();
  assert.equal(await input.inputValue(), '');
  await input.fill('Rascunho privado preservado');
  await group().click();
  await page.locator('[data-message-id="20092"]').waitFor();
  assert.equal(await input.inputValue(), 'Rascunho da Ana no grupo');
  passed('rascunhos por conversa e legado sem proprietário preservado');
  await page.reload();
  await page.waitForFunction(() => !document.getElementById('chatContainer').classList.contains('hidden'));
  await group().click();
  await page.locator('[data-message-id="20092"]').waitFor();
  assert.equal(await input.inputValue(), 'Rascunho da Ana no grupo');
  passed('rascunho restaurado após recarregar');
  await page.evaluate(() => prepararEdicaoMensagem(20092));
  await input.fill('Alteração temporária não enviada');
  await page.evaluate(() => limparContextoMensagem());
  assert.equal(await input.inputValue(), 'Rascunho da Ana no grupo');
  passed('cancelar edição restaura o rascunho independente');
  const switchAccount = async id => {
    await page.evaluate(() => fazerLogout());
    assert.equal(await page.locator('.chat-draft-indicator').count(), 0);
    assert.equal(await input.inputValue(), '');
    await context.addCookies([{ name: 'chatinterno_session', value: jwt.sign({ id, auth_version: 0 }, secret, { expiresIn: '15m' }), url: base }]);
    await page.reload();
    await page.waitForFunction(() => !document.getElementById('chatContainer').classList.contains('hidden'));
    await group().click();
    await page.locator('[data-message-id="20092"]').waitFor();
  };
  await switchAccount(1);
  assert.equal(await input.inputValue(), '');
  assert.equal(await page.locator('.chat-draft-indicator[data-draft-key="grupo-101"]:not(.hidden)').count(), 0);
  await input.fill('Rascunho exclusivo do João');
  await switchAccount(2);
  assert.equal(await input.inputValue(), 'Rascunho da Ana no grupo');
  assert.equal(await page.evaluate(() => localStorage.getItem('chatinterno.messageDrafts')), legacy);
  passed('duas contas no mesmo navegador e grupo mantêm rascunhos separados');
  await contact().click();
  await page.locator('[data-message-id="10249"]').waitFor();
  assert.equal(await input.inputValue(), 'Rascunho privado preservado');
  // As interações do painel de respostas são verificadas com a marcação final.
  await page.locator('#templateToggleBtn').click();
  await page.locator('#templatePicker:not(.hidden)').waitFor();
  const search = page.locator('#templatePicker input[type="search"]');
  await search.fill('certidao nascimento');
  await page.locator('#templateList .template-option').filter({hasText:'Certidão de nascimento'}).click();
  await page.locator('#templatePreview').filter({hasText:'Olá! A certidão está pronta para conferência. <b>Texto literal</b>'}).waitFor();
  assert.equal(await page.locator('#templatePreview b').count(),0);
  await page.screenshot({path:path.join(root,'tmp/respostas-rapidas-desktop.png')});
  await page.locator('#templateInsert').click();
  const combined = await input.inputValue();
  assert.ok(combined.includes('Rascunho privado preservado'));
  assert.ok(combined.includes('Olá! A certidão está pronta para conferência. <b>Texto literal</b>'));
  passed('busca sem acentos, prévia integral e inserção sem apagar texto');
  await group().click();
  await contact().click();
  await page.locator('[data-message-id="10249"]').waitFor();
  assert.equal(await input.inputValue(), combined);
  passed('resposta inserida permanece no rascunho ao trocar conversa');
  await input.focus(); await page.keyboard.press('Alt+1');
  assert.ok((await input.inputValue()).includes('Já estou verificando'));
  passed('atalho Alt+1 preservado');
  let failOnce=true;
  const failHandler=route=>{if(failOnce){failOnce=false;return route.abort('failed');}return route.continue();};
  await page.route('**/api/templates',failHandler);
  await page.locator('#templateToggleBtn').click();
  await page.locator('#templateRetry:not(.hidden)').waitFor();
  await page.locator('#templateRetry').click();
  await page.locator('#templateList .template-option').filter({hasText:'Certidão de nascimento'}).waitFor();
  await search.fill('conferencia pronta');
  await page.locator('#templateList .template-option').filter({hasText:'Certidão de nascimento'}).waitFor();
  await search.fill('inexistente-999');
  await page.locator('#templateStatus').filter({hasText:'Nenhuma resposta encontrada'}).waitFor();
  await page.unroute('**/api/templates',failHandler);
  await page.keyboard.press('Escape');
  passed('falha de rede, nova tentativa, consulta por conteúdo e resultado vazio');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#templateToggleBtn').click();
  await page.locator('#templatePicker:not(.hidden)').waitFor();
  await page.screenshot({path:path.join(root,'tmp/respostas-rapidas-mobile.png')});
  const bounds=await page.locator('#templatePicker').boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391);
  await page.evaluate(()=>document.body.classList.add('theme-dark'));
  await page.screenshot({path:path.join(root,'tmp/respostas-rapidas-mobile-escuro.png')});
  await page.evaluate(()=>document.body.classList.remove('theme-dark'));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#templatePicker:not(.hidden)').count(),0);
  passed('painel em celular e teclado Escape');
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(root,'tmp/drafts-ui-results.json'),JSON.stringify({result:'passed',checks,pageErrors:errors,syntheticDataOnly:true,bundled:process.env.DRAFTS_UI_SOURCE !== '1'},null,2));
  console.log(JSON.stringify({result:'passed',checks:checks.length,pageErrors:errors}));
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
  if(browser)await browser.close();
  if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>child.once('exit',resolve));}
  const resolved=path.resolve(storage);
  assert.equal(path.dirname(resolved),path.resolve(os.tmpdir()));
  assert.ok(path.basename(resolved).startsWith('chatinterno-drafts-ui-'));
  fs.rmSync(resolved,{recursive:true,force:true});
});
