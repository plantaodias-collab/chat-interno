# Validação da etapa 1

Resultado preparado para aceite, sem implantação em produção. Código da etapa 1A no commit c129ee4, sobre baseline 14fcc51, branch codex/integridade-recuperacao. A documentação e a ferramenta de ensaio são commits separados; consultar o histórico da branch.

## Evidência observada

| Verificação | Resultado | Limite |
| --- | --- | --- |
| npm run build, incluindo a suíte npm test | 100 testes passaram, zero falhas ou testes ignorados; build concluído | Execução local, sem substituir validação operacional em produção |
| Regressões novas de persistência | 15 testes: JSON ilegível/tipo, acesso negado, reload, concorrência, flush, restore e encerramento | Falhas de disco simuladas; não é ensaio de falha física |
| Backup externo histórico de 18/12/2026 | 1.002 arquivos, 211.277.056 bytes, tamanho e SHA-256 conferidos | Não representa o estado atual de produção |
| Ensaio final de recuperação local | Aprovado em 20/12/2026 às 03h51 UTC; original revalidado após restore | Usa diretório temporário, bloqueia fetch da aplicação, desativa push e jobs; não instala bloqueio de rede no sistema operacional |
| Coleções recuperadas | 15 usuários, 2 grupos, 93.975 mensagens e 554 mensagens apagadas | Contagens da cópia histórica; conferir registros e vínculos no aceite funcional |
| Preservação do workspace original | Os 41 arquivos do manifesto anterior continuam com os hashes correspondentes | Backup de código e alterações locais; dados ignorados pelo Git têm backup separado |

O ensaio final levou aproximadamente 7,8 segundos na máquina local, incluindo verificações. Esse valor não é compromisso de tempo de recuperação ou indisponibilidade de produção.

## Cobertura e revisão

A suíte existente inclui regressões de segurança, infraestrutura de avaliação IA, versionamento, bootstrap, backup local/externo, remodelação de chat e pesquisa administrativa. A suite nova verifica explicitamente que uma gravação antiga não substitui estado após saveFile, flush, reload ou restore; inclui também uma gravação direta em coleção que ainda aguardava sua vez num lote.

A revisão de segurança identificou essa última concorrência. O agente principal corrigiu o controle de revisão por coleção, acrescentou regressão e concluiu a revisão do diff. Agentes participaram de desenvolvimento, pesquisa, segurança e testes; parte das revisões foi interrompida por limite de uso. Não há declaração de revisão independente completa por todos os agentes.

Não foram alterados frontend, formato JSON, contratos de mensagens ou dependências npm nesta etapa. A suíte e o build não comprovam sozinhos todas as interações visuais e autenticadas. Busca completa, rascunhos por conta, notificações e alterações de densidade permanecem propostas.

## Evidências privadas

Diretório local fora do Git: C:/Users/Usuario/Documents/Codex/Backups/ChatInterno/integridade-20261219-175045.

- manifesto.json, alteracoes-locais.zip e alteracoes-locais.patch: preservação do workspace original.
- codigo-publicado-14fcc51.zip: referência de código anterior.
- backup-real-verificado.json: conferência do download operacional histórico.
- ensaio-recuperacao-final.json: resultado final da restauração com esta implementação.
- integridade-build.log: saída da suíte completa e build.

Nenhum conteúdo de conversa, credencial ou backup operacional deve ser incluído no commit ou em um PR.

## Aceite e implantação futura

Solicita-se validação do escopo da etapa 1A/1B e do procedimento em [integridade-recuperacao.md](integridade-recuperacao.md). A implantação definitiva fica pendente desse aceite, de backup atualizado validado e dos testes operacionais previstos no procedimento. As fases de produto e PostgreSQL são decisões separadas.

Persistem o debounce e a ausência de transação entre arquivos. A confirmação durável de mensagens precisa de desenho e testes próprios. Em caso de JSON ilegível, o comportamento passa a interromper a carga e preservar os bytes; a operação precisa recuperar o arquivo para voltar a iniciar.
