const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'app.js'), 'utf8');

function functions(names) {
  return names.map(name => {
    const match = source.match(new RegExp(`^(?:async )?function ${name}\\([\\s\\S]*?^}`, 'm'));
    assert.ok(match, `Função ${name} deve existir`);
    return match[0];
  }).join('\n');
}

function makeDraftHarness() {
  const values = new Map([['chatinterno.messageDrafts', JSON.stringify({ 'privado-9': 'Texto antigo de autor desconhecido' })]]);
  const accesses = [];
  let failure = false;
  const localStorage = {
    getItem(key) { accesses.push(['get', key]); return values.get(key) ?? null; },
    setItem(key, value) { if (failure) throw new Error('QuotaExceededError'); accesses.push(['set', key]); values.set(key, String(value)); },
    removeItem(key) { if (failure) throw new Error('QuotaExceededError'); accesses.push(['remove', key]); values.delete(key); }
  };
  const context = vm.createContext({ localStorage, console, setTimeout, clearTimeout, Map, Set });
  vm.runInContext(`let usuarioAtual = {id:1}; let sessaoAtiva = true; const DRAFTS_KEY = 'chatinterno.messageDrafts.v2'; const draftVolatileValues = new Map();`, context);
  return { context, values, accesses, setFailure(value) { failure = value; }, run(code) { return vm.runInContext(code, context); } };
}

const draftFunctions = ['getDraftStorageKey', 'getDraftForKey', 'setDraftForKey'];

test('rascunhos da mesma conversa pertencem a uma única conta, e o legado nunca é atribuído automaticamente', () => {
  const h = makeDraftHarness();
  vm.runInContext(functions(draftFunctions), h.context);
  const legacy = h.values.get('chatinterno.messageDrafts');
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  h.run("setDraftForKey('privado-9', 'Primeira conta'); setDraftForKey('grupo-9', 'Grupo da primeira conta');");
  h.run('usuarioAtual = {id:2}');
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  assert.equal(h.run("getDraftForKey('grupo-9')"), '');
  h.run("setDraftForKey('privado-9', 'Segunda conta')");
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Segunda conta');
  h.run("setDraftForKey('privado-9', '')");
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  h.run('usuarioAtual = {id:1}');
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Primeira conta');
  assert.equal(h.run("getDraftForKey('grupo-9')"), 'Grupo da primeira conta');
  assert.equal(h.values.get('chatinterno.messageDrafts'), legacy);
  assert.ok(h.accesses.every(([, key]) => key !== 'chatinterno.messageDrafts'));
});

test('gravação indisponível preserva o texto na sessão e não ressuscita rascunho removido', () => {
  const h = makeDraftHarness();
  vm.runInContext(functions(draftFunctions), h.context);
  h.run("setDraftForKey('privado-9', 'Texto persistido')");
  h.setFailure(true);
  assert.equal(h.run("setDraftForKey('privado-9', 'Continuação ainda sem disco')"), false);
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Continuação ainda sem disco');
  h.run('usuarioAtual = {id:2}');
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  h.run('usuarioAtual = {id:1}');
  assert.equal(h.run("setDraftForKey('privado-9', '')"), false);
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  h.setFailure(false);
  assert.equal(h.run("setDraftForKey('privado-9', 'Novo texto')"), true);
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Novo texto');
  assert.equal(h.values.get(h.run("getDraftStorageKey('privado-9')")), 'Novo texto');
});

test('sem conta identificada não há leitura nem gravação de rascunho de outra conta', () => {
  const h = makeDraftHarness();
  vm.runInContext(functions(draftFunctions), h.context);
  h.run("setDraftForKey('privado-9', 'Rascunho pessoal')");
  h.run('usuarioAtual = null; sessaoAtiva = false');
  const before = h.accesses.length;
  assert.equal(h.run("getDraftStorageKey('privado-9')"), null);
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  assert.equal(h.run("setDraftForKey('privado-9', 'Texto sem conta')"), false);
  assert.equal(h.accesses.length, before);
  h.run('usuarioAtual = {id:1}; sessaoAtiva = true');
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Rascunho pessoal');
});

