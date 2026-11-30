import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { IpsRecord, IpsTypeCode, LogisticModel } from '../types/ips';
import { IPS_TYPE_CATALOG } from '../utils/ipsParser';
import { computeIpsTypeSummaries, predictSingleIps } from '../utils/logisticRegression';

interface IpsTypesViewProps {
  records: IpsRecord[];
  model: LogisticModel;
  onNavigateNext: () => void;
  onInspectIpsInForecast: (record: IpsRecord) => void;
}

export const IpsTypesView: React.FC<IpsTypesViewProps> = ({
  records,
  model,
  onNavigateNext,
  onInspectIpsInForecast,
}) => {
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'all' | IpsTypeCode>('all');

  const summaries = useMemo(() => computeIpsTypeSummaries(records, model), [records, model]);

  // Rank from highest empirical probability to lowest
  const rankedByProb = useMemo(
    () => [...summaries].sort((a, b) => b.probabilidadEmpirica - a.probabilidadEmpirica),
    [summaries]
  );

  const filteredIpsCases = useMemo(() => {
    const subset =
      selectedTypeFilter === 'all'
        ? records
        : records.filter((r) => r.TIPO_ips === selectedTypeFilter);

    return subset
      .map((r) => ({
        record: r,
        pred: predictSingleIps(r, model),
      }))
      .sort((a, b) => b.pred.probability - a.pred.probability)
      .slice(0, 12);
  }, [records, model, selectedTypeFilter]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Análisis Segmentado por TIPO_ips</span>
              <span aria-hidden="true">·</span>
              <span>Paso 1: Probabilidad observada</span>
              <span aria-hidden="true">·</span>
              <span>Paso 2: Explicación con Regresión Logística</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Tipos de IPS con Mayor Propensión a Deuda y Retraso
            </h1>
            <p className="max-w-3xl text-sm text-slate-600">
              Primero cuantificamos la probabilidad empírica y los odds observados de mora para cada categoría de IPS; luego contrastamos estos resultados con la regresión logística para explicar qué variables explican la deuda en cada grupo.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateNext}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 lg:self-auto"
          >
            <span>Simular Pronóstico Individual</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* PASO 1: Probabilidad Primero */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="border-b border-slate-200 pb-4">
          <p className="text-xs font-semibold text-teal-700">Paso 1 · Probabilidad y Odds Empíricos</p>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
            ¿Qué tipos de IPS presentan mayor probabilidad observada de retraso?
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Al ordenar las 5 categorías por su tasa histórica de incumplimiento (<span className="font-mono text-slate-800">retrasos = 1</span>), las IPS <strong>Tipo 3</strong> (30,7%) y <strong>Tipo 4</strong> (30,6%) concentran la mayor probabilidad de caer en deuda.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          {rankedByProb.map((item) => {
            const pct = item.probabilidadEmpirica * 100;
            const isHighRisk = pct >= 28;
            return (
              <div
                key={item.tipo}
                className="grid grid-cols-1 items-center gap-4 rounded-lg border border-slate-200 p-4 lg:grid-cols-12"
              >
                <div className="lg:col-span-4">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {item.nombre}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.descripcion}</p>
                </div>

                <div className="lg:col-span-5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600 tabular-nums">
                      {item.retrasosCount} en retraso de {item.n} IPS ({item.sharePct.toFixed(1)}% muestra)
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        isHighRisk ? 'text-rose-700' : 'text-teal-800'
                      }`}
                    >
                      P = {pct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${Math.min(100, pct * 2.2)}%` }}
                      className={`h-full transition-all ${
                        isHighRisk ? 'bg-rose-600' : pct >= 24 ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 lg:col-span-3 lg:justify-end lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <p className="text-[11px] text-slate-500">Odds Empíricos</p>
                    <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {item.oddsEmpiricos.toFixed(3)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Riesgo Relativo</p>
                    <p
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isHighRisk ? 'text-rose-700' : 'text-slate-700'
                      }`}
                    >
                      {isHighRisk ? 'Riesgo Alto' : pct >= 24 ? 'Riesgo Medio' : 'Riesgo Base'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PASO 2: Explicación con la Regresión Logística */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-5">
          <p className="text-xs font-semibold text-sky-700">
            Paso 2 · Explicación mediante el Modelo de Regresión Logística
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
            ¿Por qué las IPS Tipo 3 y Tipo 4 lideran la probabilidad de deuda?
          </h2>
          <p className="mt-1 max-w-4xl text-xs leading-relaxed text-slate-600">
            Al ajustar la regresión logística multivariable, comprobamos que las probabilidades predichas medias replican con exactitud las observadas. Sin embargo, el mecanismo causal difiere: las <strong>Tipo 3</strong> combinan un efecto estructural positivo (<span className="font-mono">Exp(β) = {summaries.find((s) => s.tipo === 3)?.oddsRatioEstructural.toFixed(2)}</span>) con alta cartera en Insumos A, mientras que las <strong>Tipo 4</strong> alcanzan ~30,6% no por su etiqueta de tipo, sino porque tienen <strong>la menor permanencia del mismo dueño</strong> (5,2 años vs. 9,5 en Tipo 1) y <strong>los pasivos más altos</strong> (10,8%).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Tipo de IPS</th>
                <th className="px-3 py-3 text-right font-semibold">Prob. Observada</th>
                <th className="px-3 py-3 text-right font-semibold text-teal-900">
                  Prob. Predicha (Logit)
                </th>
                <th className="px-3 py-3 text-right font-semibold">Exp(β) Tipo (vs T1)</th>
                <th className="px-3 py-3 text-right font-semibold">Prom. Mismo Dueño</th>
                <th className="px-3 py-3 text-right font-semibold">Prom. % Pasivos</th>
                <th className="px-3 py-3 text-right font-semibold">Prom. Cart. A</th>
                <th className="px-5 py-3 text-right font-semibold">Prom. Ventas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaries.map((s) => (
                <tr key={s.tipo} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {s.nombre} <span className="font-mono text-slate-400">(n={s.n})</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {(s.probabilidadEmpirica * 100).toFixed(2)}%
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-teal-800">
                    {(s.probabilidadPredichaMedia * 100).toFixed(2)}%
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                    {s.tipo === 1 ? '1,00 (Ref.)' : s.oddsRatioEstructural.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                    {s.meanIgualDueno.toFixed(1)} años
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                    {s.meanPasivos.toFixed(1)}%
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                    {s.meanCarteraA.toFixed(2)} M
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                    {s.meanVentas.toFixed(1)} M
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top Risk IPS Explorer by Type */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Instituciones con Mayor Riesgo Predicho por la Regresión
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Filtra por tipo de IPS para auditar los 12 casos con mayor probabilidad de mora según la ecuación logística.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedTypeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos
            </button>
            {([1, 2, 3, 4, 5] as IpsTypeCode[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTypeFilter(t)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedTypeFilter === t
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tipo {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-semibold">IPS #</th>
                <th className="px-3 py-2.5 font-semibold">Tipo</th>
                <th className="px-3 py-2.5 text-right font-semibold">Mismo Dueño</th>
                <th className="px-3 py-2.5 text-right font-semibold">% Pasivos</th>
                <th className="px-3 py-2.5 text-right font-semibold">Cartera A</th>
                <th className="px-3 py-2.5 text-right font-semibold">Prob. Logit</th>
                <th className="px-3 py-2.5 text-right font-semibold">Real</th>
                <th className="px-5 py-2.5 text-right font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIpsCases.map(({ record, pred }) => (
                <tr key={record.id} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-mono text-slate-600 tabular-nums">
                    IPS-{record.id}
                  </td>
                  <td className="px-3 py-2.5 text-slate-800 whitespace-nowrap">
                    {IPS_TYPE_CATALOG[record.TIPO_ips].short}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {record.IGUAL_DUENO} a
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {record.PORC_PASIVOS_VENTA_ANUAL.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {record.cartera_actual_insumos_A.toFixed(2)} M
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-700 tabular-nums">
                    {(pred.probability * 100).toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                    {record.retrasos === 1 ? (
                      <span className="text-rose-700">En retraso</span>
                    ) : (
                      <span className="text-emerald-700">Al día</span>
                    )}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectIpsInForecast(record)}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline whitespace-nowrap"
                    >
                      Evaluar en Pronóstico
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
