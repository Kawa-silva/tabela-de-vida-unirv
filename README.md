# Tabela de Vida Ecológica & Análise de Fator-Chave — UniRV

Sistema web full-stack para registrar contagens de pragas agrícolas por talhão e amostra georreferenciada,
calcular a **Tabela de Vida Ecológica** e apoiar a identificação do **estágio crítico (fator-chave)** da praga.

**Disciplina:** Desenvolvimento de Software para Web — Engenharia de Software, UniRV
**Professor:** Prof. Me. Sergio Souza Novak

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Frontend | Angular 22 (componentes standalone, Signals, HttpClient) + Leaflet 1.9 |
| Backend | NestJS (TypeScript, módulos com controllers e providers, log HTTP e filtro de erros) |
| Banco de dados | PostgreSQL 14+ (`sistema/script.sql`: 9 tabelas, 2 views e carga inicial) |

## Estrutura

```
sistema/
├── script.sql            # DDL + DML (tabelas, views e carga inicial)
├── start-backend.sh      # sobe o backend (porta 3000)
├── start-frontend.sh     # sobe o frontend (porta 4200)
├── backend/              # API NestJS
│   └── src/
│       ├── app.module.ts         # módulo raiz: importa os módulos e registra log + filtro de erros
│       ├── main.ts               # prefixo /api, CORS e porta 3000
│       ├── config/               # leitura do .env
│       ├── database/             # DatabaseConnection (pool, transações) + /health e /database/seed
│       ├── common/               # ApiException, ErrorHandlerFilter, LoggingInterceptor, validação
│       ├── models/               # modelos de domínio e DTOs
│       ├── catalogo/             # culturas, pragas, áreas e usuários
│       ├── cenarios/             # cenários, talhões, amostras e contagens
│       └── analise/              # LifeTableMathEngine: tabela de vida, fator-chave e ranking
└── tabela-de-vida/       # frontend Angular
    └── src/app/
        ├── life-table.service.ts       # estado com Signals + chamadas à API
        ├── selecao-context.service.ts  # catálogos (culturas, pragas, áreas)
        ├── life-table.math.ts          # mesmas fórmulas do backend (tabela de vida)
        ├── fator-chave.math.ts         # matriz de k, Pearson, ANOVA e coeficientes (cópia do backend)
        ├── ranking.math.ts             # ranking de criticidade (cópia do backend)
        └── components/                 # telas (assistente, central, coleta, mapa, Abas 2 a 7)
```

## Como executar

Pré-requisitos: Node.js 22+, PostgreSQL 14+ e Git Bash (no Windows, para os scripts `.sh`).

1. Configure a senha do PostgreSQL: copie `sistema/backend/.env.example` para `sistema/backend/.env` e ajuste `PGPASSWORD`.
2. Em um terminal, na pasta `sistema`: `./start-backend.sh` → http://localhost:3000/api/health
3. Em outro terminal, na pasta `sistema`: `./start-frontend.sh` → http://localhost:4200

Sem Git Bash: `cd sistema/backend && npm install && npm run start:dev` e `cd sistema/tabela-de-vida && npm install && npx ng serve`.

## Entrega 1 (RF001 a RF011)

- [x] RF001–RF003 — assistente de 3 etapas (cultura → praga → dimensionamento)
- [x] RF004–RF005 — Central de Cenários (acordeão de linha única, busca, edição, duplicação, exclusão)
- [x] RF006 — coleta: fases, talhões e matriz de contagens salva no banco a cada edição
- [x] RF007–RF008 — mapa Leaflet com as 4 áreas da UniRV, mover talhão por clique e ajuste de coordenadas
- [x] RF009 — importação de matrizes TSV/CSV/Excel
- [x] RF010 — tabela de vida por talhão (com alternância do 100rx)
- [x] RF011 — tabela média e mortalidade indispensável (MIx)

### Entrega 2

- [x] Aba 4 — matriz de kx e Ktotal por talhão, com média e erro padrão (desvio amostral n − 1 / √n)
- [x] Aba 5, Parte A — correlação linear de Pearson (r) de cada kx com Ktotal e significância (t, p)
- [x] Aba 5, Parte B — ANOVA completa da regressão linear simples kx = a + b·Ktotal, por estágio
- [x] Aba 6, Parte A — determinação gráfica do estágio crítico: barras das inclinações b e linhas de kx vs Ktotal (Varley & Gradwell), em SVG
- [x] Aba 6, Parte B — gráficos SVG de dispersão (x = Ktotal, y = kx) com reta de regressão, um por estágio

### Entrega 3 (ajustes do plano de testes TP-2026-WEB-01 para o vídeo)

- [x] Aba 4 — rodapé com Soma, Média, Desvio padrão, Erro padrão e % do K total; destaque no maior kx de cada talhão (TC-10.1)
- [x] Aba 5 — matriz triangular de Pearson entre todos os kx e o K total; ANOVA em abas por estágio;
  coeficientes a e b com erro padrão, t, p e IC 95% (TC-10.2)
