module.exports = {
  'usuarios.json': [
    { id:1, nome:'Admin de teste', email:'admin@example.test', ativo:1, admin:1, auth_version:0 },
    { id:2, nome:'Ana de teste', email:'ana@example.test', ativo:1, admin:0, auth_version:0 },
    { id:3, nome:'Bruno de teste', email:'bruno@example.test', ativo:1, admin:0, auth_version:0 }
  ],
  'grupos.json': [{ id:101, nome:'Equipe de teste', descricao:'Conversa de demonstração', tipo:'grupo', visibilidade:'privado' }],
  'membros.json': [{ id:1, grupo_id:101, usuario_id:1 }, { id:2, grupo_id:101, usuario_id:2 }],
  'mensagens.json': [
    { id:1, usuario_id:1, usuario_destino_id:2, conteudo:'Antes do dia', tipo:'texto', criado_em:'2026-11-19T02:59:59.999Z' },
    { id:2, usuario_id:1, usuario_destino_id:2, conteudo:'Início do dia', tipo:'texto', criado_em:'2026-11-19T03:00:00.000Z' },
    { id:3, usuario_id:2, usuario_destino_id:1, conteudo:'Certidão conferida', tipo:'texto', criado_em:'2026-11-19T15:00:00.000Z' },
    { id:4, usuario_id:1, usuario_destino_id:2, conteudo:'Fim do dia', tipo:'texto', criado_em:'2026-11-20T02:59:59.999Z' },
    { id:5, usuario_id:1, usuario_destino_id:2, conteudo:'Dia seguinte', tipo:'texto', criado_em:'2026-11-20T03:00:00.000Z' },
    { id:6, usuario_id:1, grupo_id:101, conteudo:'Início do grupo', tipo:'texto', criado_em:'2026-11-19T03:00:00.000Z' },
    { id:7, usuario_id:2, grupo_id:101, conteudo:'', tipo:'arquivo', arquivo_nome_original:'Relatório.pdf', arquivo_nome_salvo:'relatorio.pdf', criado_em:'2026-11-19T15:00:00.000Z' },
    { id:8, usuario_id:1, grupo_id:101, conteudo:'Fim do grupo', tipo:'texto', criado_em:'2026-11-20T02:59:59.999Z' }
  ],
  'mensagens-apagadas.json': [
    { id:9, usuario_id:1, grupo_id:101, conteudo:'Registro removido', tipo:'texto', criado_em:'2026-11-19T16:00:00.000Z', apagada_em:'2026-11-21T12:00:00.000Z', apagada_por:1 }
  ]
};
