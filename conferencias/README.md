# Conferências

Todo mês, quando sai o índice novo, o GitHub confere a conta do site com o Banco Central e o Ipea e grava o resultado aqui, dando certo ou não. O que cada item testa está no [confere.mjs](../confere.mjs).

| Dia | Índice | Meses | Resultado | PDF |
| --- | --- | --- | --- | --- |
| [23/12/2026](2026-12-23-inpc.md) | INPC | jul/1994 a nov/2026 | ✅ tudo igual | [INPC-2026-11.pdf](pdf/INPC-2026-11.pdf) |

A conferência testa se os índices são os oficiais e se a conta do site está certa. Ela não diz se o INPC é o índice do seu caso nem qual é a data de início: isso é decisão de quem cuida do processo.

O INPC é calculado pelo IBGE. O Banco Central e o Ipea republicam. A comparação direta com o IBGE é feita à mão, porque ele não aceita acesso dos servidores do GitHub.

## Conferido à mão

| Dia | Com quem | Resultado |
| --- | --- | --- |
| 23/12/2026 | IBGE, tabela 1736 | 389 de 389 meses iguais |
| 23/12/2026 | DrCalc, INPC-IBGE | 960 de 960 valores iguais |
