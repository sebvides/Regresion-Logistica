import React, { useMemo, useState } from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { BalancingStrategy, IpsRecord } from '../types/ips';
import { evaluateModelOnRecords, fitLogisticRegression } from '../utils/logisticRegression';

interface BalancingViewProps {
  records: IpsRecord[];
  onNavigateToForecast: () => void;
}

const STRATEGY_INFO: Array<{
  id: BalancingStrategy;
  title: string;
  subtitle: string;
  description: string;
}> = [
  {
    id: 'none',
    title: 'Sin Balanceo (Base)',
    subtitle: '77,3% vs 22,7%',
    description:
      'Entrenamiento estándar sobre la muestra desbalanceada. Maximiza la Accuracy global pero deja sin detectar más de la mitad de las IPS en mora.',
  },
  {
    id: 'class_weight',
    title: 'Pesos Balanceados',
    subtitle: 'Ponderación inversa 50/50',
    description:
      'Penaliza 3,41x más los errores sobre la clase minoritaria (retrasos = 1) sin generar registros artificiales.',
  },
  {
    id: 'smote',
    title: 'SMOTE Sintético',
    subtitle: 'Sobremuestreo k-NN (659 vs 659)',
    description:
      'Genera vecinos sintéticos de IPS en retraso mediante interpolación k-NN hasta equilibrar ambas clases al 50%.',
  },
  {
    id: 'undersample',
    title: 'Submuestreo (Undersampling)',
    subtitle: 'Reducción mayoría (193 vs 193)',
    description:
      'Recorta aleatoriamente las IPS cumplidas a 193 para igualar a la clase en retraso. Útil en bases grandes, aunque sacrifica información histórica.',
  },
];

