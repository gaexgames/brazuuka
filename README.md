# Brazuuka — site

Site estático para GitHub Pages.

## Estrutura
- `index.html`: página inicial.
- `loja/index.html`: página da loja, com busca e carrosséis.
- `assets/css/style.css`: identidade visual compartilhada.
- `assets/css/loja.css`: estilos da página da loja.
- `assets/js/main.js`: comportamentos da página inicial.
- `assets/js/loja.js`: controles dos carrosséis da loja.

## Busca
O formulário da loja usa `GET` com `action="/"` e o campo `name="search"`. Assim, uma pesquisa é enviada para `/?search=termo`.

## Publicação
Envie todos os arquivos e pastas deste pacote para a raiz do repositório `brazuuka`, mantendo a estrutura de diretórios. O GitHub Pages deve publicar a branch `main` na pasta `/ (root)`.

Os cartões dos carrosséis são modelos visuais temporários, aguardando os jogos e respectivos dados reais do catálogo.
