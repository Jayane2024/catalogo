# Catálogo Jay Studio Digital

Site-catálogo gratuito da Jay Studio Digital (Tefé-AM), publicado pelo GitHub Pages. A cliente escolhe o produto e a versão (PDF ou impresso), e o botão **Pedir pelo WhatsApp** abre a conversa com o nome do produto, a versão e o valor já escritos. O pagamento (Pix) e o envio do PDF são feitos por você na conversa.

**Este repositório é público.** Coloque aqui só textos e imagens de divulgação. **Nunca suba os PDFs que você vende.**

## O que tem aqui

| Arquivo/pasta | Para quê |
|---|---|
| `produtos.csv` | A planilha com todos os produtos (é o único arquivo que você precisa editar no dia a dia) |
| `configuracoes.json` | Número do WhatsApp, Instagram, cidade e textos das mensagens |
| `imagens/` | Fotos reais ou capas dos produtos (você envia) |
| `previas/` | Prévias das páginas internas, em baixa resolução, com a marca "AMOSTRA" |
| `index.html`, `assets/` | O site (não precisa mexer) |

## Colunas da planilha `produtos.csv`

| Coluna | O que colocar | Exemplo |
|---|---|---|
| `codigo` | Código único do produto | `JSD-106` |
| `mostrar` | `sim` aparece no site; `não` esconde | `sim` |
| `destaque` | `sim` coloca no começo do catálogo | `não` |
| `nome` | Nome do produto | `Planner da Gestante` |
| `colecao` | Coleção (vira um filtro no site) | `Organização pessoal` |
| `tipo` | Tipo de produto | `Planner mensal` |
| `frase` | Frase curta de destaque | `Nove meses de cuidado e carinho.` |
| `descricao` | Texto de venda (deixe uma linha em branco entre parágrafos) | |
| `o_que_tem_dentro` | Itens separados por barra vertical | `Calendário \| Consultas \| Enxoval` |
| `especificacoes` | Formato, páginas, papel | |
| `paginas` | Número de páginas | `36` |
| `preco_pdf` | Preço do PDF (vazio = não vende PDF) | `10,00` |
| `preco_impresso` | Preço do impresso (vazio = não vende impresso) | `16,90` |
| `sufixo_preco` | Complemento do preço, se houver | `cada caderninho` |
| `observacao_impresso` | Aviso que aparece e vai na mensagem do impresso | `Envie as fotos pelo WhatsApp.` |
| `foto` | Nome do arquivo em `imagens/` (vários: separe com barra vertical) | `JSD-106.jpg` |
| `previas` | Imagens de prévia em `previas/` (opcional) | `JSD-106-1.webp` |

As imagens aparecem nesta ordem: primeiro as de `foto`, depois as de `previas`. A primeira vira a imagem do cartão.

## Como adicionar um produto novo (sem programar)

**Pelo celular ou computador, direto no GitHub:**

1. Abra o repositório → `produtos.csv` → ícone de lápis (**Edit**).
2. Copie uma linha parecida, cole no final e troque os dados (código novo, nome, preços…). Textos com vírgula precisam ficar entre aspas `"..."`.
3. Toque em **Commit changes**.
4. Para a foto: abra a pasta `imagens/` → **Add file → Upload files** → envie a imagem (ex.: `JSD-106.jpg`) → **Commit changes**. Coloque esse nome na coluna `foto`.
5. Em 1 a 3 minutos o site atualiza sozinho.

**Pelo Google Planilhas (mais confortável para muitas linhas):**

1. Baixe o `produtos.csv` (botão **Download raw file**) e abra no Google Planilhas (Arquivo → Importar).
2. Edite à vontade.
3. **Arquivo → Fazer download → Valores separados por vírgula (.csv)**.
4. No GitHub, **Add file → Upload files**, envie o arquivo com o nome exato `produtos.csv` (substitui o antigo) → **Commit changes**.

O site também aceita CSV salvo pelo Excel em português (com ponto e vírgula).

## Como mudar preço, esconder ou destacar

Edite a linha do produto em `produtos.csv`:
- preço: colunas `preco_pdf` / `preco_impresso`;
- esconder: `mostrar` = `não`;
- destacar: `destaque` = `sim`.

## Link de um produto específico

Cada produto tem um link próprio, ótimo para Stories e bio: `https://jayane2024.github.io/catalogo/#JSD-001` (troque pelo código).

## Mensagem que chega no WhatsApp

```
Oi, Jay! Vim pelo catálogo do site e quero:

• Um Dia de Cada Vez (JSD-001) — PDF — R$ 10,00

Total: R$ 10,00

Como faço o pagamento no Pix?
```

Os textos de abertura e fechamento ficam em `configuracoes.json`.

## Cuidados

- Não suba PDFs pagos, planilhas com dados de clientes ou chaves Pix neste repositório: ele é público.
- As prévias são de baixa resolução e marcadas como "AMOSTRA".
- Fotos de produto: use fotos reais ou capas suas. Se for mockup, deixe claro na descrição.