- [x] Aba 6 — banner do estágio crítico com bi, R², r e F; tabela comparativa com Σ bi = 1,0000 (TC-11.1)
- [x] Aba 7 — ranking de criticidade: pódio, 4 critérios, scores de 0 a 100% e recomendação de MIP (TC-11.2);
  o mesmo ranking sai na API (`ranking` em `GET /api/cenarios/:id` e `POST /api/analise/calcular`, TC-12.1)
- [x] Cabeçalho com talhões, amostras por talhão e pontos GPS (TC-01.1)
- [x] Excluir o último cenário devolve HTTP 400 (RN006, TC-05.2)
- [x] Importação recusa texto malformado ou blocos incompletos sem alterar o cenário (TC-08.1)

Fórmulas (em `fator-chave.math.ts` e `estatistica.math.ts`, idênticos no backend e no frontend):

- Pearson: r = Σ(K − K̄)(k − k̄) / √[Σ(K − K̄)² · Σ(k − k̄)²]
- Teste t: t = r · √[(n − 2) / (1 − r²)], gl = n − 2, p bicaudal pela t de Student
- ANOVA da regressão: b = Σ(K − K̄)(k − k̄) / Σ(K − K̄)²; a = k̄ − b·K̄; SQreg = b·Σ(K − K̄)(k − k̄);
  SQres = SQtotal − SQreg; QM = SQ / GL (GL: 1, n − 2, n − 1); F = QMreg / QMres, p pela F(1, n − 2)
- Estágio crítico (Podoler & Rogers, 1975): estágio de maior inclinação b
- Coeficientes: EP(b) = √(QMres / Σ(K − K̄)²); EP(a) = √(QMres · (1/n + K̄² / Σ(K − K̄)²)); t = coeficiente / EP;
  IC 95% = coeficiente ± t crítico(0,05; n − 2) · EP (t crítico por bisseção sobre a t de Student)
- % do K total (Aba 4) = k̄x / K̄ × 100; Σ bi = 1 porque Σ kx = K total em cada talhão
- Os p-valores usam a função beta incompleta regularizada (fração continuada) e lnGamma de Lanczos.
  São necessários ao menos 3 talhões com dados; casos degenerados não geram NaN (p = 1; ajuste perfeito: p = 0).

Ranking de criticidade (`ranking.math.ts`, idêntico no backend e no frontend) — score de 0 a 100% por critério:

| Critério | Score |
|---|---|
| Podoler & Rogers + Varley & Gradwell | média de b / b máximo e r / r máximo (negativos contam 0) |
| Mortalidade Indispensável | MIx / MIx máximo (tabela média, coorte de 1000 ovos) |
| Potencial de Aumento | 1/Sx / maior 1/Sx; Sx = 0 → 100 (como MIx = L̄final · (1/Sx − 1), a ordem coincide com a do MIx) |
| Determinação (R² / ANOVA) | R² × 100 da regressão kx × K total (0 quando b ≤ 0) |

Empates são decididos pelo maior b (no Potencial de Aumento, pelo maior 1/Sx). O consenso é o estágio com mais 1º lugares.

Testes: `cd sistema/backend && npm test` (rápido: `npm run test:rapido`).
Os endpoints `GET /api/cenarios/:id` e `POST /api/analise/calcular` devolvem `fatorChave` e `ranking`.

## Decisões de projeto

- **Convenção do Lx:** Lx = indivíduos que **atingiram** a fase x (soma da fase e das seguintes), como na
  planilha `dados.xlsx` do professor. Com essa convenção os resultados batem com a planilha
  (ex.: Talhão 1, K = 0,4480; tabela média, k̄ do ovo = 0,2416).
- **Tabela média:** cada talhão é normalizado para uma coorte de 1000 indivíduos antes das médias (como na planilha).
- **Áreas experimentais e culturas:** foram usadas as do `script.sql` fornecido (4 áreas da UniRV; Arroz no lugar de Café).
- **Colunas adicionadas ao script.sql:** `pragas.fases_sugeridas`, `areas_experimentais.poligono` e
  `cenarios_analiticos.usar_100rx_planilha`, exigidas pelas telas e ausentes no script original.
- **Divisões por zero / log(0):** retornam 0 (RN016).

## Principais endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | status do servidor e do banco |
| POST | `/api/database/seed` | restaura a carga inicial |
| GET | `/api/catalogo/culturas` | culturas com pragas |
| GET | `/api/catalogo/areas-unirv` | áreas experimentais |
| GET/POST | `/api/cenarios` | lista / cria cenário |
| GET/PUT/DELETE | `/api/cenarios/:id` | consulta (com análise) / edita / exclui |
| PATCH | `/api/cenarios/:id/ativar` | define o cenário ativo |
| POST | `/api/cenarios/:id/duplicar` | duplica em transação |
| PUT | `/api/cenarios/:id/coleta` | salva fases, talhões e contagens |
| PATCH | `/api/cenarios/:id/talhoes/:num/contagem` | salva uma célula |
| POST | `/api/cenarios/:id/talhoes/:num/mover-regiao` | move o talhão no mapa |
| PATCH | `/api/cenarios/:id/talhoes/:num/amostras/:idx` | ajusta a coordenada de uma amostra |
| POST | `/api/analise/calcular` | executa o motor: tabelas de vida, fator-chave e ranking |

## Equipe

- Kawã Santos
- Pedro Lucas
  
