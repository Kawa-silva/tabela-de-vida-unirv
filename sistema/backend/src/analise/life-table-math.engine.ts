import { Injectable } from '@nestjs/common';
import {
  computeCompleteAnalysis,
  computeLifeTableForPlot,
  computeMeanLifeTable,
  FaseInput,
  OpcoesCalculo,
  TabelaMedia,
  TabelaVidaTalhao,
  TalhaoInput,
} from './life-table.math';
import { AnaliseFatorChave, computeKeyFactorAnalysis, ResultadoAnaliseCompleta } from './fator-chave.math';
import { computeCriticalityRanking, RankingCriticidade } from './ranking.math';

/**
 * LifeTableMathEngine — serviço injetável que expõe o motor matemático da tabela de vida.
 * As fórmulas ficam em life-table.math.ts (funções puras, testáveis e reaproveitadas no frontend).
 *
 * Entrega 1: tabela por talhão (RF010) e tabela média + MIx (RF011).
 * Entrega 2: matriz de k, Pearson, ANOVA e estágio crítico (fator-chave) em fator-chave.math.ts.
 * Entrega 3: ranking de criticidade pelos 4 critérios em ranking.math.ts.
 */
@Injectable()
export class LifeTableMathEngine {
  computeLifeTableForPlot(talhao: TalhaoInput, fases: FaseInput[], opcoes?: OpcoesCalculo): TabelaVidaTalhao {
    return computeLifeTableForPlot(talhao, fases, opcoes);
  }

  computeMeanLifeTable(talhoes: TalhaoInput[], fases: FaseInput[], opcoes?: OpcoesCalculo): TabelaMedia {
    return computeMeanLifeTable(talhoes, fases, opcoes);
  }

  computeKeyFactorAnalysis(tabelas: TabelaVidaTalhao[]): AnaliseFatorChave {
    return computeKeyFactorAnalysis(tabelas);
  }

  computeCriticalityRanking(fatorChave: AnaliseFatorChave, tabelaMedia: TabelaMedia): RankingCriticidade {
    return computeCriticalityRanking(fatorChave, tabelaMedia);
  }

  computeCompleteAnalysis(talhoes: TalhaoInput[], fases: FaseInput[], opcoes?: OpcoesCalculo): ResultadoAnaliseCompleta {
    const base = computeCompleteAnalysis(talhoes, fases, opcoes);
    const fatorChave = computeKeyFactorAnalysis(base.tabelasPorTalhao);
    return { ...base, fatorChave, ranking: computeCriticalityRanking(fatorChave, base.tabelaMedia) };
  }
}
