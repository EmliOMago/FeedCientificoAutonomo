# Guia técnico

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html`, `style.css` | Página única, feed, painéis, configurações e layout responsivo. |
| `js/app.js`, `js/labels.js` | Interface, traduções de interface, seleção, agendamento e coordenação das operações. |
| `js/sources.js` | Consulta acadêmica, normalização, categorização e leitura de RSS, Atom e RDF. |
| `js/store.js` | Transações do IndexedDB, fusão por ID, registro dos resultados e limite do histórico. |
| `js/ai-worker.js` | Transformers.js e inferência DeepSeek em worker, iniciados sob demanda. |
| `sw.js`, `manifest.webmanifest` | Cache da interface para reabrir offline, metadados de instalação e escopo relativo. |

## Coleta e vínculo

A consulta começa com resultados publicados nos últimos 28 dias e usa amostras por área (até oito registros do Crossref e doze do OpenAlex por consulta). O histórico conserva registros anteriores. A categoria de origem da consulta e as correspondências encontradas nos metadados podem coexistir. Quando há DOI, Crossref e OpenAlex compartilham a mesma chave em IndexedDB. O OpenAlex fornece um ID alternativo. Notícias usam sua URL original. O painel usa DOI explícito ou título completo com correspondência exata e única para relacionar uma notícia a uma pesquisa.

RSS/Atom entra com o texto que o próprio feed disponibiliza. O importador aceita também RSS/RDF e arquivos até 8 MB. A interface aceita múltiplas áreas para cada fonte. O MVP usa a janela atual do navegador para agendamento. Se a aba for suspensa, a próxima coleta depende do retorno à página ou de uma atualização manual.

## Limites de cada ambiente

O limite lógico de 200 MB se refere ao histórico serializado, incluindo o texto gerado. O espaço físico do navegador segue a cota da origem. A interface usa uma transação por escrita. O cálculo de tamanho relê e mede a coleção; o backlog prevê aferição em volume real antes de uso intensivo.

O runtime da IA vem do jsDelivr e os pesos do Hugging Face. O texto é processado pelo worker no navegador. A versão inicial usa WebGPU automático com `q4f16` e oferece WASM com `q4` pela configuração, usando uma thread. Cancelar termina o worker. O worker também é finalizado após dois minutos sem trabalho. O runtime pode reaproveitar arquivos em Cache Storage, sujeito à política de espaço do navegador.

A inferência usa o título, os primeiros 4.500 caracteres do texto para resumo ou até 6.500 caracteres do resumo disponível para tradução. Os tamanhos são limites de entrada desta versão. Quando a fonte não traz um texto utilizável, o painel oferece o link e indica a ausência de conteúdo suficiente. A opção de geração emprega apenas o texto disponível e não coleta PDFs ou páginas de notícias.

## Verificações executadas

A validação automatizada cobriu mapeamento de registros, formato das consultas, normalização de DOI, classificação, leitura de RSS e Atom, descarte de URLs inválidas e isolamento de uma resposta 429 com dados simulados. Um servidor HTTP local serviu todo o projeto sob `/FeedCientificoAutonomo/` e confirmou os caminhos do manifesto e cache. Os módulos passaram pela checagem de sintaxe JavaScript.

A execução integral em navegador ficou pendente neste ambiente. Isso inclui a renderização e o estado dos painéis durante a atualização, a instalação e reabertura offline da PWA e o Document Picture-in-Picture. Também ficaram pendentes a coleta real numa origem HTTPS publicada e a inferência com os pesos reais.

## Verificação de aceite

1. Em HTTPS ou em `localhost`, permita a primeira atualização e confira o status separado de Crossref e OpenAlex em **Fontes**.
2. Cadastre um RSS acessível ou importe XML. Use um item com DOI presente no texto ou nos links. Alterne **Notícia** e **Pesquisa** e confira os destinos.
3. Mantenha o painel aberto durante uma coleta. Verifique artigo, aba selecionada e síntese após a atualização. Reabra a página sem rede depois da instalação do service worker e confira o histórico salvo.
4. Abra o modo compacto e redimensione a janela. Confira a alternativa interna em navegador sem Document Picture-in-Picture.
5. Solicite um resumo com texto disponível. Confira a confirmação do download, cancele durante o carregamento e repita. Compare a saída com a fonte e verifique nomes, números, hipóteses e limitações. Repita em WASM se houver memória disponível.

## Referências técnicas

- [Crossref REST API](https://api.crossref.org/swagger-ui/index.html)
- [OpenAlex API e limites](https://help.openalex.org/api/authentication/)
- [DeepSeek R1 Distill Qwen 1.5B ONNX e tamanhos dos pesos](https://huggingface.co/onnx-community/DeepSeek-R1-Distill-Qwen-1.5B-ONNX/tree/main/onnx)
- [Transformers.js no navegador](https://huggingface.co/docs/transformers.js/v3.8.1/en/installation)
- [Document Picture-in-Picture](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API)
- [Publicação do GitHub Pages por branch](https://docs.github.com/pt/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
