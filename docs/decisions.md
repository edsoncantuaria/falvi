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

## Identidade

| Decisão                                                                                          | Motivo                                                             |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Fundo cinza-ardósia `#F3F5F7`, superfícies brancas, palco `#101820` só dentro do quadro de vídeo | mesa de edição clara; o escuro isola o quadro                      |
| Azul-petróleo `#0B4F6C` para ação primária, item ativo, foco e cantoneiras                       | uma só cor de ação, com contraste AA                               |
| Pronto `#1F6B3A`, revisar `#8A5A00`, falha `#A3321C`, sempre com texto                           | o estado não depende só da cor                                     |
| Red Hat Display (títulos) e Red Hat Text (interface), pacotes locais; tempos na mono do sistema  | leitura densa sem fonte extra só para números                      |
| Barra superior de duas linhas, conta no menu do avatar                                           | as três etapas do fluxo ficam à vista; a largura toda é da bancada |
| Folha de decupagem ao lado de um quadro 9:16 na primeira dobra                                   | mostra o produto em uso                                            |
| Radix Icons (MIT), raio 4 e 6, cantoneiras de gabarito                                           | a forma vem da ferramenta, sem enfeite                             |

## Idiomas

Inglês é o padrão; pt-BR e espanhol ficam no cookie `falvi_lang`, escolhido no seletor EN / PT / ES. O idioma do navegador não conta. A API mantém o texto em `error` e acrescenta `key`, que o cliente traduz; os e-mails usam o cookie de quem fez o pedido. Sem biblioteca: três dicionários tipados, com as mesmas chaves conferidas em teste. Rotas, nomes dos arquivos exportados e cabeçalhos do CSV não mudam, porque a CLI os consome.

## O que ficou de fora

- Cancelar o processamento só interrompe na marca seguinte: a etapa de ffmpeg em curso termina antes de parar.
- Tema escuro, PWA, migrações versionadas (o esquema usa `CREATE TABLE IF NOT EXISTS`) e registro de atividade.
- `canonical` e `sitemap`: dependem do domínio, definido na publicação.

## Código

`medir_codigo.py`: nenhum arquivo de produção acima de 300 linhas, sem escapes de tipo, sem
depuração e sem TODO. Não houve refatoração estrutural a registrar com antes e depois.
