# Guia técnico

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html`, `style.css` | Página única, feed, painéis, configurações e layout responsivo. |
| `js/app.js`, `js/labels.js` | Interface, traduções de interface, seleção, agendamento e coordenação das operações. |
| `js/sources.js` | Consulta acadêmica, normalização, categorização e leitura de RSS, Atom e RDF. |
| `js/store.js` | Transações do IndexedDB, fusão por ID, registro dos resultados e limite do histórico. |
| `js/ai-worker.js`, `js/model-cache.js`, `js/ai-output.js` | Inicialização sob demanda, conversa formatada pelo tokenizer do modelo e validação compartilhada das saídas. |
| `js/browser-translation.js` | Seleção de idiomas, sessão do tradutor do navegador e traduções recentes. |
| `sw.js`, `manifest.webmanifest` | Cache da interface para reabrir offline, metadados de instalação e escopo relativo. |

## Coleta e vínculo

A consulta começa com resultados publicados nos últimos 28 dias e usa amostras por área (até oito registros do Crossref e doze do OpenAlex por consulta). O histórico conserva registros anteriores. A categoria de origem da consulta e as correspondências encontradas nos metadados podem coexistir. Quando há DOI, Crossref e OpenAlex compartilham a mesma chave em IndexedDB. O OpenAlex fornece um ID alternativo. Notícias usam sua URL original. O painel usa DOI explícito ou título completo com correspondência exata e única para relacionar uma notícia a uma pesquisa.

RSS/Atom entra com o texto que o próprio feed disponibiliza. O importador aceita também RSS/RDF e arquivos até 8 MB. A interface aceita múltiplas áreas para cada fonte. O MVP usa a janela atual do navegador para agendamento. Se a aba for suspensa, a próxima coleta depende do retorno à página ou de uma atualização manual.

## Limites de cada ambiente

O limite lógico de 200 MB se refere ao histórico serializado, incluindo o texto gerado. O espaço físico do navegador segue a cota da origem. A interface usa uma transação por escrita. O cálculo de tamanho relê e mede a coleção; o backlog prevê aferição em volume real antes de uso intensivo.

O runtime da IA vem do jsDelivr. O diretório oficial no Hugging Face entrega os arquivos. Os pesos da variante escolhida são necessários no navegador durante a inferência. O portal grava os arquivos por fluxo de dados em Cache Storage antes do carregamento do motor ONNX e usa o cache do Transformers.js para localizar arquivos de versões anteriores. O worker inicia a sessão com arquivos locais e a falha da sessão não apaga os pesos. O portal solicita armazenamento persistente e a decisão cabe ao navegador. O uso do mesmo perfil e da mesma origem permite reaproveitar os arquivos em nova visita.

O modo automático usa WebGPU com `q4f16` quando o adaptador oferece `shader-f16`. WASM com `q4` usa uma thread. Se o motor retornar um erro numérico na geração, o portal pode tentar novamente com uma entrada menor. A tentativa por WASM usa outra variante. A aplicação pede confirmação antes de baixar essa variante se os pesos estiverem ausentes. Cancelar encerra o worker. O worker também é finalizado após dois minutos sem trabalho.

A inferência usa até 3.000 caracteres do texto da fonte. A geração tenta até 900 tokens. Uma tentativa reduzida usa até 1.300 caracteres e 480 tokens. A aplicação rejeita respostas vazias ou dominadas por pontuação repetida. Os detalhes técnicos de uma falha ficam no console do navegador.

## Tradução automática do navegador

O portal consulta a API Translator quando o navegador a disponibiliza. Títulos visíveis e o trecho do artigo aberto são traduzidos para o idioma escolhido. O portal usa os idiomas informados pela fonte. Se a fonte não informar o idioma, a classificação aproxima português e inglês com indícios no título. O botão de preparação chama o Chrome a partir de uma interação do usuário quando o navegador exige pacote de idioma. Os resultados ficam em memória durante a visita. Se a API não estiver disponível, permanece possível aplicar a tradução de página oferecida pelo Chrome à janela principal.

## Temas e modo compacto

A escolha de tema fica nas preferências locais. **Sistema** acompanha a configuração claro/escuro do dispositivo. Os estilos usam variáveis CSS, e a janela flutuante recebe o mesmo tema da página principal.

A janela compacta usa os textos renderizados dos títulos da página principal. Um observador de alterações copia as mudanças, inclusive quando o tradutor do Chrome modifica ou restaura os nós do feed. A reconciliação de linhas conserva os nós que mantêm o mesmo título de origem. A janela flutuante usa a lista traduzida da página principal. O botão de fechar o painel de leitura fica fora da área rolável e junto ao canto superior direito.

## Verificações executadas

A validação automatizada cobriu mapeamento de registros, formato das consultas, normalização de DOI, classificação, leitura de RSS e Atom, descarte de URLs inválidas e isolamento de uma resposta 429 com dados simulados. Um servidor HTTP local serviu todo o projeto sob `/FeedCientificoAutonomo/` e confirmou os caminhos do manifesto e cache. Os módulos passaram pela checagem de sintaxe JavaScript.

Nesta atualização, testes simulados cobriram a preparação do tradutor, a tradução automática no feed e no compacto, a recuperação do código de erro numérico e o reaproveitamento dos arquivos do modelo em duas inicializações. A confirmação com o tradutor nativo do Chrome, os pesos reais do DeepSeek e o dispositivo em que o erro ocorreu permanece pendente.

## Verificação de aceite

1. Em HTTPS ou em `localhost`, permita a primeira atualização e confira o status separado de Crossref e OpenAlex em **Fontes**.
2. Cadastre um RSS acessível ou importe XML. Use um item com DOI presente no texto ou nos links. Alterne **Notícia** e **Pesquisa** e confira os destinos.
3. Mantenha o painel aberto durante uma coleta. Verifique artigo, aba selecionada e síntese após a atualização. Reabra a página sem rede depois da instalação do service worker e confira o histórico salvo.
4. Abra o modo compacto e redimensione a janela. Confira a alternativa interna em navegador sem Document Picture-in-Picture.
5. Em Chrome compatível, use **Preparar tradutor do Chrome** se o portal solicitar. Abra o modo compacto e confirme que os títulos traduzidos aparecem nas duas janelas. Alterne o idioma em Configurações e confirme que os títulos preservam o link original.
6. Abra uma notícia em janela estreita. Role o painel, feche pelo botão externo e repita com Escape.
7. Solicite uma explicação, confirme o download e confira o resultado com a fonte. Recarregue a página com o mesmo perfil e endereço. Solicite uma explicação de outro artigo e confirme que os pesos usados por aquela variante já vêm do cache.

## Referências técnicas

- [Crossref REST API](https://api.crossref.org/swagger-ui/index.html)
- [OpenAlex API e limites](https://help.openalex.org/api/authentication/)
- [DeepSeek R1 Distill Qwen 1.5B ONNX e tamanhos dos pesos](https://huggingface.co/onnx-community/DeepSeek-R1-Distill-Qwen-1.5B-ONNX/tree/main/onnx)
- [Tradução integrada no Chrome](https://developer.chrome.com/docs/modern-web-guidance/guides/built-in-ai/translator?hl=pt-br)
- [Cache e restrições de modelos grandes no ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/large-models.html)
- [Transformers.js no navegador](https://huggingface.co/docs/transformers.js/v3.8.1/en/installation)
- [Document Picture-in-Picture](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API)
- [Publicação do GitHub Pages por branch](https://docs.github.com/pt/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
