# FeedCientificoAutonomo
## Game Design Document / Documento de Design do Sistema

**Versão do documento:** 0.4.0 — Tradução do navegador e persistência dos pesos  
**Tipo:** Portal de divulgação e acompanhamento científico  
**Plataforma:** Web HTML5 / Progressive Web App (PWA)  
**Hospedagem:** GitHub Pages  
**Repositório:** Diretório próprio dentro do perfil GitHub do desenvolvedor  
**Processamento:** Navegador do usuário  
**Armazenamento:** Local, com limite lógico de 200 MB  
**Inteligência artificial:** DeepSeek-R1-Distill-Qwen-1.5B-ONNX  
**Idioma principal:** Português brasileiro  
**Idiomas das fontes:** Português e inglês, com possibilidade de expansão.

## 0. Entrega do MVP

A interface é uma página HTML5 estática, com suporte a PWA, português brasileiro e inglês. Crossref e OpenAlex entram como fontes acadêmicas. As notícias chegam por RSS, Atom ou importação de XML. O painel de leitura associa notícias às pesquisas pelo DOI informado pela fonte ou, em sua ausência, pelo título completo normalizado quando há um único resultado correspondente.

Na abertura e na atualização manual, o coletor tenta consultar todas as categorias ativas. No ciclo periódico de cinco minutos, as categorias se alternam em lotes de até três por fonte acadêmica. A página também tenta atualizar ao voltar após pelo menos 15 segundos fora de foco, com intervalo mínimo de 30 segundos desde a última tentativa. A consulta respeita a espera solicitada pelas APIs.

A tradução automática do feed e do painel usa a API Translator do navegador quando disponível. Se um par de idiomas ainda precisar ser preparado, o portal oferece a ação solicitada pelo Chrome. As traduções acompanham o idioma de apresentação e podem ser desativadas. A janela compacta acompanha o texto da lista principal.

O DeepSeek gera resumos e explicações mediante solicitação. A inferência roda em um Web Worker. O resumo científico usa o texto disponível via API, e o jornalístico usa o texto do feed. O portal guarda a variante do modelo em disco antes de iniciar a inferência, reaproveita arquivos existentes e mantém o link original. O repositório no Hugging Face oferece os arquivos para download e a inferência local precisa dos pesos da variante usada.

O histórico guarda artigos com suas sínteses e traduções em IndexedDB. A cota lógica de 200 MB é medida pela representação JSON em UTF-8. A limpeza prioriza itens antigos desafixados e tenta reduzir para 190 MB. Em caso de saturação por itens fixados, os fixados mais antigos só são retirados até restabelecer o teto. Preferências, cache da interface e cache do modelo são medidos à parte.

Consulte o [backlog](BACKLOG.md) para o estado da validação e da cobertura funcional.

---

# 1. CONCEITO

O FeedCientificoAutonomo é um agregador de descobertas científicas que reúne publicações acadêmicas, notícias e referências de pesquisas em um único ambiente.

Seu objetivo é facilitar o acompanhamento de avanços científicos e tecnológicos, permitindo que o usuário descubra uma pesquisa por meio de um título, compreenda seus resultados por meio de resumos produzidos por inteligência artificial e consulte diretamente as publicações originais.

O sistema não depende de um servidor próprio, banco de dados remoto ou serviço de agregação comercial.

A coleta, organização, interpretação e armazenamento das informações acontecem no dispositivo do usuário.

## 1.1. Princípios fundamentais

- Acesso gratuito.
- Código e interface hospedados no GitHub Pages.
- Nenhum servidor próprio.
- Nenhuma execução de GitHub Actions.
- Nenhuma dependência obrigatória de APIs comerciais.
- Inteligência artificial executada localmente.
- Download do modelo somente quando solicitado.
- Armazenamento histórico no dispositivo.
- Fontes científicas identificáveis e verificáveis.
- Possibilidade de adicionar novas fontes manualmente.

# 2. ÁREAS CIENTÍFICAS

A primeira versão deverá acompanhar sete áreas:

