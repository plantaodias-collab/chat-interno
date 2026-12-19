const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const net = require('node:net');
const { spawn } = require('node:child_process');
const jwt = require('jsonwebtoken');
const pdfParse = require('pdf-parse');
const fixtures = require('./fixtures/admin-search-data');

test('busca e exportação administrativas respeitam datas de Brasília, histórico e permissões', async t => {
  const root = path.resolve(__dirname, '..');
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-admin-search-'));
  const dataDir = path.join(storage, 'data'); fs.mkdirSync(dataDir);
  const messages = [...fixtures['mensagens.json'], ...Array.from({length:12249}, (_, i) => ({
    id:100+i, usuario_id:1, usuario_destino_id:3, tipo:'texto',
    conteudo:i===1 ? '=teste "aspas";\nsegunda linha' : `Mensagem extensa ${i}`,
    criado_em:new Date(Date.UTC(2026, 10, 22, 3, 0, i)).toISOString()
  }))];
  for (const [name, value] of Object.entries({...fixtures,'mensagens.json':messages})) fs.writeFileSync(path.join(dataDir,name),JSON.stringify(value));
  const portServer = net.createServer();
  await new Promise(resolve=>portServer.listen(0,'127.0.0.1',resolve));
  const port = portServer.address().port;
  await new Promise(resolve=>portServer.close(resolve));
  const secret = crypto.randomBytes(48).toString('base64url');
  const child = spawn(process.execPath,['server-simple.js'],{cwd:root,env:{...process.env,PORT:String(port),STORAGE_ROOT:storage,SECRET_KEY:secret,TZ:'UTC',CHAT_INTERNO_AI_EVAL:'false'},stdio:'ignore'});
  t.after(async()=>{
    child.kill();
    if(child.exitCode===null) await new Promise(resolve=>child.once('exit',resolve));
    fs.rmSync(storage,{recursive:true,force:true});
  });
  const base=`http://127.0.0.1:${port}`;
  let ready=false;
  for(let i=0;i<100;i++){
    if(child.exitCode!==null) throw new Error('Servidor de teste encerrou');
    try{if((await fetch(`${base}/health`)).ok){ready=true;break;}}catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready,'Servidor deve iniciar');
  async function request(endpoint,userId=1){
    const headers=userId ? {Authorization:`Bearer ${jwt.sign({id:userId,auth_version:0},secret,{expiresIn:'5m'})}`} : {};
    const response=await fetch(base+endpoint,{headers});
    return {status:response.status,body:await response.json()};
  }
  const range='data_inicio=2026-11-19&data_fim=2026-11-19';
  const privatePath='/api/admin/conversas/privadas/1/2';
  const groupPath='/api/admin/conversas/grupo/101';
  const dates=await request(`${privatePath}?${range}`);
  assert.equal(dates.status,200);
  assert.deepEqual(dates.body.mensagens.map(m=>m.id),[2,3,4]);
  assert.equal(dates.body.timezone,'America/Sao_Paulo');
  const page=await request(`${privatePath}?${range}&por_pagina=1&pagina=2`);
  assert.equal(page.body.total,3);
  assert.deepEqual(page.body.mensagens.map(m=>m.id),[3]);
  assert.deepEqual((await request(`${privatePath}?${range}&busca=certidao`)).body.mensagens.map(m=>m.id),[3]);
  assert.deepEqual((await request(`${privatePath}?data_fim=2026-11-18`)).body.mensagens.map(m=>m.id),[1]);
  assert.deepEqual((await request(`${privatePath}?data_inicio=2026-11-20`)).body.mensagens.map(m=>m.id),[5]);
  assert.equal((await request(privatePath)).body.total,5,'Clientes antigos continuam recebendo o histórico completo');
  const group=await request(`${groupPath}?${range}`);
  assert.deepEqual(group.body.mensagens.map(m=>m.id),[6,7,9,8]);
  assert.equal(group.body.mensagens.find(m=>m.id===9).apagada,true);
  assert.deepEqual((await request(`${groupPath}?${range}&busca=relatorio`)).body.mensagens.map(m=>m.id),[7]);
  const all=await request(`/api/admin/busca-conversas?${range}`);
  assert.equal(all.status,200);
  assert.equal(all.body.total,2);
  assert.equal(all.body.resultados.find(r=>r.tipo==='privado').ocorrencias,3);
  assert.equal(all.body.resultados.find(r=>r.tipo==='grupo').ocorrencias,3,'Busca geral não expõe mensagens apagadas');
  assert.equal((await request(`/api/admin/busca-conversas?${range}&q=certidao`)).body.resultados[0].ocorrencias,1);
  assert.equal((await request(`/api/admin/busca-conversas?${range}&q=relatorio`)).body.resultados[0].tipo,'grupo');
  assert.equal((await request(`${privatePath}?data_inicio=2030-01-01`)).body.total,0);
  for(const bad of ['data_inicio=2026-02-30','data_fim=nao-e-data','data_inicio=2026-11-20&data_fim=2026-11-19','data_inicio[]=2026-11-19']){
    for(const endpoint of [privatePath,groupPath,'/api/admin/busca-conversas']) assert.equal((await request(`${endpoint}?${bad}`)).status,400);
  }
  for(const endpoint of [privatePath,groupPath,'/api/admin/busca-conversas']){
    assert.equal((await request(`${endpoint}?${range}`,2)).status,403);
    assert.equal((await request(`${endpoint}?${range}`,null)).status,401);
  }

  async function exportar(dados, userId=1) {
    const headers={'Content-Type':'application/json'};
    if(userId) headers.Authorization=`Bearer ${jwt.sign({id:userId,auth_version:0},secret,{expiresIn:'5m'})}`;
    const response=await fetch(`${base}/api/admin/conversas/exportar`,{method:'POST',headers,body:JSON.stringify(dados)});
    const body=dados.formato==='pdf' && response.ok ? Buffer.from(await response.arrayBuffer()) : await response.text();
    return {status:response.status,headers:response.headers,body};
  }
  const privateExport={tipo:'privado',uid1:1,uid2:2,formato:'txt',escopo:'resultados',data_inicio:'2026-11-19',data_fim:'2026-11-19'};
  const filtered=await exportar(privateExport);
  assert.equal(filtered.status,200);
  assert.match(filtered.headers.get('content-type'),/text\/plain/);
  assert.equal(filtered.headers.get('cache-control'),'no-store');
  assert.match(filtered.headers.get('content-disposition'),/attachment; filename="conversa-admin-de-teste-e-ana-de-teste-resultados-de-2026-11-19-ate-2026-11-19\.txt"/);
  assert.match(filtered.body,/3 mensagens/);
  assert.match(filtered.body,/19\/11\/2026.*00:00:00/);
  assert.ok(filtered.body.indexOf('Início do dia') < filtered.body.indexOf('Certidão conferida'));
  assert.ok(filtered.body.indexOf('Certidão conferida') < filtered.body.indexOf('Fim do dia'));
  assert.doesNotMatch(filtered.body,/Antes do dia|Dia seguinte|Início do grupo/);
  const searched=await exportar({...privateExport, busca:'certidao'});
  assert.match(searched.body,/1 mensagem/);
  assert.match(searched.body,/Certidão conferida/);
  assert.doesNotMatch(searched.body,/Início do dia|Fim do dia/);
  const complete=await exportar({...privateExport,escopo:'historico'});
  assert.match(complete.body,/5 mensagens/);
  assert.match(complete.body,/Antes do dia/);
  assert.match(complete.body,/Dia seguinte/);

  const groupExport=await exportar({tipo:'grupo',grupoId:101,formato:'csv',escopo:'resultados',data_inicio:'2026-11-19',data_fim:'2026-11-19'});
  assert.equal(groupExport.status,200);
  assert.match(groupExport.headers.get('content-type'),/text\/csv/);
  assert.match(groupExport.body,/Relatório\.pdf/);
  assert.match(groupExport.body,/"Registro removido";"";"Sim";"21\/11\/2026.*";"Admin de teste"/);
  assert.equal(groupExport.body.split('\r\n').length,5);
  const longConversation={tipo:'privado',uid1:1,uid2:3,formato:'txt',escopo:'historico'};
  const long=await exportar(longConversation);
  assert.equal(long.status,200);
  assert.match(long.body,/12249 mensagens/);
  assert.equal((long.body.match(/^\[/gm)||[]).length,12249);
  assert.match(long.body,/Mensagem extensa 12248$/);
  const formula=await exportar({...longConversation,formato:'csv',escopo:'resultados',busca:'=teste'});
  assert.match(formula.body,/"'=teste ""aspas"";\nsegunda linha"/);

  const pdf=await exportar({...privateExport,formato:'pdf'});
  assert.equal(pdf.status,200);
  assert.equal(pdf.headers.get('content-type'),'application/pdf');
  assert.equal(pdf.headers.get('cache-control'),'no-store');
  assert.match(pdf.headers.get('content-disposition'),/conversa-admin-de-teste-e-ana-de-teste-resultados-de-2026-11-19-ate-2026-11-19\.pdf/);
  const filteredPdf=await pdfParse(pdf.body);
  assert.match(filteredPdf.text,/3 mensagens/);
  assert.match(filteredPdf.text,/Início do dia/);
  assert.match(filteredPdf.text,/Certidão conferida/);
  assert.match(filteredPdf.text,/Fim do dia/);
  assert.doesNotMatch(filteredPdf.text,/Antes do dia|Dia seguinte/);
  assert.ok(filteredPdf.text.indexOf('Início do dia') < filteredPdf.text.indexOf('Certidão conferida'));
  const groupPdf=await exportar({tipo:'grupo',grupoId:101,formato:'pdf',escopo:'resultados',data_inicio:'2026-11-19',data_fim:'2026-11-19'});
  assert.equal(groupPdf.status,200);
  const parsedGroup=await pdfParse(groupPdf.body);
  assert.match(parsedGroup.text,/Relatório\.pdf/);
  assert.match(parsedGroup.text,/Mensagem apagada/);
  assert.match(parsedGroup.text,/Registro removido/);

  const longPdf=await exportar({...longConversation,formato:'pdf'});
  assert.equal(longPdf.status,200);
  const parsedLong=await pdfParse(longPdf.body);
  assert.ok(parsedLong.numpages>1);
  assert.match(parsedLong.text,/12\.249 mensagens/);
  const ids=[...parsedLong.text.matchAll(/Mensagem extensa (\d+)/g)].map(match=>Number(match[1]));
  assert.deepEqual(ids,Array.from({length:12249},(_,i)=>i).filter(i=>i!==1),'PDF deve conter todas as mensagens, sem duplicação ou truncamento');
  assert.match(parsedLong.text,/segunda linha/);
  assert.equal((await exportar({...privateExport,formato:'pdf'},2)).status,403);
  assert.equal((await exportar({...privateExport,formato:'pdf'},null)).status,401);
  assert.equal((await exportar({...privateExport,data_fim:'2026-02-30'})).status,400);
  assert.equal((await exportar({...privateExport,formato:'html'})).status,400);
  assert.equal((await exportar(privateExport,2)).status,403);
  assert.equal((await exportar(privateExport,null)).status,401);
  const audit=JSON.parse(fs.readFileSync(path.join(dataDir,'auditoria.json'),'utf8'));
  assert.ok(audit.some(e=>e.acao==='exportada' && e.usuario_id===1 && e.detalhe.includes('12249 mensagens')));
  assert.ok(audit.some(e=>e.acao==='exportada' && e.usuario_id===1 && e.detalhe.includes('PDF') && e.detalhe.includes('12249 mensagens')));
});

test('PDF de conversa pagina o conteúdo de mensagens e nomes excepcionalmente longos', async () => {
  const { createConversationPdf } = require('../admin-conversation-pdf');
  const longName='Nome completo do autor '.repeat(120)+'Fim do nome';
  const title='Título da conversa '.repeat(100)+'Fim do título';
  const content=Array.from({length:130},(_,i)=>`Linha numerada ${i}. Texto com acentuação e informações.`).join('\n');
  const pdf=await createConversationPdf({
    titulo:title,tipo:'privado',firstUserId:1,escopo:'historico',filters:{},search:'',timeZone:'America/Sao_Paulo',exportedAt:'19/12/2026, 12:00:00',
    rows:[{usuarioId:1,autor:longName,criadoEm:'2026-11-19T15:00:00Z',conteudo:content},{usuarioId:2,autor:'Ana',criadoEm:'2026-11-19T15:01:00Z',conteudo:'Última mensagem. 中'}]
  });
  const parsed=await pdfParse(pdf);
  assert.ok(parsed.numpages>1);
  assert.match(parsed.text,/Fim do título/);
  assert.match(parsed.text,/Fim do nome/);
  const lines=[...parsed.text.matchAll(/Linha numerada (\d+)\./g)].map(match=>Number(match[1]));
  assert.deepEqual(lines,Array.from({length:130},(_,i)=>i));
  assert.match(parsed.text,/Última mensagem\./);
  assert.match(parsed.text,/\[U\+4E2D\]/);
});