export const BalancingView: React.FC<BalancingViewProps> = ({
  records,
  onNavigateToForecast,
}) => {
  const [activeStrategy, setActiveStrategy] = useState<BalancingStrategy>('smote');

  const comparisons = useMemo(() => {
    return STRATEGY_INFO.map((st) => {
      const model = fitLogisticRegression(records, st.id);
      // Always evaluate on the original empirical cohort at standard threshold 0.50
      const evalRes = evaluateModelOnRecords(records, model, 0.5);
      return {
        ...st,
        model,
        evalRes,
      };
    });
  }, [records]);

  const baseline = comparisons[0];
  const selected = comparisons.find((c) => c.id === activeStrategy) ?? comparisons[1];

  const totalPos = records.filter((r) => r.retrasos === 1).length;
  const totalNeg = records.length - totalPos;

  return (
    <div className="space-y-8">
      {/* Header: Diagnosis of Class Imbalance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Recomendación Metodológica para Siguientes Pasos</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Desbalance original: {totalNeg} Al día vs. {totalPos} En retraso</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Balanceo de Clases para Mejorar la Detección de IPS en Mora
            </h1>
            <p className="max-w-3xl text-sm text-slate-600">
              Tal como advierte el material de clase sobre datos desbalanceados, una Accuracy alta ({(baseline.evalRes.confusion.accuracy * 100).toFixed(1)}%) puede ocultar un fracaso operativo: el modelo sin balancear solo detecta el <strong className="text-rose-700">{(baseline.evalRes.confusion.recall * 100).toFixed(1)}%</strong> de las IPS que realmente entran en retraso (omite {baseline.evalRes.confusion.fn} casos críticos).
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToForecast}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 lg:self-auto"
          >
            <span>Volver al Simulador de Pronóstico</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Live Experimental Comparison Across 4 Strategies */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Experimento Comparativo sobre la Cartera IPS (Umbral estándar τ = 0,50)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Selecciona una técnica de balanceo para comparar su impacto real sobre los mismos {records.length} registros históricos de IPS.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {comparisons.map((item) => {
            const isSelected = item.id === activeStrategy;
            const cm = item.evalRes.confusion;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveStrategy(item.id)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-teal-700 bg-teal-50/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">{item.subtitle}</div>
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-3 text-xs">
                  <div>
                    <span className="block text-[11px] text-slate-500">Recall (Mora)</span>
                    <span
                      className={`font-mono text-base font-bold tabular-nums ${
                        cm.recall > 0.7 ? 'text-teal-800' : 'text-rose-700'
                      }`}
                    >
                      {(cm.recall * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">F1-Score</span>
                    <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {(cm.f1Score * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Detailed Side-by-Side Comparison: Baseline vs Selected Strategy */}
        <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Contraste Directo: Sin Balanceo vs. {selected.title}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">{selected.description}</p>

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Métrica de Clasificación</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Sin Balanceo</th>
                    <th className="px-4 py-2.5 text-right font-semibold text-teal-900">
                      {selected.title}
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">Cambio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    {
                      label: 'Exhaustividad / Recall (IPS en mora detectadas)',
                      vBase: baseline.evalRes.confusion.recall * 100,
                      vNew: selected.evalRes.confusion.recall * 100,
                      suffix: '%',
                    },
                    {
                      label: 'F1-Score (Media armónica Precisión-Recall)',
                      vBase: baseline.evalRes.confusion.f1Score * 100,
                      vNew: selected.evalRes.confusion.f1Score * 100,
                      suffix: '%',
                    },
                    {
                      label: 'Precisión (Confiabilidad alerta positiva)',
                      vBase: baseline.evalRes.confusion.precision * 100,
                      vNew: selected.evalRes.confusion.precision * 100,
                      suffix: '%',
                    },
                    {
                      label: 'Accuracy Global',
                      vBase: baseline.evalRes.confusion.accuracy * 100,
                      vNew: selected.evalRes.confusion.accuracy * 100,
                      suffix: '%',
                    },
                    {
                      label: 'Falsos Negativos (IPS en mora no detectadas)',
                      vBase: baseline.evalRes.confusion.fn,
                      vNew: selected.evalRes.confusion.fn,
                      suffix: ' IPS',
                      invertGood: true,
                    },
                  ].map((row) => {
                    const diff = row.vNew - row.vBase;
                    const isPositiveGood = row.invertGood ? diff <= 0 : diff >= 0;
                    return (
                      <tr key={row.label} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-slate-800">{row.label}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">
                          {row.suffix === '%' ? row.vBase.toFixed(1) : row.vBase}
                          {row.suffix}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-teal-900">
                          {row.suffix === '%' ? row.vNew.toFixed(1) : row.vNew}
                          {row.suffix}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                            diff === 0
                              ? 'text-slate-400'
                              : isPositiveGood
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {diff > 0 ? '+' : ''}
                          {row.suffix === '%' ? diff.toFixed(1) : diff}
                          {row.suffix === '%' ? ' pp' : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Visual Bar Comparison */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-5 lg:col-span-6">
            <div className="space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Efecto del Balanceo en la Captura de Cartera Vencida
              </h3>

              {[
                {
                  label: 'Sensibilidad / Recall (Detección de mora)',
                  base: baseline.evalRes.confusion.recall * 100,
                  sel: selected.evalRes.confusion.recall * 100,
                },
                {
                  label: 'F1-Score (Equilibrio Precisión vs. Recall)',
                  base: baseline.evalRes.confusion.f1Score * 100,
                  sel: selected.evalRes.confusion.f1Score * 100,
                },
                {
                  label: 'Precisión',
                  base: baseline.evalRes.confusion.precision * 100,
                  sel: selected.evalRes.confusion.precision * 100,
                },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{bar.label}</span>
                    <span className="font-mono text-slate-700 tabular-nums">
                      {bar.base.toFixed(1)}% →{' '}
                      <strong className="text-teal-800">{bar.sel.toFixed(1)}%</strong>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        style={{ width: `${bar.base}%` }}
                        className="h-full bg-slate-400"
                        title={`Base: ${bar.base.toFixed(1)}%`}
                      />
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        style={{ width: `${bar.sel}%` }}
                        className="h-full bg-teal-600 transition-all"
                        title={`${selected.title}: ${bar.sel.toFixed(1)}%`}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-5 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600">
              <strong className="text-slate-900">Interpretación financiera:</strong> En cartera hospitalaria, omitir una IPS que caerá en mora (Falso Negativo) genera pérdida directa de capital de trabajo; un modelo balanceado eleva el Recall de ~43,5% a ~80%+ a cambio de mayor revisión preventiva sobre falsos positivos.
            </p>
          </div>
        </div>
      </section>

      {/* Recommended Next Steps Roadmap */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Sugerencias para Siguientes Pasos en el Modelado de Cartera IPS
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Hoja de ruta metodológica recomendada para llevar este ejercicio académico a producción clínica-financiera:
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01. Balanceo con SMOTE + Pesos',
              detail:
                'Aplicar SMOTE exclusivamente dentro de cada pliegue de entrenamiento (nunca sobre validación) para evitar fuga de datos y subir el F1-Score por encima del 60%.',
            },
            {
              step: '02. Validación Cruzada (k-Fold)',
              detail:
                'Implementar validación cruzada estratificada (k = 5 o k = 10, como en la guía de clase) para estabilizar las métricas especialmente en estratos pequeños como Tipo 5.',
            },
            {
              step: '03. Umbral por Costo Esperado',
              detail:
                'Sustituir el corte fijo τ = 0,50 por una matriz de ganancia neta que pondere el costo de provisión de cartera incobrable frente al margen de venta en Insumos A.',
            },
            {
              step: '04. Depuración y Nuevas Variables',
              detail:
                'Corregir en origen anomalías como MESES = -1 e incorporar días promedio de giro de EPS y concentración de pagadores para mejorar el Pseudo-R².',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-teal-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  {item.step}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
