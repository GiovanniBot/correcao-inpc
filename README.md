# Correção pelo INPC
Corrige pelo INPC uma planilha inteira de uma vez. React, Tailwind e componentes shadcn. Tudo roda no navegador: a planilha não é enviada a lugar nenhum.

**Abrir: https://giovannibot.github.io/correcao-inpc/**

- `npm install` e `npm run dev` para desenvolver
- `npm test` confere o cálculo e a leitura dos dados
- `npm run build` gera o site em `dist/`, pronto para qualquer hospedagem estática
- cada push na `main` testa, monta e atualiza o site no GitHub Pages

O guia “Como usar” fica em `src/components/ajuda.tsx` e só é carregado quando alguém abre.

## Índices

A série fica em `src/lib/series.ts`. Todo mês, do dia 8 ao 20, o GitHub roda `atualiza.mjs` (`.github/workflows/indices.yml`): ele confere a série inteira com o Banco Central (série 188), acrescenta o mês novo se o IBGE publicar o mesmo número, roda os testes, grava e atualiza o site. Se as fontes divergirem, um mês antigo mudar ou o índice não sair até o dia 20, ele falha de propósito e o GitHub avisa por e-mail. Para rodar na hora: aba Actions, Índice do mês, Run workflow.

Além disso, cada visita busca no Banco Central o que saiu depois do último mês gravado. Se faltar um mês que já deveria ter saído, a tela avisa.

## Componentes

`src/components/ui` é o shadcn/ui oficial (new-york-v4) com ajustes deste app: alturas e textos maiores, anel de foco sólido, rótulos em português, variantes `xs` e `inicio` em Item, `faixa` e `faixaLeve` em Button, Table sem a caixa de rolagem (ela quebraria o cabeçalho fixo) e Sonner sem `next-themes`. O movimento fica em `src/index.css` e em `src/components/anima.tsx`. Não use `shadcn add --overwrite` nesses arquivos sem refazer os ajustes.

## Conta e conferência

O fator não é arredondado antes de multiplicar, só o resultado em centavos, e o corrigido não fica abaixo do original quando o período teve deflação. É o comportamento do DrCalc (INPC-IBGE, planilha de débitos judiciais): 110 pares de data e valor, um por mês de início entre 2010 e 2026, deram o mesmo resultado em 23/12/2026. `npm test` guarda parte deles.

## Leitura do Excel

`src/lib/zip.ts` e `src/lib/folha.ts` leem o arquivo sem montar a árvore XML e sem biblioteca: abas com um milhão de linhas vazias formatadas não travam. Ao salvar, só as abas alteradas são reescritas; o resto é copiado como veio.

## Segurança

- A planilha nunca é guardada nem enviada: recarregou ou fechou a página, ela some.
- A página tem uma CSP (em `prerender.mjs`): só roda script do próprio site e só fala com o Banco Central e o IBGE.
- O índice novo só entra se o mês já acabou, se estiver no formato certo, dentro de 5% e igual nas duas fontes. Vale para a rotina mensal e para a página.
- Arquivo fora do padrão do Excel é recusado, para nunca corrigir um número diferente do que a planilha mostra.
- No GitHub, nenhum fluxo roda por pull request. O que grava na `main` não instala pacotes, o que instala pacotes não pode gravar, e as actions estão fixadas por código.

Quem encontrar uma falha pode abrir uma issue sem dados reais de processos.
