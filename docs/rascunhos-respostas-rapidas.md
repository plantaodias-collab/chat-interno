# Etapa 3 — rascunhos por conta e respostas rápidas

Entrega preparada sobre a revisão publicada 3bce4da, na branch codex/rascunhos-respostas. O desenvolvimento ocorre em pasta isolada e a publicação depende da validação do usuário.

## Rascunhos

- O texto digitado fica salvo localmente por conta e conversa, privada ou grupo. O indicador Rascunho mostra onde existe texto pendente da conta conectada.
- Alternar conversas, voltar à tela inicial, recarregar ou sair da conta preserva o texto. A edição de uma mensagem enviada tem estado separado e, ao cancelar ou concluir, o rascunho volta ao compositor.
- Inserções de emoji, menções, formatação e respostas rápidas salvam o rascunho. Um envio sem conexão mantém o texto. Agendamento assíncrono só limpa o rascunho da conta e conversa que originaram a operação, desde que o texto não tenha mudado.
- O armazenamento antigo `chatinterno.messageDrafts` não identifica o autor. Ele fica intacto e não é importado automaticamente para nenhuma conta. A eventual recuperação deve ocorrer com autoria confirmada, na conta e navegador originais. O aplicativo não exibe esses textos antigos a um usuário cujo vínculo não pode ser confirmado.
- Se a gravação de um rascunho falhar, o texto permanece disponível na memória da página durante a sessão. Esse fallback pode ser perdido após recarregamento. O recurso é local ao navegador e não sincroniza entre computadores. O armazenamento por conta evita misturar dados na interface, mas não constitui criptografia ou proteção contra acesso direto ao perfil do navegador.

## Respostas rápidas

O compositor oferece uma biblioteca pesquisável com as quatro respostas padrão e os templates cadastrados na administração. A consulta encontra títulos e conteúdo por palavras e trechos, ignorando acentos e maiúsculas. A prévia exibe o texto integral antes de inserir.

Inserir resposta mantém o texto já digitado e usa a posição do cursor. Uma seleção de texto permanece preservada. Os atalhos Alt+1 a Alt+4 usam a mesma lógica. O funcionário revisa a mensagem no compositor e controla o envio. A inserção é desabilitada enquanto edita uma mensagem enviada.

A interface informa carregamento, erro, opção de tentar novamente e ausência de resultados. Templates retornados por uma sessão anterior são descartados. Títulos e textos são renderizados como texto literal. O cadastro e a exclusão administrativa de templates continuam pela API existente.

## Validação e limites

A suíte inclui as regressões da busca e integridade anteriores e os novos testes de rascunhos e respostas. Os ensaios isolados usam contas e mensagens sintéticas e conferem troca de conta no mesmo grupo, recarga, edição, indicador, busca por título e conteúdo, prévia, preservação do texto, atalhos, erro e repetição, Escape e layout móvel.

Resultado observado em 20/12/2026: build concluído com 128 testes aprovados (116 anteriores e 12 novos), nove cenários do novo recurso e onze cenários de regressão da busca no Edge headless com os assets minificados. Nenhum erro de página nesses ensaios. Agentes de desenvolvimento, experiência de uso e testes/revisão trabalharam em paralelo. A revisão final independente não identificou bloqueador demonstrável.

O aplicativo mantém os contratos de envio existentes e a etapa não acrescenta uma confirmação durável de mensagens. O fallback de rascunhos cobre a falha de leitura/gravação de seu armazenamento. Preferências legadas do aplicativo ainda podem depender do localStorage disponível no navegador.

O backend, esquema JSON, dependências de execução e infraestrutura permanecem compatíveis. PostgreSQL tem aprovação separada.

## Verificação reproduzível

```powershell
npm ci --no-audit --no-fund
npm run build
```

Com Playwright Core e um navegador disponíveis no ambiente de desenvolvimento, executar o ensaio opcional sobre os assets minificados:

```powershell
$env:PLAYWRIGHT_MODULE_PATH = 'CAMINHO_DO_MODULO_PLAYWRIGHT_CORE'
$env:DRAFTS_UI_BROWSER_PATH = 'CAMINHO_DO_EXECUTAVEL_DO_NAVEGADOR'
npm run test:drafts-ui
```

O teste inicia um servidor com armazenamento temporário e dados sintéticos. A rede externa da aplicação e as requisições externas do navegador são bloqueadas. Os arquivos de evidência ficam em tmp e o diretório de dados temporário é removido ao terminar.

## Publicação e retorno

O código de referência, alterações propostas, relatórios e capturas ficam na pasta privada C:/Users/Usuario/Documents/Codex/Backups/ChatInterno/rascunhos-respostas-20261220. As alterações locais originais de C:/ChatInterno permanecem isoladas.

Após aprovação, confirmar o SHA vigente, capturar e validar backup atualizado, ensaiar recuperação e publicar os commits desta etapa. Conferir login, troca de conta, busca, histórico, anexos, templates, exportações e logs. O rascunho local deve ser validado com contas de teste, sem enviar mensagens a funcionários.

Para retornar à revisão 3bce4da, preservar os JSONs atuais. As chaves de rascunho v2 ficam guardadas no navegador, e o armazenamento legado permanece intacto. Uma versão anterior só lê suas chaves antigas, por isso pode não exibir os rascunhos novos enquanto o retorno estiver ativo. Ao voltar à versão nova, os rascunhos v2 ficam disponíveis. Não restaurar um snapshot operacional antigo para desfazer mudança de interface.

Em computadores compartilhados, o retorno à versão anterior também reintroduz a leitura da chave sem separação de conta. Priorizar correção de código compatível com as chaves v2 e, se for necessário retornar, orientar o uso de perfis de navegador separados e proteger a cópia antiga até retomar a versão nova.