function makeComposerHarness() {
  const h = makeDraftHarness();
  const input = { value: '', focus() {} };
  const notifications = [];
  Object.assign(h.context, {
    document: {
      getElementById: id => ({
        messageInput: input,
        scheduleDateTimeInput: { value: new Date(Date.now() + 3600000).toISOString() },
        schedulePanel: { classList: { add() {} } }
      })[id],
      querySelectorAll: () => []
    },
    autoResizeComposer: () => {}, atualizarBarraContexto: () => {},
    mostrarNotificacao: message => notifications.push(message),
    authHeaders: extra => extra
  });
  h.run("let tipoChat='privado', chatIdAtual=9, editingMessageId=null, activeReplyMessageId=null; function getCurrentChatKey() { return tipoChat && chatIdAtual ? tipoChat+'-'+chatIdAtual : null; }");
  h.run(functions([...draftFunctions, 'atualizarIndicadoresRascunho', 'salvarRascunhoAtual', 'restaurarRascunhoAtual', 'limparRascunhoAtual', 'limparContextoMensagem']));
  return { ...h, input, notifications };
}

test('texto de edição e cancelamento de resposta não substituem o rascunho da conversa', () => {
  const h = makeComposerHarness();
  h.input.value = 'Meu rascunho independente';
  h.run('salvarRascunhoAtual(); editingMessageId=42;');
  h.input.value = 'Editando mensagem já enviada';
  h.run('salvarRascunhoAtual()');
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Meu rascunho independente');
  h.run('limparContextoMensagem()');
  assert.equal(h.input.value, 'Meu rascunho independente');
  h.run('activeReplyMessageId=71; limparContextoMensagem()');
  assert.equal(h.input.value, 'Meu rascunho independente');
  h.run('chatIdAtual=10; restaurarRascunhoAtual()');
  assert.equal(h.input.value, '');
  h.input.value = 'Outro contato';
  h.run('salvarRascunhoAtual(); chatIdAtual=9; restaurarRascunhoAtual()');
  assert.equal(h.input.value, 'Meu rascunho independente');
  h.run('limparRascunhoAtual()');
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  assert.equal(h.run("getDraftForKey('privado-10')"), 'Outro contato');
});

test('agendamento concluído depois de trocar de conversa não limpa texto do novo contato', async () => {
  const h = makeComposerHarness();
  let resolve, requested;
  h.context.fetch = (url, options) => new Promise(done => { requested = { url, body: JSON.parse(options.body) }; resolve = done; });
  h.run(functions(['agendarMensagemAtual']));
  h.input.value = 'Mensagem a agendar';
  const pending = h.run('agendarMensagemAtual()');
  assert.equal(requested.url, '/api/conversas/privado/9/agendar');
  assert.equal(requested.body.conteudo, 'Mensagem a agendar');
  h.run('chatIdAtual=10; restaurarRascunhoAtual()');
  h.input.value = 'Rascunho do novo contato';
  h.run('salvarRascunhoAtual()');
  resolve({ ok: true, json: async () => ({}) });
  await pending;
  assert.equal(h.input.value, 'Rascunho do novo contato');
  assert.equal(h.run("getDraftForKey('privado-9')"), '');
  assert.equal(h.run("getDraftForKey('privado-10')"), 'Rascunho do novo contato');
});

test('agendamento pendente mantém uma alteração mais recente feita na mesma conversa', async () => {
  const h = makeComposerHarness();
  let resolve;
  h.context.fetch = () => new Promise(done => { resolve = done; });
  h.run(functions(['agendarMensagemAtual']));
  h.input.value = 'Primeira mensagem';
  const pending = h.run('agendarMensagemAtual()');
  h.input.value = 'Novo texto enquanto aguardava';
  h.run('salvarRascunhoAtual()');
  resolve({ ok: true, json: async () => ({}) });
  await pending;
  assert.equal(h.input.value, 'Novo texto enquanto aguardava');
  assert.equal(h.run("getDraftForKey('privado-9')"), 'Novo texto enquanto aguardava');
});

