# Etapa 1 de integridade e recuperação

Status preparado para validação antes da implantação definitiva. Baseline publicado 14fcc51. Desenvolvimento isolado em C:/ChatInterno-integridade, branch codex/integridade-recuperacao.

## Comportamento da entrega

- Um JSON existente ilegível ou com tipo de topo incompatível interrompe a inicialização. O diagnóstico informa o arquivo e a categoria, preservando o conteúdo original.
- O reload valida as coleções existentes antes de criar ausentes ou trocar a memória. Uma falha mantém o estado anterior e bloqueia persistência até uma recuperação validada.
- Temporários exclusivos e controle de geração/revisão impedem renames assíncronos antigos após flush, reload, restauração ou gravação direta mais recente.
- Um lote pendente respeita revisões de coleções gravadas diretamente enquanto outro arquivo aguarda I/O.
- Falhas de flush impedem conclusão de backup e captura de snapshot. Um encerramento que falha ao salvar devolve status de erro.
- Os arquivos temporários são sincronizados antes de substituição. O staging de restore valida os tipos das coleções conhecidas antes da troca dos diretórios.

O formato de dados e os contratos de rotas/eventos continuam compatíveis. Não há migração para PostgreSQL ou serviço adicional nesta etapa.

## Backups e preservação

Antes das alterações, foi preservado o estado de 41 arquivos locais modificados/novos, junto com patch e manifesto. O ZIP foi reaberto e os hashes conferidos. Também foi guardado o código publicado de referência.

Diretório local privado de evidência e recuperação, fora dos repositórios, C:/Users/Usuario/Documents/Codex/Backups/ChatInterno/integridade-20261219-175045.

Esse backup de código não inclui dados operacionais e segredos ignorados pelo Git. Os dados usados no ensaio foram baixados separadamente do snapshot externo 20261218-210006-auto-2026-12-18-1800, criado em 18/12/2026 às 21h03 UTC. O download contém 1.002 arquivos e 211.277.056 bytes, conferidos com o manifesto. Ele é uma referência histórica para o ensaio. Antes de uma futura implantação deverá ser capturado e validado um backup atualizado.

## Ensaio reproduzível

Com as dependências instaladas, o comando abaixo verifica um backup local existente e gera um relatório novo. Usar um caminho de relatório fora do backup e que ainda não exista.

```powershell
node scripts/verify-backup-recovery.js "CAMINHO_DO_BACKUP" "CAMINHO_DO_RELATORIO.json"
```

A ferramenta cria uma área temporária própria, usa o modo de avaliação para impedir servidor e jobs, desativa Web Push e bloqueia fetch da aplicação. Ela restaura a cópia, compara cada arquivo ao tamanho/hash do manifesto e revalida o original. O relatório contém contagens e resultados, sem conteúdos de conversas nem credenciais. O backup de entrada permanece preservado e os dados temporários do ensaio são removidos ao final.

O ensaio real recuperou os arquivos do snapshot e conferiu coleções, incluindo usuários, mensagens e apagadas. Os relatórios completos ficam no diretório privado. O tempo local de verificação não representa o tempo de recuperação de um serviço em produção.

## Validação antes de implantação

1. Aprovação desta etapa com revisão do diff e dos relatórios.
2. Conferir que as alterações locais originais continuam com os hashes preservados.
3. Capturar backup operacional atualizado, verificar manifesto e ensaiar a recuperação isolada.
4. Registrar versão anterior e nova, janela, responsável e critério de retorno.
5. Implantar apenas os commits desta etapa após aprovação. A branch principal local antiga e suas alterações não devem ser usadas para um git add -A.
6. Conferir inicialização, persistência após reinício, login, acesso a grupos/privados, leitura/envio, busca, anexos, exportações e execução do backup. Novos serviços ou fases continuam sujeitos a validação própria.

## Reversão

Para uma regressão de código desta etapa, parar a instância nova com flush bem-sucedido e voltar à versão anterior sobre os JSONs atuais válidos. A entrega não altera o formato do armazenamento.

Se houver erro de integridade, preservar o volume e os arquivos antes de agir. Evitar reiniciar uma versão antiga que substitua JSON ilegível por valores vazios. Restaurar um backup exige uma janela e a validação da data da cópia, pois mensagens posteriores ao snapshot precisam de recuperação ou decisão explícita.

Uma restauração operacional deve ser feita com a aplicação parada, guardando uma cópia do estado que será substituído. A cópia deve ser verificada offline, com arquivos, tipos e vínculos conferidos, antes de iniciar o serviço. A ferramenta de ensaio não restaura automaticamente produção.

## Limites preservados e próximos aceites

- Os JSONs continuam sendo substituídos individualmente. A etapa não transforma múltiplos arquivos em uma transação única.
- O debounce continua existindo. A confirmação durável de mensagens e a eliminação da janela de perda por queda abrupta precisam de uma etapa própria.
- A validação de topo aceita array/objeto e preserva campos legados. Ela não substitui validação completa de cada registro ou vínculo.
- Arquivos ausentes continuam seguindo o bootstrap compatível de versões anteriores. Backups legados parciais precisam de conferência de completude antes de serem usados como recuperação integral.
- Sincronizar um arquivo antes do rename melhora a gravação, mas não estabelece garantia absoluta contra falha física de disco ou perda de energia.
- O ensaio de restauração de arquivos não verifica sozinho todas as interações autenticadas nem as integrações externas.

## Pesquisa, desenvolvimento e revisão

Agentes especializados participaram da pesquisa de UX/custos, implementação, segurança, testes e revisão de código. Houve limite de uso durante as revisões. Os achados e arquivos já produzidos foram aproveitados e a conclusão dos testes e da revisão ficou com o agente principal. Essa limitação deve constar do aceite da etapa.