1. Ciência da Computação.
2. Inteligência Artificial.
3. Engenharia e Eletrônica.
4. Robótica.
5. Astronomia e Espaço.
6. Ciência dos Materiais.
7. Biotecnologia.

As categorias serão independentes das fontes de informação.

Uma mesma publicação poderá pertencer a mais de uma categoria.

O usuário poderá adicionar novas categorias posteriormente.

# 3. ARQUITETURA GERAL

O sistema será dividido em cinco módulos.

## 3.1. Interface HTML5

Responsável pela apresentação do feed e pela interação com o usuário.

Características:

- Página única.
- Menus flutuantes dinâmicos.
- Layout adaptável à dimensão da janela.
- Interface sem navegação tradicional entre páginas.
- Abertura de matérias e pesquisas em novas abas.
- Atualização automática sem fechar menus abertos.

## 3.2. Coletor científico

Responsável por consultar as APIs científicas diretamente pelo navegador.

Fontes prioritárias:

- Crossref.
- OpenAlex.

Fontes adicionais poderão ser implementadas posteriormente, desde que funcionem diretamente no navegador, sem necessidade de intermediários.

O arXiv será avaliado separadamente, pois sua API não oferece acesso CORS direto adequado para esse modelo de arquitetura.

## 3.3. Organizador de informações

Responsável por:

- Normalizar os registros recebidos.
- Identificar publicações duplicadas.
- Agrupar referências relacionadas.
- Organizar categorias.
- Identificar autores e instituições.
- Relacionar publicações científicas e notícias.
- Manter a ordem cronológica.

O DOI será utilizado como identificador prioritário quando disponível.

Quando não houver DOI, serão utilizados identificadores próprios das fontes, como o identificador arXiv, ou uma chave interna.

## 3.4. Inteligência artificial local

Responsável por:

- Resumir notícias.
- Resumir pesquisas científicas.
- Explicar conceitos técnicos.
- Diferenciar resultados experimentais de hipóteses.
- Apresentar limitações metodológicas identificadas no texto original.

O modelo será carregado somente quando o usuário solicitar uma função que necessite de inteligência artificial.

## 3.5. Armazenamento local

Responsável por manter:

- Histórico de publicações.
- Notícias relacionadas.
- Metadados.
- Resumos produzidos.
- Traduções.
- Fontes cadastradas pelo usuário.
- Preferências de interface.

Limite lógico: 200 MB.

A remoção de registros deverá começar pelos mais antigos.

---

# 4. CAPTAÇÃO DE INFORMAÇÕES

## 4.1. APIs prioritárias

### Crossref
Responsável pela descoberta de metadados de publicações acadêmicas.

Informações:
- Título.
- Autores.
- DOI.
- Periódico.
- Data.
- Editora.
- Referências bibliográficas, quando disponíveis.

### OpenAlex
Responsável pela descoberta de trabalhos científicos e enriquecimento dos registros.

Informações:
- Título.
- Autores.
- Instituições.
- Áreas de pesquisa.
- Data de publicação.
- Periódicos.
- Citações.
- Identificadores.
- Informações de acesso aberto.

As duas APIs serão consultadas independentemente.

Uma indisponibilidade não deverá impedir o funcionamento das demais fontes.

## 4.2. RSS

O sistema permitirá cadastrar fontes RSS manualmente.

Cada fonte deverá possuir:
- Nome.
- Endereço.
- Idioma.
- Categorias associadas.
- Status de funcionamento.
- Última atualização.

O sistema deverá testar a acessibilidade do feed antes de cadastrá-lo como fonte operacional.

Feeds incompatíveis com requisições diretas do navegador deverão ser identificados como não suportados, sem utilização automática de proxies.

Também deverá existir a possibilidade de importar manualmente um arquivo RSS/XML.

## 4.3. Atualização

A atualização deverá acontecer:

- Na primeira abertura do portal.
- Automaticamente a cada cinco minutos enquanto a página estiver aberta.
- Quando o usuário solicitar atualização manual.
- Quando a página voltar a ficar visível após permanecer em segundo plano.

