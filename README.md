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
│       └── analise/              # LifeTableMathEngine (motor da tabela de vida)
└── tabela-de-vida/       # frontend Angular
    └── src/app/
        ├── life-table.service.ts       # estado com Signals + chamadas à API
        ├── selecao-context.service.ts  # catálogos (culturas, pragas, áreas)
        ├── life-table.math.ts          # mesmas fórmulas do backend
        └── components/                 # telas (assistente, central, coleta, mapa, tabelas)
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
- [ ] Aba 7 — ranking de criticidade (ainda "em breve")

Fórmulas (em `fator-chave.math.ts` e `estatistica.math.ts`, idênticos no backend e no frontend):

- Pearson: r = Σ(K − K̄)(k − k̄) / √[Σ(K − K̄)² · Σ(k − k̄)²]
- Teste t: t = r · √[(n − 2) / (1 − r²)], gl = n − 2, p bicaudal pela t de Student
- ANOVA da regressão: b = Σ(K − K̄)(k − k̄) / Σ(K − K̄)²; a = k̄ − b·K̄; SQreg = b·Σ(K − K̄)(k − k̄);
  SQres = SQtotal − SQreg; QM = SQ / GL (GL: 1, n − 2, n − 1); F = QMreg / QMres, p pela F(1, n − 2)
- Estágio crítico (Podoler & Rogers, 1975): estágio de maior inclinação b
- Os p-valores usam a função beta incompleta regularizada (fração continuada) e lnGamma de Lanczos.
  São necessários ao menos 3 talhões com dados; casos degenerados não geram NaN (p = 1; ajuste perfeito: p = 0).

Testes: `cd sistema/backend && npm test` (rápido: `npm run test:rapido`).
O endpoint `POST /api/analise/calcular` também devolve `fatorChave`.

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
| POST | `/api/analise/calcular` | executa o motor da tabela de vida |

## Equipe

- Kawã Santos
- Pedro Lucas
  
