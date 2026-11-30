# Feed Científico Autônomo

**Versão 0.2.0**

Portal HTML5 de pesquisas e notícias científicas. O navegador consulta as fontes, organiza o feed e guarda o histórico no dispositivo. Funciona como site estático compatível com GitHub Pages.

- [GDD](docs/GDD.md)
- [Backlog](docs/BACKLOG.md)
- [Guia técnico e validação](docs/TECNICO.md)

## Testar no Windows

Extraia o ZIP. Abra o PowerShell na pasta extraída que contém `index.html` e execute:

```powershell
py -m http.server 8000
```

Abra [http://localhost:8000/](http://localhost:8000/). Em sistemas onde o comando é `python3`, utilize `python3 -m http.server 8000`. O servidor local serve arquivos para teste. O portal publicado usa a hospedagem estática.

## Publicar no GitHub Pages

Para usar o repositório do Perfil, copie a pasta `FeedCientificoAutonomo` inteira para a árvore que já é publicada pelo GitHub Pages. Depois de enviar o commit pelo GitHub Desktop, abra `/Perfil/FeedCientificoAutonomo/` sob o domínio do Perfil. A pasta pode conviver com as outras páginas do portal.

Em um repositório exclusivo para este projeto, você pode colocar o conteúdo da pasta na raiz da branch publicada, incluindo `.nojekyll`, e selecionar **Settings → Pages → Deploy from a branch**. Mantenha os caminhos relativos. O ZIP está preparado para servir os arquivos direto da branch, sem workflow próprio de GitHub Actions.

## Usar o feed

- Abra um título para ver os dados da fonte, o trecho ou resumo disponível e o link original. Notícias com DOI vinculado oferecem a aba **Pesquisa**.
- Use **Fontes** para cadastrar RSS ou Atom. O servidor do feed precisa autorizar a leitura direta pelo navegador. Se o acesso direto falhar, importe o XML. Ao importar um arquivo com links relativos, preencha também o endereço original do feed para resolvê-los.
- Use **Configurações** para gerenciar categorias ativas, adicionar buscas, alternar idioma, selecionar o tema e limpar o histórico. O tema **Preto e cinza** está disponível junto com Verde claro, Azul claro e Sistema. As fontes acadêmicas podem limitar a frequência de consultas.
- Na primeira visita a esta versão, escolha **Ativar tradução** ou **Manter títulos originais** na home. Com a tradução ativa, o DeepSeek traduz os títulos visíveis para o idioma escolhido em Configurações. Os títulos aparecem de imediato no idioma original e são substituídos à medida que a tradução termina. A preferência pode ser alterada nas Configurações.
- Para resumos, traduções manuais e explicações, abra um artigo e solicite a ação. O primeiro uso pode baixar cerca de 1,4 GB com WebGPU ou 2,0 GB com WASM. Se a geração em WebGPU falhar, a tentativa por CPU pode precisar de um segundo download. Consulte o texto da fonte junto com a síntese automatizada.
- O modo compacto usa uma janela flutuante quando o navegador oferece Document Picture-in-Picture. Em outros navegadores, abre um painel compacto na própria página. Para usar a tradução nativa do Chrome no modo compacto, traduza a **página principal**. O compacto acompanha o texto que aparece nessa lista, inclusive se a tradução do Chrome for acionada depois de abrir a janela.