A atualização não poderá fechar menus, reiniciar a navegação ou perder o artigo atualmente selecionado.

# 5. ORGANIZAÇÃO DO FEED

## 5.1. Apresentação inicial

O feed deverá apresentar inicialmente apenas os títulos das notícias e descobertas.

Cada item deverá conter internamente:
- Identificador.
- Título original.
- Título traduzido, quando solicitado.
- Data.
- Categoria.
- Fonte.
- Referências associadas.

Não deverão ser apresentados resumos diretamente na lista principal.

## 5.2. Menu flutuante de notícia

Ao clicar no título, deverá ser aberto um menu flutuante dinâmico.

O menu terá duas áreas principais:

**Área central — Resumo da notícia**

Resumo produzido pelo DeepSeek a partir do material jornalístico disponível.

Ao clicar no conteúdo central, deverá ser aberta uma nova aba com a notícia original.

**Área inferior — Resumo da pesquisa**

Área acionável para alternar entre o resumo jornalístico e o resumo científico.

Ao clicar nessa área, o menu deverá apresentar o resumo da pesquisa original.

Ao clicar no resumo científico, deverá ser aberta uma nova aba com a publicação acadêmica original.

O menu deverá identificar claramente qual conteúdo está sendo apresentado.

Quando não houver uma publicação científica associada, deverá informar que a pesquisa original ainda não foi localizada.

## 5.3. Comportamento dos menus

- Somente um artigo deverá ocupar a área principal de leitura por vez.
- Atualizações não deverão fechar o menu aberto.
- O menu deverá acompanhar o artigo selecionado mesmo após reorganização do feed.
- Menus poderão ser fechados sem remover o artigo do histórico.
- Links externos deverão abrir em novas abas.

# 6. INTELIGÊNCIA ARTIFICIAL

## 6.1. Modelo

Modelo escolhido:

onnx-community/DeepSeek-R1-Distill-Qwen-1.5B-ONNX

Repositório:
https://huggingface.co/onnx-community/DeepSeek-R1-Distill-Qwen-1.5B-ONNX

Execução:
- Transformers.js.
- ONNX Runtime Web.
- WebGPU quando disponível.
- WASM como alternativa, mediante avaliação de desempenho.

## 6.2. Carregamento

O modelo não será carregado durante a inicialização do portal.

O carregamento ocorrerá somente quando uma função de IA for solicitada.

O sistema deverá:
- Verificar a disponibilidade de recursos.
- Informar o tamanho aproximado do download.
- Permitir cancelar o carregamento.
- Manter o modelo em cache quando possível.
- Evitar múltiplas instâncias simultâneas.
- Liberar recursos quando não forem mais necessários.

## 6.3. Funções

O DeepSeek ficará responsável por três operações principais:

1. Resumo jornalístico.
2. Resumo científico.
3. Explicação de conceitos.

Os resumos deverão preservar nomes, números, resultados e limitações descritos nas fontes.

A IA não poderá inventar resultados ou apresentar inferências como descobertas confirmadas.

Os textos produzidos pela IA devem ter identificação de origem. Saídas sem texto válido ou dominadas por pontuação repetida são descartadas. Resultados inválidos salvos pela versão anterior são removidos na abertura. Se o motor devolver um código numérico durante a geração, o portal pode tentar um trecho menor com os pesos já carregados. WASM pode ser usado após falha em WebGPU, com confirmação quando a variante ainda precisar ser baixada.

A IA deverá utilizar apenas o conteúdo efetivamente disponível no sistema. Quando não houver texto suficiente, deverá informar a limitação.

# 7. ARMAZENAMENTO

Tecnologia: IndexedDB.

Limite lógico: 200 MB.

O armazenamento deverá conter:
- Metadados das publicações.
- Notícias.
- Resumos.
- Traduções.
- Configurações.
- Fontes cadastradas.

## 7.1. Limpeza automática

Quando o armazenamento atingir o limite definido:

