# Decisões

## Arquitetura

| Escolha                                                 | Motivo                                                        | Troca aceita                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| Node 24 + Hono + `node:sqlite`                          | um processo, um arquivo de banco, sem serviço extra           | não escala em várias instâncias; fila e limite ficam em memória |
| ffmpeg por `spawn`                                      | é a ferramenta certa; o filtro é o mesmo no servidor e na CLI | exige ffmpeg no servidor (a imagem Docker traz)                 |
| Vue 3 + Vite, componentes próprios                      | interface com muito estado local (arraste, tempo)             | sem biblioteca de componentes, mais CSS para manter             |
| Transcrição por API compatível                          | a pessoa escolhe provedor pago ou modelo local                | sem transcrição embutida                                        |
| Pontuação local de cortes, modelo de linguagem opcional | a sugestão é explicável e funciona sem chave                  | a pontuação não entende o conteúdo                              |
| Janela 9:16 posicionada à mão                           | previsível e revisável                                        | não acompanha quem fala                                         |

## Referência (issue #15)

| Referência             | O que espelhei                                           | Onde                                            | Divergência                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| docker/awesome-compose | subir com Compose e rodar a CLI por `docker compose run` | `Dockerfile`, `docker-compose.yml`, `examples/` | um app só, não uma coleção de amostras; sem ZIP de exemplo versionado (o repositório não guarda binários compactados), a saída é reproduzida pelos comandos do README |

A referência foi usada pela forma descrita na issue; nenhum código foi copiado.

## Partitura

A escala (segundos por fiada) segue a densidade da fala do projeto, entre 4 e 14 s, para as palavras
continuarem legíveis. Todas as fiadas do projeto usam a mesma escala. No celular as palavras quebram
em linhas, porque a largura não comporta a proporção exata.

## O que ficou de fora

- Interface em inglês e espanhol: só o README é trilíngue.
- Tema escuro, PWA, migrações versionadas (o esquema usa `CREATE TABLE IF NOT EXISTS`) e registro de atividade.
- `canonical` e `sitemap`: dependem do domínio, definido na publicação.

## Código

`medir_codigo.py`: 75 arquivos de produção, nenhum acima de 300 linhas, sem escapes de tipo, sem
depuração e sem TODO. Não houve refatoração estrutural a registrar com antes e depois.
