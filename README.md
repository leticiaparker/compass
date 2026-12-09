# Compass

Orientador financeiro de gastos fixos para autônomos: cadastre o que sai todo mês, separe pessoal e trabalho, e veja quanto sobra antes do mês acabar.

## Como rodar

1. Instale o Node.js 22.13 ou mais novo.
2. Na pasta do projeto, rode `npm start`.
3. Abra http://localhost:3000.

Conta de demonstração: **demo@compass.com** / **compass123**.

O banco de dados (`compass.db`) é criado na primeira vez que o servidor roda.

## Telas

Entrar / criar conta → configuração em 3 passos → painel do mês, gastos fixos, calendário, projeção, metas e importar extrato.

## Tecnologias

HTML, CSS e JavaScript no navegador; Node.js (módulo `http`) no servidor, com uma API JSON; SQLite como banco de dados.
