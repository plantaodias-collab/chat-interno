const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { JsonPersistence } = require('../json-persistence');

const root = path.resolve(__dirname, '..');
const runtime = fs.mkdtempSync(path.join(os.tmpdir(), 'chatinterno-integrity-tests-'));
process.env.SECRET_KEY = crypto.randomBytes(48).toString('base64url');
process.env.CHAT_INTERNO_AI_EVAL = 'true';
process.env.STORAGE_ROOT = runtime;
fs.mkdirSync(path.join(runtime, 'data'));
const indexFixture = { titulo: 'teste', url: 'https://www.tjsc.jus.br/', trechos: [{ id: 1, texto: 'teste' }] };
fs.writeFileSync(path.join(runtime, 'data', 'codigo-normas-extrajudicial-tjsc-2026.json'), JSON.stringify(indexFixture));
const app = require('../server-simple');

function safeRemove(directory) {
  const resolved = path.resolve(directory);
  assert.ok(resolved.startsWith(path.resolve(os.tmpdir()) + path.sep));
  assert.ok(resolved.startsWith(runtime + path.sep) || resolved === runtime);
  fs.rmSync(resolved, { recursive: true, force: true });
}

function content(name = 'mensagens.json') {
  return JSON.parse(fs.readFileSync(path.join(app.DATA_DIR, name), 'utf8'));
}

function setMessages(label) {
  app.db.mensagens = [{ id: 1, conteudo: label }];
  app.db.saveFile('mensagens.json', app.db.mensagens);
}

