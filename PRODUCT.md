# Correção pelo INPC
Webapp que corrige pelo INPC todos os valores de uma planilha de uma vez. Interface em português do Brasil. Modo: Operate.

## Users
- **Quem monta o cálculo para um processo judicial** (escritório ou empresa). Hoje repete a conta valor por valor numa calculadora. Tem uma planilha com data e valor e precisa devolver a mesma planilha com o valor atualizado. Conhece os termos "termo inicial" e "termo final", não conhece programação.
- **Quem confere o cálculo**: encontra fator, meses usados e fonte do índice ao abrir a linha e na memória de cálculo.

## Purpose
Entregar a planilha preenchida, correta e conferível, em menos de um minuto.

## Brand Commitments
Sem marca, por decisão do dono: é uma ferramenta simples e direta, com nome que diz o que faz. Sem logotipo, slogan ou elemento decorativo. Mantém as cores laranja e ameixa e os componentes shadcn. App muito rápido.

A tela mostra só abrir, total, data final, índice e baixar. O resto fica em Opções; aviso só aparece quando pede uma decisão ou deixa valor de fora.

## Constraints
- Tudo roda no navegador, sem conta e sem envio de dados.
- Só INPC por enquanto. O seletor já existe porque outros índices virão.
- Site estático, no GitHub Pages.
