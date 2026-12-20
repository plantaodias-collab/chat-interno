const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const jwt = require('jsonwebtoken');

test('busca completa pagina resultados autorizados e abre contexto sem alterar histórico', async t => {
  const root = path.resolve(__dirname, '..');
  const runtime = fs.mkdtempSync(path.join(os.tmpdir(), 'chatinterno-message-search-'));
  const data = path.join(runtime, 'data');
  fs.mkdirSync(data);
  const write = (name, value) => fs.writeFileSync(path.join(data, name), JSON.stringify(value));
  const users = [
    { id: 1, nome: 'Admin', admin: 1, ativo: 1 },
    { id: 2, nome: 'João Pesquisador', admin: 0, ativo: 1 },
    { id: 3, nome: 'Visitante', admin: 0, ativo: 1 },
    { id: 4, nome: 'Colaboradora', admin: 0, ativo: 1 }
  ].map(user => ({ ...user, email: `user${user.id}@example.test`, auth_version: 0 }));
  write('usuarios.json', users);
  write('grupos.json', [
    { id: 101, nome: 'Equipe', tipo: 'grupo', visibilidade: 'privado' },
    { id: 102, nome: 'Restrito', tipo: 'grupo', visibilidade: 'privado' }
  ]);
  write('membros.json', [{ grupo_id: 101, usuario_id: 2 }, { grupo_id: 101, usuario_id: 4 }, { grupo_id: 102, usuario_id: 3 }]);
  const message = (id, values) => ({ id, usuario_id: 4, grupo_id: 101, tipo: 'texto', conteudo: '', criado_em: '2026-12-19T12:00:00.000Z', reacoes: {}, leituras_grupo: [], ...values });
  const bulk = Array.from({ length: 205 }, (_, index) => message(1000 + index, { usuario_id: 2, conteudo: `Paginação comum ${index}` }));
  const messages = [...bulk,
    message(10, { conteudo: 'Análise do Estudo Biolo\u0301gico <img src=x onerror=alert(1)>' }),
    message(11, { tipo: 'arquivo', arquivo_nome_original: 'Relatório de Nascimento.PDF', arquivo_nome_salvo: 'fixture.pdf', conteudo: 'Documento disponível' }),
    message(12, { usuario_id: 2, conteudo: 'Resposta de continuidade', reply_to_id: 10 }),
    message(20, { grupo_id: 102, usuario_id: 3, conteudo: 'UltraSegredoCanal' }),
    message(21, { usuario_id: 2, conteudo: 'Referência inválida de canal', reply_to_id: 20 }),
    message(22, { grupo_id: null, usuario_id: 3, usuario_destino_id: 4, conteudo: 'SenhaHistoricaAlpha' }),
    message(23, { grupo_id: null, usuario_id: 2, usuario_destino_id: 3, conteudo: 'Referência privada inválida', reply_to_id: 22 }),
    message(24, { conteudo: 'RemovidoAlpha', apagada_em: '2026-12-19T13:00:00Z' }),
    message(25, { usuario_id: 2, conteudo: 'Resposta a removida', reply_to_id: 24 }),
    message(26, { conteudo: 'RemovidoBeta', apagada: true }),
    message(27, { grupo_id: null, usuario_id: 2, usuario_destino_id: 3, conteudo: 'Privado Biológico' }),
    message(30, { conteudo: 'FronteiraTemporal', criado_em: '2026-12-19T02:59:59.999Z' }),
    message(31, { conteudo: 'FronteiraTemporal', criado_em: '2026-12-19T03:00:00.000Z' }),
    message(32, { conteudo: 'FronteiraTemporal', criado_em: '2026-12-20T02:59:59.999Z' }),
    message(33, { conteudo: 'FronteiraTemporal', criado_em: '2026-12-20T03:00:00.000Z' }),
    message(34, { conteudo: 'FronteiraTemporal', criado_em: 'data inválida' }),
    message(35, { conteudo: 'Alvo antigo único', criado_em: '2026-12-18T12:00:00Z' })
  ];
  write('mensagens.json', messages);
  write('mensagens-apagadas.json', [message(90, { conteudo: 'RemovidoArquivo' })]);
  write('codigo-normas-extrajudicial-tjsc-2026.json', { titulo: 'Fixture isolada', url: 'https://www.tjsc.jus.br/', trechos: [{ id: 1, texto: 'Fixture' }] });
  const listener = net.createServer();
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const secret = crypto.randomBytes(48).toString('base64url');
  // A aplicação escuta somente no processo de teste, usando armazenamento próprio.
  // Nenhuma integração externa é necessária para estes testes de busca.
  const script = `global.fetch=async()=>{throw new Error('Rede externa desativada no teste')};require(${JSON.stringify(path.join(root, 'server-simple.js'))});`;
  const child = spawn(process.execPath, ['-e', script], {
    cwd: root, env: { ...process.env, PORT: String(port), STORAGE_ROOT: runtime, SECRET_KEY: secret, TZ: 'UTC', CHAT_INTERNO_AI_EVAL: 'false', VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '' }, stdio: 'ignore'
  });
  t.after(async () => {
    child.kill();
    if (child.exitCode === null) await new Promise(resolve => child.once('exit', resolve));
    const relative = path.relative(os.tmpdir(), runtime);
    assert.ok(relative.startsWith('chatinterno-message-search-') && !relative.includes(path.sep));
    fs.rmSync(runtime, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    assert.equal(child.exitCode, null, 'servidor de fixture deve continuar ativo');
    try { if ((await fetch(base + '/health')).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready);
  async function request(endpoint, userId = 2) {
    const headers = userId ? { Authorization: `Bearer ${jwt.sign({ id: userId, auth_version: 0 }, secret, { expiresIn: '5m' })}` } : {};
    const response = await fetch(base + endpoint, { headers });
    return { status: response.status, body: await response.json() };
  }
  const search = (params = {}, user = 2) => request('/api/busca-global?' + new URLSearchParams(params), user);
  const ids = result => result.body.resultados.map(item => item.id);
  const scoped = { tipoChat: 'grupo', chatId: '101' };
  const beforeReads = fs.readFileSync(path.join(data, 'mensagens.json'));

  await t.test('mais de 80 ocorrências são paginadas com contagem completa e ordem estável', async () => {
    const pages = [];
    for (let pagina = 1; pagina <= 6; pagina++) {
      const result = await search({ ...scoped, q: 'paginacao', pagina: String(pagina), por_pagina: '40' });
      assert.equal(result.status, 200);
      assert.equal(result.body.total, 205);
      assert.equal(result.body.pagina, pagina);
      assert.equal(result.body.por_pagina, 40);
      assert.equal(result.body.total_paginas, 6);
      assert.equal(result.body.hasMore, pagina < 6);
      assert.equal(result.body.timezone, 'America/Sao_Paulo');
      pages.push(...ids(result));
    }
    assert.equal(new Set(pages).size, 205);
    assert.deepEqual(pages, bulk.map(item => item.id).sort((a, b) => b - a));
    const legacy = await search({ q: 'paginacao' });
    assert.equal(legacy.body.resultados.length, 80);
    assert.equal(legacy.body.total, 205);
    const beyond = await search({ q: 'paginacao', pagina: '100', por_pagina: '40' });
    assert.equal(beyond.status, 200);
    assert.equal(beyond.body.total, 205);
    assert.deepEqual(ids(beyond), []);
  });

  await t.test('termos parciais, acentos, nomes de arquivo e remetentes são pesquisáveis', async () => {
    for (const q of ['biol analise', 'ANÁLISE BIOLÓGICO', 'ana\u0301lise biolo\u0301gico']) {
      const result = await search({ ...scoped, q, senderId: '4' });
      assert.equal(result.status, 200);
      assert.deepEqual(ids(result), [10]);
    }
    assert.deepEqual(ids(await search({ ...scoped, q: 'relat nasc', filesOnly: 'true' })), [11]);
    assert.equal((await search({ ...scoped, q: 'joao pagin' })).body.total, 205);
    assert.deepEqual(ids(await search({ ...scoped, q: 'biolog', senderId: '2' })), [12]);
  });

  await t.test('datas de Brasília incluem o dia final completo e excluem fronteiras externas', async () => {
    const result = await search({ ...scoped, q: 'fronteira', data_inicio: '2026-12-19', data_fim: '2026-12-19' });
    assert.equal(result.status, 200);
    assert.deepEqual(ids(result), [32, 31]);
    const legacy = await search({ ...scoped, q: 'fronteira', from: '2026-12-19T03:00:00.000Z', to: '2026-12-20T03:00:00.000Z' });
    assert.equal(legacy.status, 200);
    assert.deepEqual(ids(legacy), [32, 31]);
  });

  await t.test('parâmetros inválidos não removem filtros silenciosamente', async () => {
    const invalid = [
      { pagina: '0' }, { pagina: '-1' }, { pagina: '1.5' }, { pagina: '9007199254740993' },
      { por_pagina: '0' }, { por_pagina: '81' }, { por_pagina: 'abc' },
      { senderId: '-1' }, { senderId: '2x' }, { filesOnly: 'yes' },
      { data_inicio: '2026-02-30' }, { data_fim: '2026-13-01' },
      { data_inicio: '2026-12-20', data_fim: '2026-12-19' },
      { from: 'not-a-date' }, { from: '2026-02-30T03:00:00Z' },
      { from: '2026-12-20T03:00:00Z', to: '2026-12-19T03:00:00Z' },
      { data_inicio: '2026-12-19', from: '2026-12-19T03:00:00Z' },
      { tipoChat: 'grupo' }, { chatId: '101' }, { tipoChat: 'admin', chatId: '101' },
      { tipoChat: 'grupo', chatId: '101x' }, { q: 'a' }, { q: 'x'.repeat(201) }
    ];
    for (const filters of invalid) assert.equal((await search({ q: 'paginacao', ...filters })).status, 400, JSON.stringify(filters));
    for (const query of ['q=paginacao&q=outro', 'q[x]=paginacao', 'q=paginacao&chatId=101&chatId=102&tipoChat=grupo', 'q=paginacao&senderId[]=2']) {
      assert.equal((await request('/api/busca-global?' + query)).status, 400, query);
    }
  });

  await t.test('escopos e contagens não atravessam permissões nem habilitam bypass de administrador', async () => {
    assert.equal((await search({ q: 'paginacao' }, null)).status, 401);
    assert.equal((await search({ ...scoped, q: 'paginacao' }, 3)).status, 403);
    assert.equal((await search({ ...scoped, q: 'paginacao' }, 1)).status, 403);
    assert.equal((await search({ tipoChat: 'privado', chatId: '2', q: 'SenhaHistorica' }, 4)).status, 200);
    assert.deepEqual(ids(await search({ tipoChat: 'privado', chatId: '2', q: 'SenhaHistorica' }, 4)), []);
    const hidden = await search({ q: 'paginacao' }, 3);
    assert.equal(hidden.body.total, 0);
    assert.deepEqual(ids(hidden), []);
    assert.deepEqual(ids(await search({ tipoChat: 'privado', chatId: '3', q: 'biolog' })), [27]);
  });

  await t.test('respostas cruzadas e mensagens apagadas não expõem conteúdo por inferência', async () => {
    for (const q of ['UltraSegredoCanal', 'SenhaHistoricaAlpha', 'RemovidoAlpha', 'RemovidoBeta', 'RemovidoArquivo']) {
      const result = await search({ q });
      assert.equal(result.status, 200);
      assert.equal(result.body.total, 0, q);
      assert.deepEqual(ids(result), [], q);
    }
  });

  await t.test('mensagem antiga abre no contexto e alvo ausente não cai nas mais recentes', async () => {
    const latest = await request('/api/mensagens/grupo/101?limit=50');
    assert.ok(!latest.body.mensagens.some(item => item.id === 35));
    const around = await request('/api/mensagens/grupo/101?limit=50&around=35');
    assert.equal(around.status, 200);
    assert.ok(around.body.mensagens.some(item => item.id === 35));
    assert.equal(around.body.hasNewer, true);
    for (const target of ['999999', '20', '27']) assert.equal((await request('/api/mensagens/grupo/101?limit=50&around=' + target)).status, 404);
    for (const target of ['abc', '0', '-1', '1.5', '']) assert.equal((await request('/api/mensagens/grupo/101?limit=50&around=' + target)).status, 400);
    assert.equal((await request('/api/mensagens/privadas/3?limit=50&around=10')).status, 404);
    assert.equal((await request('/api/mensagens/privadas/3?limit=50&around=abc')).status, 400);
  });

  await t.test('abrir o contexto não revela prévia de resposta cruzada nem apagada', async () => {
    for (const target of [21, 25]) {
      const result = await request('/api/mensagens/grupo/101?limit=50&around=' + target);
      assert.equal(result.status, 200);
      assert.equal(result.body.mensagens.find(item => item.id === target).reply_preview, null);
      assert.ok(!JSON.stringify(result.body).includes('UltraSegredoCanal'));
    }
    const privateContext = await request('/api/mensagens/privadas/3?limit=50&around=23');
    assert.equal(privateContext.status, 200);
    assert.equal(privateContext.body.mensagens.find(item => item.id === 23).reply_preview, null);
    assert.ok(!JSON.stringify(privateContext.body).includes('SenhaHistoricaAlpha'));
    const valid = await request('/api/mensagens/grupo/101?limit=50&around=12');
    assert.equal(valid.body.mensagens.find(item => item.id === 12).reply_preview.id, 10);
  });

  await t.test('pesquisar não grava nem marca o histórico como lido', async () => {
    assert.deepEqual(fs.readFileSync(path.join(data, 'mensagens.json')), beforeReads);
    const persisted = JSON.parse(fs.readFileSync(path.join(data, 'mensagens.json'), 'utf8'));
    assert.ok(persisted.every(item => item.leituras_grupo.length === 0));
  });
});
