import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { IpsRecord, NumericIpsField } from '../types/ips';
import { VARIABLE_CATALOG } from '../utils/ipsParser';
import { computeDescriptiveStats, computeHistogram } from '../utils/logisticRegression';

interface DescriptiveViewProps {
  records: IpsRecord[];
  excludeAnomaly: boolean;
  onToggleExcludeAnomaly: (exclude: boolean) => void;
  onNavigateNext: () => void;
}

export const DescriptiveView: React.FC<DescriptiveViewProps> = ({
  records,
  excludeAnomaly,
  onToggleExcludeAnomaly,
  onNavigateNext,
}) => {
  const [selectedField, setSelectedField] = useState<NumericIpsField>('IGUAL_DUENO');

  const stats = useMemo(() => computeDescriptiveStats(records), [records]);
  const histogram = useMemo(
    () => computeHistogram(records, selectedField, 10),
    [records, selectedField]
  );

  const selectedMeta = VARIABLE_CATALOG.find((v) => v.key === selectedField) ?? VARIABLE_CATALOG[1];
  const selectedStat = stats.find((s) => s.field === selectedField) ?? stats[0];

  const maxBinTotal = Math.max(
    1,
    ...histogram.map((b) => b.countAlDia + b.countRetraso)
  );

  const totalAlDia = records.filter((r) => r.retrasos === 0).length;
  const totalRetraso = records.filter((r) => r.retrasos === 1).length;
  const total = records.length || 1;

  return (
    <div className="space-y-8">
      {/* Header & Data Audit Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Análisis Exploratorio Univariado y Bivariado</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">n = {records.length} IPS</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Al día: {totalAlDia} ({((totalAlDia / total) * 100).toFixed(1)}%)
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-rose-700">
                En retraso: {totalRetraso} ({((totalRetraso / total) * 100).toFixed(1)}%)
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Análisis Descriptivo de la Cartera IPS
            </h1>
            <p className="max-w-3xl text-sm text-slate-600">
              Comparación estadística entre instituciones que pagan a tiempo y aquellas que incurren en mora. Las diferencias más pronunciadas aparecen en la continuidad del dueño, el porcentaje de pasivos y la cartera en Insumos A.
            </p>
          </div>

          <button
            type="button"
            onClick={onNavigateNext}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 lg:self-auto"
          >
            <span>Continuar a Odds y Regresión</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Data Audit Note for MESES = -1 */}
        <div className="mt-5 flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs text-slate-700 sm:items-center">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 sm:mt-0" />
            <span>
              <strong className="font-semibold text-slate-900">Auditoría de calidad de datos:</strong> Se detectó 1 registro en la base original (fila #180, Tipo 2, en retraso) con valor atípico <span className="font-mono font-medium text-slate-900">MESES = -1</span>.
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-white p-1 border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => onToggleExcludeAnomaly(false)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                !excludeAnomaly
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Incluir todos
            </button>
            <button
              type="button"
              onClick={() => onToggleExcludeAnomaly(true)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                excludeAnomaly
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Depurar MESES = -1
            </button>
          </div>
        </div>
      </section>

      {/* Descriptive Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Tabla de Estadísticos Descriptivos y Contraste por Estado de Cartera
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Haz clic en cualquier fila para inspeccionar su histograma estratificado por retraso en el panel inferior.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Variable</th>
                <th className="px-3 py-3 text-right font-semibold">Mín</th>
                <th className="px-3 py-3 text-right font-semibold">Mediana</th>
                <th className="px-3 py-3 text-right font-semibold">Media</th>
                <th className="px-3 py-3 text-right font-semibold">Desv. Est.</th>
                <th className="px-3 py-3 text-right font-semibold">Máx</th>
                <th className="px-4 py-3 text-right font-semibold text-emerald-800">
                  Media Al Día (y=0)
                </th>
                <th className="px-5 py-3 text-right font-semibold text-rose-800">
                  Media Retraso (y=1)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.map((row) => {
                const isSelected = row.field === selectedField;
                return (
                  <tr
                    key={row.field}
                    onClick={() => setSelectedField(row.field)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{row.label}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {row.field} · {row.unit}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                      {row.min.toFixed(row.min % 1 === 0 ? 0 : 2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.median.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                      {row.mean.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                      {row.std.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                      {row.max.toFixed(row.max % 1 === 0 ? 0 : 2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-emerald-700">
                      {row.meanAlDia.toFixed(2)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-rose-700">
                      {row.meanRetraso.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Variable Histogram + Clinical Contrast */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Distribución Estratificada: {selectedMeta.label}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">{selectedMeta.description}</p>
            </div>
            <div className="flex items-center gap-4 text-xs shrink-0">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-600" />
                Al día (y = 0)
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-600" />
                En retraso (y = 1)
              </span>
            </div>
          </div>

          {/* Variable selector tabs */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {VARIABLE_CATALOG.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setSelectedField(v.key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedField === v.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {v.shortLabel}
              </button>
            ))}
          </div>

          {/* Stacked Clinical SVG Bar Chart */}
          <div className="mt-6">
            <div className="flex h-60 items-end gap-2 border-b border-slate-200 pb-2">
              {histogram.map((bin, idx) => {
                const totalBin = bin.countAlDia + bin.countRetraso;
                const hAlDia = (bin.countAlDia / maxBinTotal) * 100;
                const hRetraso = (bin.countRetraso / maxBinTotal) * 100;
                return (
                  <div
                    key={idx}
                    className="group relative flex h-full flex-1 flex-col items-center justify-end"
                  >
                    <div className="mb-1 text-[10px] font-mono text-slate-500 tabular-nums">
                      {totalBin > 0 ? totalBin : ''}
                    </div>
                    <div className="flex w-full max-w-[44px] flex-col justify-end overflow-hidden rounded-t-sm">
                      {bin.countRetraso > 0 && (
                        <div
                          style={{ height: `${Math.max(3, hRetraso * 1.9)}px` }}
                          className="w-full bg-rose-600 transition-opacity group-hover:opacity-85"
                          title={`En retraso: ${bin.countRetraso}`}
                        />
                      )}
                      {bin.countAlDia > 0 && (
                        <div
                          style={{ height: `${Math.max(3, hAlDia * 1.9)}px` }}
                          className="w-full bg-teal-600 transition-opacity group-hover:opacity-85"
                          title={`Al día: ${bin.countAlDia}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              {histogram.map((bin, idx) => (
                <div
                  key={idx}
                  className="flex-1 text-center font-mono text-[10px] text-slate-500 tabular-nums truncate"
                  title={bin.rangeLabel}
                >
                  {bin.rangeLabel}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Contrast Diagnostics Panel */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <div className="space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Brecha entre Grupos
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Comparación directa de promedios para <span className="font-semibold text-slate-900">{selectedMeta.label}</span> entre IPS cumplidas y en retraso.
            </p>

            <div className="space-y-3 pt-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-emerald-800">IPS Al Día (y = 0)</span>
                  <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                    {selectedStat.meanAlDia.toFixed(2)} {selectedStat.unit}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-emerald-600"
                    style={{
                      width: `${Math.min(
                        100,
                        (selectedStat.meanAlDia /
                          Math.max(selectedStat.meanAlDia, selectedStat.meanRetraso, 1)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-rose-800">IPS En Retraso (y = 1)</span>
                  <span className="font-mono font-semibold text-rose-800 tabular-nums">
                    {selectedStat.meanRetraso.toFixed(2)} {selectedStat.unit}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-rose-600"
                    style={{
                      width: `${Math.min(
                        100,
                        (selectedStat.meanRetraso /
                          Math.max(selectedStat.meanAlDia, selectedStat.meanRetraso, 1)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-900">Hallazgo clave del dataset:</strong>{' '}
            Las IPS en retraso tienen en promedio menos de la mitad de años con el mismo dueño (4,5 vs. 9,8 años), un 43% más de % pasivos sobre ventas (13,3% vs. 9,3%) y casi el doble de cartera en Insumos A (2,43M vs. 1,32M).
          </div>
        </div>
      </section>
    </div>
  );
};
