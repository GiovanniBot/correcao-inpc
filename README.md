# Correção pelo INPC
Corrige pelo INPC uma planilha inteira de uma vez. React, Tailwind e componentes shadcn. Tudo roda no navegador: a planilha não é enviada a lugar nenhum.

**Abrir: https://giovannibot.github.io/correcao-inpc/**

- `npm install` e `npm run dev` para desenvolver
- `npm test` confere o cálculo e a leitura dos dados
- `npm run build` gera o site em `dist/`, pronto para qualquer hospedagem estática
- cada push na `main` testa, monta e atualiza o site no GitHub Pages

O guia “Como usar” fica em `src/components/ajuda.tsx` e só é carregado quando alguém abre.

Os índices ficam em `src/lib/motor.ts`, no objeto `INDICES`. Publicado como site, o app busca os meses novos do INPC no Banco Central (série 188).

## Componentes

`src/components/ui` é o shadcn/ui oficial (new-york-v4) com ajustes deste app: alturas e textos maiores, anel de foco sólido, rótulos em português, variantes `xs` e `inicio` em Item, `faixa` e `faixaLeve` em Button, Table sem a caixa de rolagem (ela quebraria o cabeçalho fixo) e Sonner sem `next-themes`. O movimento fica em `src/index.css` e em `src/components/anima.tsx`. Não use `shadcn add --overwrite` nesses arquivos sem refazer os ajustes.

## Conta e conferência

O fator não é arredondado antes de multiplicar, só o resultado em centavos, e o corrigido não fica abaixo do original quando o período teve deflação. É o comportamento do DrCalc (INPC-IBGE, planilha de débitos judiciais): 110 pares de data e valor, um por mês de início entre 2010 e 2026, deram o mesmo resultado em 23/12/2026. `npm test` guarda parte deles.

## Leitura do Excel

`src/lib/zip.ts` e `src/lib/folha.ts` leem o arquivo sem montar a árvore XML e sem biblioteca: abas com um milhão de linhas vazias formatadas não travam. Ao salvar, só as abas alteradas são reescritas; o resto é copiado como veio.
