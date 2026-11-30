# Backlog do Feed Científico Autônomo

**Entrega:** 0.3.0  
**Data:** 30 de novembro de 2026

| Prioridade | Item | Estado | Critério de aceite |
| --- | --- | --- | --- |
| P0 | Feed responsivo, busca e filtros | Implementado | A lista mostra títulos, busca nomes/DOI e aceita as sete áreas e categorias próprias. |
| P0 | Crossref e OpenAlex | Implementado | As fontes atualizam de forma independente, publicações com o mesmo DOI viram um registro e falhas aparecem em Fontes. |
| P0 | RSS e Atom | Implementado | Cadastro testa acesso direto, identifica fontes indisponíveis e permite importar XML local. |
| P0 | Leitura e links | Implementado | O painel preserva artigo e aba durante a coleta, abre originais em nova aba e informa quando não há pesquisa vinculada. |
| P0 | Histórico local | Implementado | Registros persistem em IndexedDB, podem ser fixados e a limpeza aplica a ordem de descarte documentada. |
| P0 | Atualização periódica | Implementado | Atualização na abertura, manual, em intervalos de cinco minutos e ao retornar à página, respeitando a espera das APIs. |
| P0 | DeepSeek local | Integrado, inferência real pendente | Confirmar resumo e explicação com o modelo real em WebGPU e aferir o funcionamento em WASM. |
| P0 | Reaproveitar arquivos do modelo | Implementado, teste com pesos reais pendente | Copiar os arquivos ao Cache Storage antes de inicializar o motor, reaproveitar o cache após erro ou recarga e pedir download apenas quando a variante estiver ausente. |
| P0 | Saídas inválidas e erro numérico | Tratamento implementado, ambiente real pendente | Descartar saídas inválidas, testar uma entrada menor após erro numérico durante geração e testar WASM quando aplicável. |
| P0 | Tradução automática do Chrome | Implementado, Chrome real pendente | Traduzir títulos e trechos automaticamente pelo navegador, preparar o par quando necessário e espelhar a tradução no compacto. |
| P1 | Fechar painel de notícia | Implementado | Botão junto ao canto superior direito, fora da área de conteúdo. Deve permanecer acessível com rolagem e em janelas estreitas. |
| P1 | Temas visuais | Implementado | Selecionar Sistema, Verde claro, Preto e cinza ou Azul claro, reabrir a página e conferir o tema persistido no portal e no compacto. |
| P1 | PWA e modo compacto | Implementado | Aplicação estática cacheável. Document Picture-in-Picture quando disponível e painel interno nos demais casos. |
| P1 | Validar fontes em GitHub Pages | Pendente em produção | Conferir respostas reais, CORS, cotas e RSS numa URL HTTPS publicada. |
| P1 | Medir armazenamento perto de 200 MB | Pendente em volume real | Medir memória, tempo de escrita, despejo e comportamento com quota física inferior à lógica. |
| P2 | Associação editorial ampliada | Planejado | Avaliar DOI no conteúdo publicamente acessível e vínculos entre títulos diferentes com evidência verificável. |
| P1 | Explicação de conceitos | Integrada, inferência real pendente | Conferir a ação separada no painel de pesquisa e comparar fidelidade das explicações em português e inglês. |
| P2 | arXiv direto | Em avaliação | Verificar acesso CORS a partir do GitHub Pages antes de integrar. |