1. Identificar registros mais antigos.
2. Remover primeiro os registros antigos não fixados.
3. Preservar os registros mais recentes.
4. Recalcular o espaço utilizado.
5. Repetir até atingir uma margem segura.

O usuário deverá poder consultar o espaço ocupado.

Arquivos PDF e pesos do modelo não deverão ser armazenados no histórico de notícias.

O cache do modelo deverá ser tratado separadamente do limite de 200 MB.

# 8. MINI APLICATIVO FLUTUANTE

O portal deverá oferecer um modo compacto de utilização.

Tecnologia preferencial: Document Picture-in-Picture.

O mini aplicativo deverá apresentar:

- Lista de títulos recentes.
- Botão de atualização à direita da lista.
- Indicador de quantidade de notícias.
- Rolagem vertical.
- Redimensionamento da janela.
- Fonte fixa de 24 px.

A quantidade de títulos apresentados deverá ser calculada conforme a altura disponível da janela.

O mini aplicativo acompanha a lista filtrada, calcula quantos títulos mostrar pela altura da janela e atualiza a lista após uma nova coleta.

A interface compacta acompanha o texto exibido na lista principal, incluindo traduções automáticas e mudanças realizadas na página principal pelo tradutor de página do Chrome. A abertura do compacto por si só não inicia o download do modelo.

Quando o navegador não suportar Document Picture-in-Picture, deverá existir uma alternativa de janela compacta convencional ou apresentação dentro da própria página.

# 9. PÁGINA PRINCIPAL

A página principal deverá possuir:

- Feed central.
- Menus flutuantes.
- Filtros por categoria.
- Busca.
- Botão de atualização.
- Acesso ao modo compacto.
- Configurações.
- Gerenciamento de fontes.

O layout deverá priorizar simplicidade, leitura e rapidez.

A interface deverá funcionar em desktop e dispositivos móveis, sem exigir instalação.

# 10. CONFIGURAÇÕES

O usuário deverá poder:

- Adicionar e remover fontes.
- Ativar e desativar categorias.
- Escolher o idioma de apresentação.
- Selecionar o tema visual entre Sistema, Verde claro, Preto e cinza e Azul claro. A preferência local também vale no modo compacto.
- Habilitar ou desabilitar a tradução automática pelo navegador.
- Consultar o armazenamento utilizado.
- Limpar o histórico.
- Solicitar atualização manual.
- Habilitar ou desabilitar a utilização da IA.

# 11. REQUISITOS NÃO FUNCIONAIS

- Nenhum servidor próprio.
- Nenhuma conta obrigatória.
- Nenhuma chave privada no JavaScript público.
- Nenhuma dependência obrigatória de API comercial.
- Nenhum download obrigatório do modelo.
- Interface responsiva.
- Operação degradada quando uma fonte estiver indisponível.
- Preservação do estado dos menus durante atualizações.
- Controle de memória e armazenamento.
- Tratamento de falhas de rede.
- Identificação da origem de cada informação.
- Links permanentes para publicações originais.

# 12. FORA DO ESCOPO DA PRIMEIRA VERSÃO

- Aplicativo nativo Windows.
- Sincronização entre dispositivos.
- Conta de usuário.
- Banco de dados remoto.
- Backend próprio.
- GitHub Actions.
- Agregadores comerciais de notícias.
- Geração de artigos científicos.
- Avaliação automática de validade científica.
- Confirmação automática de replicação experimental.

# 13. OBJETIVO DA PRIMEIRA VERSÃO

Entregar um portal funcional que:

1. Consulte fontes científicas diretamente.
2. Organize descobertas por categoria.
3. Apresente títulos em um feed.
4. Permita abrir menus dinâmicos.
5. Gere resumos e explicações com DeepSeek e traduza com o navegador.
6. Disponibilize links para notícias e pesquisas originais.
7. Mantenha histórico local limitado a 200 MB.
8. Atualize automaticamente a cada cinco minutos.
9. Disponibilize um mini aplicativo flutuante.

**Princípio central do projeto:** facilitar a descoberta científica sem afastar o usuário das publicações originais e sem depender de infraestrutura externa própria.