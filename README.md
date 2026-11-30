# Feed Científico Autônomo

**Versão 0.3.0**

Portal HTML5 de pesquisas e notícias científicas. O navegador consulta as fontes, organiza o feed e guarda o histórico no dispositivo. Funciona como site estático compatível com GitHub Pages.

- [GDD](docs/GDD.md)
- [Backlog](docs/BACKLOG.md)
- [Guia técnico e validação](docs/TECNICO.md)

## Testar no Windows

Abra o PowerShell na pasta extraída que contém `index.html` e execute:

```powershell
py -m http.server 8000
```

Abra [http://localhost:8000/](http://localhost:8000/). Em sistemas onde o comando é `python3`, utilize `python3 -m http.server 8000`. O servidor local serve arquivos para teste. O portal publicado usa a hospedagem estática.

## Usar o feed

- Abra um título para ver os dados da fonte, o trecho ou resumo disponível e o link original. Notícias com DOI vinculado oferecem a aba **Pesquisa**.
- Use **Fontes** para cadastrar RSS ou Atom. O servidor do feed precisa autorizar a leitura direta pelo navegador. Se o acesso direto falhar, importe o XML. Ao importar um arquivo com links relativos, preencha também o endereço original do feed para resolvê-los.
- Use **Configurações** para gerenciar categorias ativas, adicionar buscas, alternar idioma, selecionar o tema e limpar o histórico. O tema **Preto e cinza** está disponível junto com Verde claro, Azul claro e Sistema. As fontes acadêmicas podem limitar a frequência de consultas.
- A tradução automática usa o tradutor integrado ao Chrome quando disponível. Os títulos e o texto disponível no painel acompanham o idioma de apresentação. Se o navegador pedir um pacote de idioma, clique em **Preparar tradutor do Chrome** uma vez para esse par. A preferência pode ser desativada em **Configurações**.
- O modo compacto acompanha os títulos da página principal e usa o mesmo tema. Em navegadores onde a API de tradução está indisponível, a tradução de página do Chrome, quando acionada na página principal, também pode ser espelhada.
- O DeepSeek fica reservado a resumos e explicações. O repositório oficial dos pesos continua online. Para executar o modelo localmente, o navegador baixa a variante usada e guarda os arquivos para as próximas execuções. O primeiro download é de cerca de 1,4 GB com WebGPU ou 2,0 GB com WASM. Uma variante diferente pode exigir seu próprio download.
- Para reutilizar o DeepSeek, use o mesmo perfil do navegador e o mesmo endereço do portal. Limpar os dados do site remove os arquivos. O navegador também pode removê-los quando não concede armazenamento persistente.
