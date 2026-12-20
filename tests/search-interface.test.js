const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'app.js'), 'utf8');
function functions(names) {
  return names.map(name => {
    const found = source.match(new RegExp(`^function ${name}\\([\\s\\S]*?^}`, 'm'));
    assert.ok(found, `Função pública de interface ${name} deve existir`);
    return found[0];
  }).join('\n');
}
const textFunctions = ['escapeHtml', 'foldSearchText', 'normalizeSearchText', 'destacarTermosBusca'];

test('destaque de vários termos preserva texto, acentos e sobreposições sem interpretar HTML', () => {
  const context = vm.createContext({});
  vm.runInContext(functions(textFunctions), context);
  const mark = text => `<mark class="message-search-hit">${text}</mark>`;
  assert.equal(context.destacarTermosBusca('Análise Biológico', 'biol analise'), `${mark('Análise')} ${mark('Biol')}ógico`);
  assert.equal(context.destacarTermosBusca('Biológico', 'bio biologico'), mark('Biológico'));
  assert.equal(context.destacarTermosBusca('📎 Biolo\u0301gico', 'LOGI'), `📎 Bio${mark('lo\u0301gi')}co`);
  assert.equal(context.destacarTermosBusca('biolo\u0301gico Biológico', 'BIOLÓGICO'), `${mark('biolo\u0301gico')} ${mark('Biológico')}`);
  assert.equal(context.destacarTermosBusca('<script> A & Biológico', 'script biologico'), `&lt;${mark('script')}&gt; A &amp; ${mark('Biológico')}`);
  assert.equal(context.destacarTermosBusca('<img onerror="alert(1)">', ''), '&lt;img onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(context.destacarTermosBusca('A & B', 'amp'), 'A &amp; B');
});

test('horários dos resultados usam Brasília nas fronteiras do dia e não inventam data ausente', () => {
  let formatted = 0;
  const context = vm.createContext({
    Intl: { DateTimeFormat: function (locale, options) {
      assert.equal(options.timeZone, 'America/Sao_Paulo');
      formatted++;
      return new Intl.DateTimeFormat(locale, options);
    } }
  });
  vm.runInContext(functions(['formatSearchMessageTimestamp']), context);
  const before = context.formatSearchMessageTimestamp('2026-12-20T02:59:59.999Z');
  assert.match(before, /19\/12\/2026/);
  assert.match(before, /23:59/);
  const after = context.formatSearchMessageTimestamp('2026-12-20T03:00:00.000Z');
  assert.match(after, /20\/12\/2026/);
  assert.match(after, /00:00/);
  for (const missing of ['data inválida', null, undefined, '']) assert.equal(context.formatSearchMessageTimestamp(missing), 'Sem data');
  assert.equal(formatted, 2, 'Valores ausentes não devem ser formatados como a hora atual');
});

function searchHarness() {
  const timers = new Map();
  let timerId = 0;
  let active = true;
  const requests = [];
  const makeElement = () => ({
    value: '', checked: false, disabled: false, textContent: '', innerHTML: '', scrollTop: 0,
    attrs: {}, classList: { add() {}, remove() {}, contains: () => active },
    setAttribute(name, value) { this.attrs[name] = value; },
    replaceChildren() { this.innerHTML = ''; }, querySelectorAll: () => []
  });
  const names = ['globalSearchModal', 'globalSearchInput', 'globalSearchScope', 'globalSearchSender', 'globalSearchFrom', 'globalSearchTo', 'globalSearchFiles', 'globalSearchResults', 'globalSearchStatus', 'globalSearchError', 'globalSearchErrorText', 'globalSearchPrevious', 'globalSearchNext', 'globalSearchPage', 'globalSearchFilterCount'];
  const elements = Object.fromEntries(names.map(name => [name, makeElement()]));
  elements.globalSearchScope.value = 'todas';
  const context = vm.createContext({
    document: { getElementById: id => elements[id] }, navigator: { onLine: true },
    AbortController, URLSearchParams, authHeaders: () => ({}),
    setTimeout: callback => { timers.set(++timerId, callback); return timerId; },
    clearTimeout: id => timers.delete(id),
    fetch: (url, options) => new Promise(resolve => requests.push({ url, resolve, signal: options.signal }))
  });
  vm.runInContext(`let globalSearchTimer=null, globalSearchController=null, globalSearchSequence=0, globalSearchPage=1, globalSearchTotalPages=0, globalSearchConversation=null, globalSearchOpeningResult=false, currentChatLoadSeq=0; let usuarioAtual={id:2};`, context);
  vm.runInContext(functions([...textFunctions, 'formatSearchMessageTimestamp', 'cancelarRequisicaoBuscaGlobal', 'atualizarControlesBuscaGlobal', 'executarBuscaGlobal']), context);
  const start = () => { const [id, callback] = timers.entries().next().value; timers.delete(id); return callback(); };
  const response = title => ({ ok: true, json: async () => ({ resultados: [{ id: 10, chatId: 3, tipoChat: 'privado', chatNome: title, usuario_nome: 'Pessoa', conteudo: '<b>conteúdo</b>', criado_em: '2026-12-19' }], total: 1, pagina: 1, total_paginas: 1 }) });
  return { context, elements, requests, start, response, close: () => { active = false; context.cancelarRequisicaoBuscaGlobal(); } };
}

test('uma resposta atrasada não substitui os resultados de uma consulta nova', async () => {
  const harness = searchHarness();
  harness.context.executarBuscaGlobal('antiga');
  const oldSearch = harness.start();
  harness.context.executarBuscaGlobal('nova');
  assert.equal(harness.requests[0].signal.aborted, true);
  const newSearch = harness.start();
  harness.requests[1].resolve(harness.response('Resultado novo'));
  await newSearch;
  const rendered = harness.elements.globalSearchResults.innerHTML;
  assert.match(rendered, /Resultado novo/);
  assert.match(rendered, /&lt;b&gt;conteúdo&lt;\/b&gt;/);
  harness.requests[0].resolve(harness.response('Resultado obsoleto'));
  await oldSearch;
  assert.equal(harness.elements.globalSearchResults.innerHTML, rendered);
  assert.equal(harness.elements.globalSearchResults.attrs['aria-busy'], 'false');
});

test('fechar a pesquisa ou trocar de conta impede resposta pendente de renderizar dados', async () => {
  for (const operation of ['close', 'account']) {
    const harness = searchHarness();
    harness.context.executarBuscaGlobal('consulta');
    const pending = harness.start();
    if (operation === 'close') harness.close();
    else vm.runInContext('usuarioAtual={id:3}', harness.context);
    harness.requests[0].resolve(harness.response('Dado da conta anterior'));
    await pending;
    assert.equal(harness.elements.globalSearchResults.innerHTML, '');
    if (operation === 'close') assert.equal(harness.requests[0].signal.aborted, true);
  }
});

test('redução de 41 para 40 resultados retorna da página 2 para 1 sem faixa inválida', async () => {
  const harness = searchHarness();
  harness.elements.globalSearchInput.value = 'consulta';
  const matches = Array.from({ length: 40 }, (_, index) => ({ id: index + 1, chatId: 3, tipoChat: 'privado', chatNome: 'Conversa', usuario_nome: 'Pessoa', conteudo: 'consulta', criado_em: '2026-12-19' }));
  const resolvePage = (index, total, pagina, resultados) => harness.requests[index].resolve({ ok: true, json: async () => ({ resultados, total, pagina, total_paginas: Math.ceil(total / 40) }) });
  harness.context.executarBuscaGlobal('consulta', 1, true);
  const first = harness.start();
  resolvePage(0, 41, 1, matches);
  await first;
  assert.equal(harness.elements.globalSearchNext.disabled, false);
  harness.context.executarBuscaGlobal('consulta', 2, true);
  const second = harness.start();
  resolvePage(1, 40, 2, []);
  await second;
  const adjusted = harness.start();
  resolvePage(2, 40, 1, matches);
  await adjusted;
  assert.deepEqual(harness.requests.map(item => new URL(item.url, 'http://fixture.test').searchParams.get('pagina')), ['1', '2', '1']);
  assert.equal(harness.elements.globalSearchStatus.textContent, '1–40 de 40 mensagens encontradas');
  assert.equal(harness.elements.globalSearchResults.attrs['aria-busy'], 'false');
  assert.equal(harness.elements.globalSearchPrevious.disabled, true);
  assert.equal(harness.elements.globalSearchNext.disabled, true);
});

test('cancelar a busca invalida uma abertura de contexto ainda pendente', () => {
  const harness = searchHarness();
  vm.runInContext('globalSearchOpeningResult=true; currentChatLoadSeq=10;', harness.context);
  harness.context.cancelarRequisicaoBuscaGlobal();
  assert.equal(vm.runInContext('currentChatLoadSeq', harness.context), 11);
  assert.equal(vm.runInContext('globalSearchOpeningResult', harness.context), false);
});
