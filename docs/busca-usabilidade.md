# Etapa 2: busca completa e usabilidade

Preparada em 20/12/2026, em branch codex/busca-usabilidade, sobre a versão publicada ee76534. Implementação e verificação locais concluídas; publicação em produção depende da validação desta etapa pelo usuário.

## Mudanças para o funcionário

| Antes | Com esta entrega |
| --- | --- |
| O campo da conversa filtrava somente as mensagens carregadas no navegador | O botão Buscar nesta conversa abre a pesquisa em todo o histórico autorizado |
| A busca geral parava nos primeiros 80 resultados sem indicar continuação | Contagem completa, 40 resultados por página e controles Anterior/Próxima |
| A consulta com várias palavras precisava aparecer como uma sequência | Palavras e trechos combinados em qualquer ordem, ignorando acentos e maiúsculas |
| Filtros de data dependiam da conversão feita pelo navegador | Período inclusivo em Brasília, inclusive o dia final; horários dos resultados também em Brasília |
| Ao abrir um resultado, a pesquisa ficava para trás | Mensagem destacada no contexto e botão para voltar aos resultados com consulta, filtros e página preservados |
| Uma falha ou resposta atrasada podia confundir o estado exibido | Carregamento, vazio e erro separados, repetição explícita e descarte de respostas antigas |

O painel reúne Nesta conversa/Todas as conversas, remetente, período e Apenas arquivos. No celular, os filtros avançados começam recolhidos para deixar mais espaço aos resultados; o resumo indica quantos estão ativos. Tab, Shift+Tab e Escape funcionam no diálogo, com devolução de foco ao fechar.

Abrir um resultado inexistente ou cancelar sua abertura preserva a conversa anterior, o rascunho e os contadores. Uma página que deixou de existir após mudança no histórico é reajustada uma vez, sem repetição infinita ou faixa negativa.

## Segurança e compatibilidade

- Autorização aplicada antes da pesquisa, da contagem e da paginação. O perfil de administrador não amplia a busca normal do chat para conversas de terceiros; a administração existente continua separada.
- Mensagens apagadas não entram na pesquisa normal. Respostas só participam da pesquisa e da prévia quando pertencem à mesma conversa e continuam disponíveis.
- Resultados escapam texto e destacam trechos sem interpretar HTML fornecido por mensagens ou consultas.
- A pesquisa não grava dados nem marca mensagens como lidas. Ao abrir uma conversa, o comportamento normal de leitura permanece.
- Histórico com around inválido devolve 400; alvo indisponível ou de outra conversa devolve 404, sem substituir silenciosamente o alvo pelas mensagens recentes.
- Histórico é paginado antes do enriquecimento de mensagens, reduzindo trabalho ao abrir uma conversa longa. A pesquisa continua sobre os dados JSON em memória; não foi introduzido serviço de busca, banco ou índice externo.
- Persistência e formato JSON da etapa 1 preservados. Nenhuma dependência de execução ou variável operacional foi adicionada.

GET /api/busca-global preserva q, senderId, filesOnly e os filtros ISO legados from/to. Acrescenta tipoChat+chatId, data_inicio/data_fim, pagina e por_pagina. O padrão legado é 80 e o teto é 80; a interface solicita 40. A resposta inclui resultados, total, pagina, por_pagina, total_paginas, hasMore e timezone. Parâmetros inválidos retornam 400 em vez de ampliar a busca silenciosamente. Os formatos de período ISO e de dias não devem ser misturados.

## Validação observada

- npm run build passou com 116 testes: 100 existentes e 16 novos de integração HTTP e interface em VM. Sem falhas ou testes ignorados.
- Os testes novos incluem 205 ocorrências e paginação com datas empatadas; permissões; termos/acentos; fronteiras de dia em Brasília; filtros inválidos/duplicados; respostas cruzadas; contexto antigo; ausência de gravações pela busca; XSS; respostas obsoletas; troca de conta e reajuste de página.
- npm run test:search-ui passou com 11 cenários no Edge headless e nos arquivos minificados gerados pelo build. Foram usadas apenas contas e conversas sintéticas, com rede externa bloqueada no ensaio.
- Conferidos histórico fora das últimas 50 mensagens, rascunho, retorno aos resultados, mais de 80 ocorrências, filtros, erro/repetição, respostas atrasadas, falha/cancelamento de contexto, página reduzida, foco e Escape.
- Dimensões verificadas: desktop 1366x768 e celular 390x844/360x640, temas claro/escuro. O navegador de teste usou Europe/London para conferir independência dos filtros e horários de Brasília.
- Agentes distintos participaram de backend, interface/UX, testes/segurança e revisão final de integração. A revisão independente final não identificou bloqueador demonstrável nesse diff.

Esses ensaios não substituem um piloto com funcionários e dispositivos reais. Não foi feita nova auditoria de segurança integral, teste de carga de produção ou revisão visual de todas as telas. Esta etapa melhora a busca do chat; não redesenha o painel administrativo ou os demais módulos.

## Repetir a verificação

```powershell
npm ci --no-audit --no-fund
npm run build
```

O teste opcional de navegador usa Playwright Core e um navegador disponíveis no ambiente de desenvolvimento. Eles não foram adicionados às dependências do aplicativo nem são necessários para executar o serviço. Informe os caminhos da ferramenta existente e do executável do navegador:

```powershell
$env:PLAYWRIGHT_MODULE_PATH = 'CAMINHO_DO_MODULO_PLAYWRIGHT_CORE'
$env:SEARCH_UI_BROWSER_PATH = 'CAMINHO_DO_EXECUTAVEL_DO_NAVEGADOR'
npm run test:search-ui
```

O ensaio inicia servidor e armazenamento temporários próprios, bloqueia fetch externo da aplicação e pedidos externos do navegador, fecha os processos ao terminar e remove somente o diretório temporário que criou. As capturas e o relatório ficam em tmp. Por padrão testa os arquivos minificados; SEARCH_UI_SOURCE=1 permite testar as fontes durante desenvolvimento.

## Preservação, publicação e reversão

Desenvolvimento isolado em C:/ChatInterno-busca-usabilidade. A cópia de código ee76534, logs, capturas sintéticas e relatórios ficam no diretório privado C:/Users/Usuario/Documents/Codex/Backups/ChatInterno/busca-usabilidade-20261220. As alterações locais originais de C:/ChatInterno permanecem separadas; seus 41 arquivos foram conferidos contra o manifesto anterior.

Após validação do usuário, antes de publicar: confirmar a versão vigente; fazer backup operacional atualizado; verificar os arquivos e ensaiar recuperação isolada; registrar versão anterior/nova e critérios de retorno. Publicar somente os commits desta etapa, respeitando que a interface nova depende do backend de busca novo. Não usar git add -A no workspace original.

Depois de publicar: conferir SHA, inicialização, logs de persistência, autenticação/permissões, histórico/contexto, contagens, acentos, filtros/datas, anexos, exportações, publicação dos assets revisados e backup no runtime novo. Não enviar mensagens de teste para funcionários.

Uma regressão de código permite retornar ao build ee76534 sobre os JSONs atuais válidos, com salvamento conferido e evidência preservada. Esta entrega não faz migração de dados. Não restaurar automaticamente um snapshot antigo para desfazer uma mudança de interface, pois isso pode perder mensagens recentes. Se houver problema de integridade de dados, seguir o procedimento offline da etapa 1.

PostgreSQL, rascunhos por conta, novas notificações e as pendências preexistentes de restore online/Web Push permanecem em etapas separadas.