test('inserir resposta rápida mantém toda a escrita, inclusive no meio e com quebra de linha', () => {
  const context = vm.createContext({});
  vm.runInContext(functions(['montarInsercaoRespostaRapida']), context);
  const { montarInsercaoRespostaRapida: insert } = context;
  assert.deepEqual(JSON.parse(JSON.stringify(insert('', 'Olá', 0))), { valor: 'Olá', cursor: 3 });
  const end = insert('Bom dia', 'Vou verificar.', 7);
  assert.equal(end.valor, 'Bom dia\nVou verificar.');
  assert.equal(end.cursor, end.valor.length);
  const middle = insert('Início fim', 'Trecho', 7);
  assert.equal(middle.valor, 'Início Trecho\nfim');
  assert.equal(middle.cursor, 'Início Trecho'.length);
  const newline = insert('Já conferi.\n', 'Resolvido.', 12);
  assert.equal(newline.valor, 'Já conferi.\nResolvido.');
  assert.equal(newline.cursor, newline.valor.length);
});

test('atalho e botão usam o mesmo comportamento de inserção, salvam rascunho e não enviam automaticamente', () => {
  const calls = [];
  const input = {
    value: 'Já revisei e encaminhei', selectionStart: 11, selectionEnd: 13,
    focus() { calls.push('focus'); },
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
  };
  const context = vm.createContext({
    sessaoAtiva: true, usuarioAtual: { id: 1 }, tipoChat: 'privado', chatIdAtual: 9, editingMessageId: null,
    document: { getElementById: key => key === 'messageInput' ? input : null },
    fecharTemplatePicker: () => calls.push('close'), autoResizeComposer: () => calls.push('resize'),
    salvarRascunhoAtual: () => calls.push(['save', input.value]), fecharSugestoesMencao: () => calls.push('mentions'),
    emitirDigitando: () => calls.push('typing'), mostrarNotificacao: () => calls.push('notice'),
    enviarMensagem: () => { throw new Error('Inserção não pode enviar a mensagem'); },
    socket: { emit() { throw new Error('Inserção não pode enviar conteúdo'); } }
  });
  vm.runInContext(functions(['montarInsercaoRespostaRapida', 'usarRespostaRapida']), context);
  assert.equal(context.usarRespostaRapida('Vou verificar.'), true);
  assert.equal(input.value.replace('Vou verificar.\n', ''), 'Já revisei e encaminhei');
  assert.ok(calls.some(call => Array.isArray(call) && call[0] === 'save' && call[1] === input.value));
  assert.equal(input.selectionEnd, input.selectionStart);
  const existing = input.value;
  context.editingMessageId = 10;
  assert.equal(context.usarRespostaRapida('Não substituir edição'), false);
  assert.equal(input.value, existing);
  context.editingMessageId = null;
  context.sessaoAtiva = false;
  assert.equal(context.usarRespostaRapida('Não inserir fora da sessão'), false);
  assert.equal(input.value, existing);
});

test('busca de respostas rápidas encontra título e conteúdo com trechos, acentos e termos em qualquer ordem', () => {
  const context = vm.createContext({});
  vm.runInContext(functions(['foldSearchText', 'normalizeSearchText', 'filtrarRespostasRapidas']), context);
  const data = [
    { id: 1, nome: 'Certidão de nascimento', texto: 'Encaminhar ao setor responsável.' },
    { id: 2, nome: 'Certidão de casamento', texto: 'Emissão após conferência.' },
    { id: 3, nome: 'Outros', texto: 'Consulta de ato biolo\u0301gico.' }
  ];
  const ids = value => Array.from(value, item => item.id);
  assert.deepEqual(ids(context.filtrarRespostasRapidas(data, 'NASCIM certidao')), [1]);
  assert.deepEqual(ids(context.filtrarRespostasRapidas(data, 'responsavel CERTIDAO')), [1]);
  assert.deepEqual(ids(context.filtrarRespostasRapidas(data, 'BIOLOGICO')), [3]);
  assert.deepEqual(ids(context.filtrarRespostasRapidas(data, 'emissao conferencia')), [2]);
  assert.deepEqual(ids(context.filtrarRespostasRapidas(data, '')), [1, 2, 3]);
  assert.deepEqual(ids(context.filtrarRespostasRapidas(data, 'certidao inexistente')), []);
});

