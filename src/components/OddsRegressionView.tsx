import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { IpsRecord, LogisticModel } from '../types/ips';

interface OddsRegressionViewProps {
  records: IpsRecord[];
  model: LogisticModel;
  onNavigateNext: () => void;
}

export const OddsRegressionView: React.FC<OddsRegressionViewProps> = ({
  records,
  model,
  onNavigateNext,
}) => {
  const [simVarKey, setSimVarKey] = useState<string>('cartera_actual_insumos_A');
  const [deltaUnits, setDeltaUnits] = useState<number>(2);

  const total = records.length || 1;
  const retrasos = records.filter((r) => r.retrasos === 1).length;
  const alDia = total - retrasos;
  const pBase = retrasos / total;
  const oddsBase = alDia > 0 ? retrasos / alDia : 0;
  const logitBase = Math.log(Math.max(1e-6, oddsBase));

  // Forest plot variables (exclude intercept and wide-CI TIPO_5 or keep all non-intercept with clamped view)
  const plotCoefs = useMemo(
    () => model.coefficients.filter((c) => c.key !== 'INTERCEPTO'),
    [model]
  );

  const simTargets = useMemo(
    () =>
      model.coefficients.filter((c) =>
        [
          'cartera_actual_insumos_A',
          'IGUAL_DUENO',
          'PORC_PASIVOS_VENTA_ANUAL',
          'AGNOS_DIRECCION_ACTUAL',
        ].includes(c.key)
      ),
    [model]
  );

  const activeSimCoef =
    simTargets.find((c) => c.key === simVarKey) ?? simTargets[0];

  const multiplier = activeSimCoef
    ? Math.pow(activeSimCoef.oddsRatio, deltaUnits)
    : 1;
  const newOdds = oddsBase * multiplier;
  const newProb = newOdds / (1 + newOdds);

  return (
    <div className="space-y-8">
      {/* Header & Mathematical Foundation */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Transformación Logit y Razón de Momios</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Pseudo-R² McFadden: {(model.pseudoR2 * 100).toFixed(1)}%</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">AIC: {model.aic.toFixed(1)}</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Odds en el Ejercicio y Parámetros de Regresión Logística
            </h1>
            <p className="max-w-3xl text-sm text-slate-600">
              Siguiendo la formulación generalizada <span className="font-mono text-xs text-slate-800">f(x) = ln(p / (1 - p))</span>, cada coeficiente <span className="font-mono text-xs text-slate-800">β</span> se transforma mediante <span className="font-mono text-xs text-slate-800">Exp(β)</span> en un Odds Ratio que cuantifica cómo cambian las probabilidades relativas de retraso ante cada unidad adicional.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateNext}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 lg:self-auto"
          >
            <span>Ver Tipos de IPS en Deuda</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Baseline Odds Formula Strip */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">1. Probabilidad Base P(y = 1)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {(pBase * 100).toFixed(2)}%
            </p>
            <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
              {retrasos} en retraso / {total} IPS totales
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">2. Odds Base = p / (1 - p)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-800 tabular-nums">
              {oddsBase.toFixed(4)}
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              1 IPS en mora por cada {(1 / Math.max(0.001, oddsBase)).toFixed(2)} al día
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">3. Logit Base = ln(Odds)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {logitBase.toFixed(4)}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Valor de partida antes de explicar con variables X
            </p>
          </div>
        </div>
      </section>

      {/* Regression Coefficients & Odds Ratios Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Estimación Máxima Verosimilitud (Prueba de Hipótesis H₀: β = 0 y Odds Ratios)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Categoría de referencia para tipo de institución: Tipo 1 (Ambulatoria Básica). Un Exp(β) &gt; 1 indica propensión positiva al retraso; Exp(β) &lt; 1 indica efecto protector.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Variable Predictora</th>
                <th className="px-3 py-3 text-right font-semibold">Coef. β</th>
                <th className="px-3 py-3 text-right font-semibold">Error Est.</th>
                <th className="px-3 py-3 text-right font-semibold">Estad. z</th>
                <th className="px-3 py-3 text-right font-semibold">p-valor</th>
                <th className="px-4 py-3 text-right font-semibold text-teal-900">
                  Exp(β) · Odds Ratio
                </th>
                <th className="px-3 py-3 text-right font-semibold">IC 95% Exp(β)</th>
                <th className="px-5 py-3 text-right font-semibold">Interpretación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {model.coefficients.map((c) => {
                const isIntercept = c.key === 'INTERCEPTO';
                const pctChange = (c.oddsRatio - 1) * 100;
                return (
                  <tr
                    key={c.key}
                    className={c.significant && !isIntercept ? 'bg-slate-50/60' : 'hover:bg-slate-50'}
                  >
                    <td className="px-5 py-3">
                      <span className="font-medium text-slate-900">{c.label}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                      {c.beta >= 0 ? `+${c.beta.toFixed(4)}` : c.beta.toFixed(4)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500">
                      {c.stdError.toFixed(4)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {c.zStat.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          c.pValue < 0.05
                            ? 'font-semibold text-teal-800'
                            : 'text-slate-500'
                        }
                      >
                        {c.pValue < 0.0001 ? '< 0,0001' : c.pValue.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={
                          isIntercept
                            ? 'text-slate-700'
                            : c.oddsRatio > 1
                              ? 'text-rose-700'
                              : 'text-emerald-700'
                        }
                      >
                        {c.oddsRatio.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[11px] tabular-nums text-slate-500">
                      [{c.ciLower.toFixed(2)} – {Math.min(99.9, c.ciUpper).toFixed(2)}]
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {isIntercept ? (
                        <span className="text-slate-500">Constante basal</span>
                      ) : !c.significant ? (
                        <span className="text-slate-500">No sig. (H₀ retenida)</span>
                      ) : c.oddsRatio > 1 ? (
                        <span className="font-medium text-rose-700">
                          Riesgo (+{pctChange.toFixed(1)}% odds / u)
                        </span>
                      ) : (
                        <span className="font-medium text-emerald-700">
                          Protector ({pctChange.toFixed(1)}% odds / u)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Forest Plot & Interactive Odds Multiplier Simulator */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Forest Plot */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Gráfico Forest de Odds Ratios Exp(β)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Escala logarítmica centrada en la línea neutra Exp(β) = 1,00. Los puntos a la derecha aumentan el riesgo de retraso; a la izquierda lo reducen.
            </p>
          </div>

          <div className="mt-5 space-y-3">
            {plotCoefs
              .filter((c) => c.key !== 'TIPO_5') // TIPO_5 has n=5 huge CI that distorts scale; explain below
              .map((c) => {
                // Map log(OR) in [-0.6, 0.8] to percentage 0..100
                const minLog = -0.65;
                const maxLog = 0.85;
                const toPct = (val: number) => {
                  const lv = Math.log(Math.max(0.2, Math.min(4, val)));
                  return Math.max(2, Math.min(98, ((lv - minLog) / (maxLog - minLog)) * 100));
                };
                const zeroPct = toPct(1.0);
                const pointPct = toPct(c.oddsRatio);
                const lowPct = toPct(c.ciLower);
                const highPct = toPct(c.ciUpper);

                return (
                  <div key={c.key} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-4 truncate font-medium text-slate-700" title={c.label}>
                      {c.label}
                    </div>
                    <div className="relative col-span-6 h-6 flex items-center">
                      {/* Neutral OR=1 line */}
                      <div
                        style={{ left: `${zeroPct}%` }}
                        className="absolute top-0 bottom-0 w-px bg-slate-300"
                      />
                      {/* Horizontal CI bar */}
                      <div
                        style={{
                          left: `${lowPct}%`,
                          width: `${Math.max(1, highPct - lowPct)}%`,
                        }}
                        className={`absolute h-[2px] ${
                          !c.significant
                            ? 'bg-slate-300'
                            : c.oddsRatio > 1
                              ? 'bg-rose-400'
                              : 'bg-emerald-500'
                        }`}
                      />
                      {/* OR Point */}
                      <div
                        style={{ left: `calc(${pointPct}% - 4px)` }}
                        className={`absolute h-2.5 w-2.5 rounded-full border border-white ${
                          !c.significant
                            ? 'bg-slate-400'
                            : c.oddsRatio > 1
                              ? 'bg-rose-600'
                              : 'bg-emerald-600'
                        }`}
                      />
                    </div>
                    <div className="col-span-2 text-right font-mono tabular-nums text-slate-700">
                      {c.oddsRatio.toFixed(2)}x
                    </div>
                  </div>
                );
              })}
          </div>
          <p className="mt-4 text-[11px] text-slate-500">
            Nota: Tipo 5 (n = 5 hospitales) presenta Exp(β) = {model.coefficients.find((c) => c.key === 'TIPO_5')?.oddsRatio.toFixed(2)} con intervalo amplio por tamaño muestral reducido y p &gt; 0,05.
          </p>
        </div>

        {/* Interactive Odds Multiplier Calculator */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Simulador Multiplicativo de Odds
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Evalúa cómo un cambio Δx en una variable significativa multiplica los Odds basales de la IPS.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Variable significativa
              </label>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {simTargets.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSimVarKey(t.key)}
                    className={`rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      simVarKey === t.key
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="truncate">{t.label}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      Exp(β) = {t.oddsRatio.toFixed(3)}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="delta-slider" className="font-semibold text-slate-700">
                  Variación Δx aplicada
                </label>
                <span className="font-mono font-semibold text-teal-800 tabular-nums">
                  {deltaUnits >= 0 ? `+${deltaUnits}` : deltaUnits} unidades
                </span>
              </div>
              <input
                id="delta-slider"
                type="range"
                min={-10}
                max={10}
                step={1}
                value={deltaUnits}
                onChange={(e) => setDeltaUnits(Number(e.target.value))}
                className="mt-2 w-full accent-teal-700"
              />
            </div>

            {activeSimCoef && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Factor multiplicador Exp(β)^Δx</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    ×{multiplier.toFixed(3)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Odds resultantes (desde {oddsBase.toFixed(3)})</span>
                  <span className="font-mono font-semibold text-teal-800 tabular-nums">
                    {newOdds.toFixed(3)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
                  <span className="font-medium text-slate-800">Nueva probabilidad estimada</span>
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      newProb > pBase ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {(newProb * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