async function delayClosedWrite(t, name) {
  const open = fs.promises.open;
  let started;
  let release;
  const ready = new Promise(resolve => { started = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  let intercepted = false;
  t.mock.method(fs.promises, 'open', async function (file, ...args) {
    const handle = await open.call(this, file, ...args);
    if (intercepted || !String(file).includes(name + '.tmp-')) return handle;
    intercepted = true;
    return {
      writeFile: (...values) => handle.writeFile(...values),
      sync: () => handle.sync(),
      close: async () => { await handle.close(); started(); await gate; }
    };
  });
  return { ready, release };
}

function fixtureBackup() {
  return app.createBackup({ nome: 'integridade', criadoPor: 'teste', espaco: { disponivel: true, livre_bytes: 1024 ** 3 } });
}

test.beforeEach(() => {
  app.db.invalidatePendingWrites();
  for (const directory of [app.DATA_DIR, app.UPLOAD_DIR, app.BACKUP_DIR]) {
    safeRemove(directory);
    fs.mkdirSync(directory, { recursive: true });
  }
  fs.writeFileSync(path.join(app.DATA_DIR, 'codigo-normas-extrajudicial-tjsc-2026.json'), JSON.stringify(indexFixture));
  app.db.reload();
});

test.after(() => {
  app.db.invalidatePendingWrites();
  safeRemove(runtime);
});

test('inicialização preserva JSON ilegível e não cria coleções ausentes antes de validar o conjunto', t => {
  const isolated = fs.mkdtempSync(path.join(runtime, 'startup-'));
  const data = path.join(isolated, 'data');
  fs.mkdirSync(data);
  const original = Buffer.from('[{"conteudo":"conteudo confidencial"}');
  fs.writeFileSync(path.join(data, 'mensagens.json'), original);
  const result = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(path.join(root, 'server-simple.js'))})`], {
    cwd: root, env: { ...process.env, STORAGE_ROOT: isolated }, encoding: 'utf8', timeout: 15000
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /DATA_INTEGRITY_ERROR|Dados preservados/);
  assert.doesNotMatch(result.stderr, /conteudo confidencial/);
  assert.deepEqual(fs.readFileSync(path.join(data, 'mensagens.json')), original);
  assert.deepEqual(fs.readdirSync(data), ['mensagens.json']);
});

test('coleções legadas preservam campos e validam o tipo de topo esperado', () => {
  const persistence = new JsonPersistence(app.DATA_DIR);
  const legacy = [{ id: 1, campo_legado: { ignoradoPeloModelo: true } }];
  fs.writeFileSync(path.join(app.DATA_DIR, 'legacy.json'), JSON.stringify(legacy));
  assert.deepEqual(persistence.read('legacy.json', []).value, legacy);
  fs.writeFileSync(path.join(app.DATA_DIR, 'preferences.json'), '{"legado":true}');
  assert.deepEqual(persistence.read('preferences.json', {}).value, { legado: true });
  for (const invalid of ['null', '{}', 'true', '"texto"']) {
    fs.writeFileSync(path.join(app.DATA_DIR, 'wrong.json'), invalid);
    assert.throws(() => new JsonPersistence(app.DATA_DIR).read('wrong.json', []), { code: 'DATA_INTEGRITY_ERROR' });
    assert.equal(fs.readFileSync(path.join(app.DATA_DIR, 'wrong.json'), 'utf8'), invalid);
  }
  fs.writeFileSync(path.join(app.DATA_DIR, 'wrong-object.json'), '[]');
  assert.throws(() => new JsonPersistence(app.DATA_DIR).read('wrong-object.json', {}), { code: 'DATA_INTEGRITY_ERROR' });
});

test('falhas de acesso e caminho de diretório bloqueiam escrita sem expor conteúdo', t => {
  const read = fs.readFileSync;
  const file = path.join(app.DATA_DIR, 'usuarios.json');
  const original = read(file);
  t.mock.method(fs, 'readFileSync', (name, ...args) => {
    if (name === file) throw Object.assign(new Error('conteudo confidencial'), { code: 'EACCES' });
    return read(name, ...args);
  });
  const persistence = new JsonPersistence(app.DATA_DIR);
  assert.throws(() => persistence.read('usuarios.json', []), error => {
    assert.equal(error.code, 'DATA_INTEGRITY_ERROR');
    assert.doesNotMatch(error.message, /conteudo confidencial/);
    return true;
  });
  assert.throws(() => persistence.writeSync('mensagens.json', []), { code: 'DATA_INTEGRITY_ERROR' });
  t.mock.restoreAll();
  assert.deepEqual(fs.readFileSync(file), original);
  fs.mkdirSync(path.join(app.DATA_DIR, 'directory.json'));
  assert.throws(() => new JsonPersistence(app.DATA_DIR).read('directory.json', []), { code: 'DATA_INTEGRITY_ERROR' });
});

test('reload inválido conserva estado em memória, bloqueia gravações e recupera após correção', () => {
  setMessages('estado anterior');
  const previous = app.db.mensagens;
  const file = path.join(app.DATA_DIR, 'mensagens.json');
  fs.writeFileSync(file, '{"quebrado":');
  fs.unlinkSync(path.join(app.DATA_DIR, 'grupos.json'));
  assert.throws(() => app.db.reload(), { code: 'DATA_INTEGRITY_ERROR' });
  assert.equal(app.db.mensagens, previous);
  assert.equal(fs.existsSync(path.join(app.DATA_DIR, 'grupos.json')), false);
  assert.throws(() => app.db.save(), { code: 'DATA_INTEGRITY_ERROR' });
  assert.throws(() => app.db.flush(), { code: 'DATA_INTEGRITY_ERROR' });
  assert.equal(fs.readFileSync(file, 'utf8'), '{"quebrado":');
  fs.writeFileSync(file, JSON.stringify([{ id: 2, conteudo: 'recuperado', campoLegado: 1 }]));
  app.db.reload();
  assert.equal(app.db.mensagens[0].conteudo, 'recuperado');
  app.db.flush();
  assert.equal(content()[0].campoLegado, 1);
});

for (const operation of ['saveFile', 'flush', 'reload', 'restore']) {
  test(`gravação assíncrona antiga não substitui o estado após ${operation}`, async t => {
    setMessages('backup');
    const backup = operation === 'restore' ? fixtureBackup() : null;
    const gate = await delayClosedWrite(t, 'mensagens.json');
    const oldWrite = app.db.saveFileAsync('mensagens.json', [{ id: 1, conteudo: 'obsoleto' }]);
    await gate.ready;
    if (operation === 'saveFile') setMessages('novo');
    if (operation === 'flush') { app.db.mensagens = [{ id: 1, conteudo: 'novo' }]; app.db.flush(); }
    if (operation === 'reload') { fs.writeFileSync(path.join(app.DATA_DIR, 'mensagens.json'), JSON.stringify([{ id: 1, conteudo: 'novo' }])); app.db.reload(); }
    if (operation === 'restore') { setMessages('antes da restauração'); app.restoreBackup(backup.id); }
    gate.release();
    assert.equal(await oldWrite, false);
    assert.equal(content()[0].conteudo, operation === 'restore' ? 'backup' : 'novo');
    assert.equal(fs.readdirSync(app.DATA_DIR).some(name => name.includes('.tmp-')), false);
  });
}

test('erro na substituição atômica preserva arquivo anterior e limpa temporário', t => {
  setMessages('preservado');
  const file = path.join(app.DATA_DIR, 'mensagens.json');
  const previous = fs.readFileSync(file);
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (source, destination) => {
    if (destination === file) throw Object.assign(new Error('Disco indisponível'), { code: 'ENOSPC' });
    return rename(source, destination);
  });
  assert.throws(() => app.db.saveFile('mensagens.json', [{ id: 1, conteudo: 'novo' }]), { code: 'ENOSPC' });
  assert.deepEqual(fs.readFileSync(file), previous);
  assert.equal(fs.readdirSync(app.DATA_DIR).some(name => name.includes('.tmp-')), false);
});

test('flush com erro aborta backups e snapshot antes de publicar sucesso', t => {
  setMessages('preservado');
  const original = fs.readFileSync(path.join(app.DATA_DIR, 'mensagens.json'));
  const write = app.db.saveFile.bind(app.db);
  t.mock.method(app.db, 'saveFile', (name, ...args) => {
    if (name === 'mensagens.json') throw Object.assign(new Error('Disco cheio'), { code: 'ENOSPC' });
    return write(name, ...args);
  });
  assert.throws(() => fixtureBackup(), { code: 'ENOSPC' });
  let captured = false;
  assert.throws(() => app.db.capturarSnapshotExterno(() => { captured = true; }), { code: 'ENOSPC' });
  assert.equal(captured, false);
  assert.equal(app.db._externalSnapshotInProgress, false);
  assert.deepEqual(fs.readdirSync(app.BACKUP_DIR), []);
  assert.deepEqual(fs.readFileSync(path.join(app.DATA_DIR, 'mensagens.json')), original);
});

test('lote pendente respeita uma gravação direta de coleção ainda não iniciada', async t => {
  setMessages('estado antigo');
  const gate = await delayClosedWrite(t, 'usuarios.json');
  const batch = app.db._runScheduledSave();
  await gate.ready;
  setMessages('estado substituído por uma rota');
  gate.release();
  await batch;
  assert.equal(content()[0].conteudo, 'estado substituído por uma rota');
});

test('gravações assíncronas concorrentes preservam a revisão mais recente', async t => {
  setMessages('estado inicial');
  const gate = await delayClosedWrite(t, 'mensagens.json');
  const old = app.db.saveFileAsync('mensagens.json', [{ id: 1, conteudo: 'antigo' }]);
  await gate.ready;
  assert.equal(await app.db.saveFileAsync('mensagens.json', [{ id: 1, conteudo: 'recente' }]), true);
  gate.release();
  assert.equal(await old, false);
  assert.equal(content()[0].conteudo, 'recente');
});

test('reload inválido durante lote bloqueia o restante e mantém os bytes ilegíveis', async t => {
  setMessages('estado inicial');
  const gate = await delayClosedWrite(t, 'usuarios.json');
  const batch = app.db._runScheduledSave();
  await gate.ready;
  const file = path.join(app.DATA_DIR, 'mensagens.json');
  fs.writeFileSync(file, '[incompleto');
  assert.throws(() => app.db.reload(), { code: 'DATA_INTEGRITY_ERROR' });
  gate.release();
  await batch;
  assert.equal(fs.readFileSync(file, 'utf8'), '[incompleto');
  assert.equal(app.db._saveTimer, null);
});

test('backup com tipo de coleção inválido aborta antes de trocar diretórios', t => {
  setMessages('backup');
  const backup = fixtureBackup();
  setMessages('estado atual');
  const location = path.join(app.BACKUP_DIR, backup.id);
  const wrong = Buffer.from('{}');
  fs.writeFileSync(path.join(location, 'data', 'mensagens.json'), wrong);
  const manifestPath = path.join(location, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entry = manifest.files.find(file => file.caminho === 'data/mensagens.json');
  entry.tamanho_bytes = wrong.length;
  entry.sha256 = crypto.createHash('sha256').update(wrong).digest('hex');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const rename = fs.renameSync;
  let movedData = false;
  t.mock.method(fs, 'renameSync', (source, destination) => {
    if (source === app.DATA_DIR) movedData = true;
    return rename(source, destination);
  });
  assert.throws(() => app.restoreBackup(backup.id), /formato inválido/);
  assert.equal(movedData, false);
  assert.equal(content()[0].conteudo, 'estado atual');
  assert.equal(app.db.mensagens[0].conteudo, 'estado atual');
});

test('encerramento retorna erro quando a persistência final falha', () => {
  const isolated = fs.mkdtempSync(path.join(runtime, 'shutdown-'));
  const script = `
    global.fetch = async () => { throw new Error('Rede desativada'); };
    const app = require(${JSON.stringify(path.join(root, 'server-simple.js'))});
    app.db.saveFile = () => { throw Object.assign(new Error('Falha simulada'), { code: 'ENOSPC' }); };
    process.emit('SIGTERM');
  `;
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: root, env: { ...process.env, STORAGE_ROOT: isolated, PORT: '0', CHAT_INTERNO_AI_EVAL: 'false' },
    encoding: 'utf8', timeout: 15000
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Erro no flush de encerramento: ENOSPC/);
});