function makeTemplatesHarness() {
  const requests = [];
  const elements = new Map();
  const makeElement = () => ({
    attrs: {}, textContent: '', children: [], dataset: {}, value: '', disabled: false,
    classList: { contains: () => false, toggle() {}, add() {} },
    setAttribute(name, value) { this.attrs[name] = value; },
    replaceChildren() { this.children = []; },
    append(...children) { this.children.push(...children); },
    appendChild(child) { this.children.push(child); },
    addEventListener(name, listener) { this[name] = listener; },
    set innerHTML(_html) { throw new Error('Texto fornecido por usuário não deve ser tratado como HTML'); }
  });
  const document = {
    getElementById(id) { if (!elements.has(id)) elements.set(id, makeElement()); return elements.get(id); },
    createElement: makeElement,
    querySelectorAll: () => []
  };
  const context = vm.createContext({ document, AbortController, authHeaders: () => ({}), fetch: (url, options) => new Promise(resolve => requests.push({ url, signal: options.signal, resolve })) });
  vm.runInContext(`let usuarioAtual={id:1}, sessaoAtiva=true, templatesCache=[], templatesOwnerId=null, templatesLoadSequence=0, templatesLoadController=null, templatesLoadState='idle', templateSelectedKey=null, templatePickerTrigger=null; const RESPOSTA_RAPIDA_ATALHOS={'1':'Verifico','2':'Detalhes','3':'Resolvido','4':'Encaminho'};`, context);
  vm.runInContext(functions(['foldSearchText', 'normalizeSearchText', 'carregarTemplates', 'invalidarTemplatesSessao', 'listarRespostasRapidas', 'filtrarRespostasRapidas', 'fecharTemplatePicker', 'atualizarTemplatePickerAberto', 'selecionarRespostaRapida', 'renderTemplatePicker']), context);
  return { context, requests, elements, document, run: code => vm.runInContext(code, context), response: data => ({ ok: true, json: async () => data }) };
}

test('resposta atrasada da API de templates não reaparece após sair e entrar com outra conta', async () => {
  const h = makeTemplatesHarness();
  const old = h.context.carregarTemplates();
  h.context.invalidarTemplatesSessao();
  assert.equal(h.requests[0].signal.aborted, true);
  h.run('usuarioAtual={id:2}; sessaoAtiva=true;');
  const current = h.context.carregarTemplates();
  h.requests[1].resolve(h.response([{ id: 2, nome: 'Resposta nova', texto: 'Conteúdo novo' }]));
  assert.equal(await current, true);
  h.requests[0].resolve(h.response([{ id: 1, nome: 'Resposta antiga', texto: 'Conteúdo antigo' }]));
  assert.equal(await old, false);
  const items = h.context.listarRespostasRapidas();
  assert.equal(items.length, 5);
  assert.ok(items.some(item => item.nome === 'Resposta nova'));
  assert.ok(items.every(item => item.nome !== 'Resposta antiga'));
});

test('nomes e texto dos templates são tratados como texto na lista e na prévia', async () => {
  const h = makeTemplatesHarness();
  const pending = h.context.carregarTemplates();
  const maliciousTitle = '<img src=x onerror="alert(1)">';
  const maliciousText = '<script>alert(2)</script>\nConteúdo';
  h.requests[0].resolve(h.response([{ id: 5, nome: maliciousTitle, texto: maliciousText }]));
  assert.equal(await pending, true);
  h.context.renderTemplatePicker();
  const item = h.document.getElementById('templateList').children.find(button => button.dataset.key === 'template-5');
  assert.ok(item);
  assert.equal(item.children[0].textContent, maliciousTitle);
  item.click();
  assert.equal(h.document.getElementById('templatePreviewTitle').textContent, maliciousTitle);
  assert.equal(h.document.getElementById('templatePreview').textContent, maliciousText);
  assert.equal(h.document.getElementById('templateInsert').disabled, false);
});

test('identificadores de template inválidos são descartados antes de renderizar ou apagar', async () => {
  const h = makeTemplatesHarness();
  const pending = h.context.carregarTemplates();
  h.requests[0].resolve(h.response([
    { id: '7', nome: 'Válido', texto: 'Resposta válida' },
    { id: '1);alert(1);//', nome: 'Inválido', texto: 'Não deve aparecer' },
    { id: -1, nome: 'Negativo', texto: 'Não deve aparecer' },
    { id: 8, nome: 'Sem texto' }
  ]));
  assert.equal(await pending, true);
  const team = h.context.listarRespostasRapidas().filter(item => item.key.startsWith('template-'));
  assert.equal(team.length, 1);
  assert.equal(team[0].id, 7);
  assert.equal(team[0].nome, 'Válido');
});
