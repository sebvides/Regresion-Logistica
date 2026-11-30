import React, { useMemo, useState } from 'react';
import { Download, RefreshCw, ArrowRight, Activity, Building2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { IpsRecord, LogisticModel, SyntheticScenario } from '../types/ips';
import { IPS_TYPE_CATALOG } from '../utils/ipsParser';
import { exportIpsToCsv, generateSyntheticIpsCohort, SYNTHETIC_SCENARIOS } from '../utils/syntheticGenerator';

interface ContextSyntheticViewProps {
  realRecords: IpsRecord[];
  baselineModel: LogisticModel;
  baselineAuc: number;
  syntheticRecords: IpsRecord[];
  includeSynthetic: boolean;
  onGenerateSynthetic: (records: IpsRecord[]) => void;
  onToggleIncludeSynthetic: (include: boolean) => void;
  onNavigateNext: () => void;
}

export const ContextSyntheticView: React.FC<ContextSyntheticViewProps> = ({
  realRecords,
  baselineModel,
  baselineAuc,
  syntheticRecords,
  includeSynthetic,
  onGenerateSynthetic,
  onToggleIncludeSynthetic,
  onNavigateNext,
}) => {
  const [scenario, setScenario] = useState<SyntheticScenario>('equilibrio');
  const [cohortSize, setCohortSize] = useState<number>(200);
  const [seedCounter, setSeedCounter] = useState<number>(1);

  const realStats = useMemo(() => {
    const n = realRecords.length;
    const retrasos = realRecords.filter((r) => r.retrasos === 1).length;
    const avgDueno = realRecords.reduce((a, r) => a + r.IGUAL_DUENO, 0) / (n || 1);
    const avgPasivos = realRecords.reduce((a, r) => a + r.PORC_PASIVOS_VENTA_ANUAL, 0) / (n || 1);
    const avgCartA = realRecords.reduce((a, r) => a + r.cartera_actual_insumos_A, 0) / (n || 1);
    return {
      n,
      retrasos,
      alDia: n - retrasos,
      tasaRetraso: (retrasos / (n || 1)) * 100,
      avgDueno,
      avgPasivos,
      avgCartA,
    };
  }, [realRecords]);

  const synthStats = useMemo(() => {
    const n = syntheticRecords.length;
    if (n === 0) return null;
    const retrasos = syntheticRecords.filter((r) => r.retrasos === 1).length;
    const avgDueno = syntheticRecords.reduce((a, r) => a + r.IGUAL_DUENO, 0) / n;
    const avgPasivos = syntheticRecords.reduce((a, r) => a + r.PORC_PASIVOS_VENTA_ANUAL, 0) / n;
    const avgCartA = syntheticRecords.reduce((a, r) => a + r.cartera_actual_insumos_A, 0) / n;
    return {
      n,
      retrasos,
      tasaRetraso: (retrasos / n) * 100,
      avgDueno,
      avgPasivos,
      avgCartA,
    };
  }, [syntheticRecords]);

  const handleGenerate = (nextScenario = scenario, nextSize = cohortSize, nextSeed = seedCounter) => {
    const generated = generateSyntheticIpsCohort(
      nextSize,
      nextScenario,
      baselineModel,
      4091 + nextSeed * 131
    );
    onGenerateSynthetic(generated);
  };

  return (
    <div className="space-y-8">
      {/* Clinical Hero Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between space-y-5 lg:col-span-7">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span>Sector Salud · Instituciones Prestadoras de Salud (IPS)</span>
                <span aria-hidden="true">·</span>
                <span>Base empírica carteraguia2017</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">n = {realStats.n} registros</span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                Diagnóstico de Cartera y Riesgo de Retraso en IPS mediante Regresión Logística
              </h1>
              <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600">
                Las Instituciones Prestadoras de Salud (IPS) operan entre ciclos prolongados de recaudo frente a aseguradoras (EPS) y la reposición continua de insumos médicos críticos. Este estudio modela la probabilidad binomial de que una IPS entre en mora (<span className="font-mono text-xs text-slate-800">retrasos = 1</span>) a partir de su antigüedad operativa, estabilidad de propiedad, ventas, pasivos y cartera en Insumos A y B.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onNavigateNext}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
              >
                <span>Explorar Análisis Descriptivo</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => exportIpsToCsv(realRecords, 'cartera_ips_real_852.csv')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-slate-500" />
                <span>Exportar Base Real (CSV)</span>
              </button>
            </div>
          </div>

          {/* Right side: Clinical Supply Chain & Financial Structure */}
          <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-6 lg:col-span-5">
            <div className="space-y-4">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Arquitectura Clínica-Financiera del Dataset
              </h2>
              <div className="space-y-3.5 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <Activity className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                  <div>
                    <p className="font-medium text-slate-900">Insumos Médicos Tipo A vs. Tipo B</p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      Los <span className="font-medium text-slate-800">Insumos A</span> (críticos y de alta rotación quirúrgica/farmacéutica) concentran el riesgo de iliquidez: la suma de ambas carteras equivale a <span className="font-mono text-[11px] text-slate-800">Ventas × %Pasivos</span>.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                  <div>
                    <p className="font-medium text-slate-900">Estabilidad Institucional (Gobierno y Sede)</p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      Variables <span className="font-mono text-[11px] text-slate-800">IGUAL_DUENO</span> y <span className="font-mono text-[11px] text-slate-800">AGNOS_DIRECCION_ACTUAL</span> miden el arraigo patrimonial frente a los <span className="font-mono text-[11px] text-slate-800">MESES</span> operando.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-medium text-slate-900">Variable Respuesta Binomial</p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      <span className="font-mono text-[11px] text-slate-800">retrasos = 1</span> indica mora activa en cartera; <span className="font-mono text-[11px] text-slate-800">retrasos = 0</span> indica cumplimiento al día.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-5 border-t border-slate-200 pt-3 text-xs text-slate-500">
              Nota metodológica: La clasificación sigue el flujo de regresión logística binaria <span className="font-mono text-slate-700">p = 1 / (1 + e⁻ᶻ)</span>.
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-Column KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Muestra Histórica IPS</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {realStats.n}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            5 tipos de IPS · 8 variables predictoras
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">IPS En Retraso (y = 1)</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-rose-700 tabular-nums">
            {realStats.retrasos}{' '}
            <span className="text-base font-medium text-rose-600">
              ({realStats.tasaRetraso.toFixed(1)}%)
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Clase minoritaria objetivo del pronóstico
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">IPS Al Día (y = 0)</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
            {realStats.alDia}{' '}
            <span className="text-base font-medium text-emerald-600">
              ({(100 - realStats.tasaRetraso).toFixed(1)}%)
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Desbalance observado de 3,41 : 1
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Capacidad Discriminante (AUC)</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-teal-800 tabular-nums">
            {baselineAuc.toFixed(3)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Curva COR sobre datos reales
          </p>
        </div>
      </section>

      {/* Interactive Synthetic Data Generator for Sector Context */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-teal-700">
              Simulación de Cohorte Sectorial
            </p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Generador de Data Sintética del Sector IPS
            </h2>
            <p className="max-w-3xl text-sm text-slate-600">
              Genera nuevas IPS sintéticas calibradas a la estructura matemática real del sector (<span className="font-mono text-xs text-slate-800">Cartera A + B ≈ Ventas × %Pasivos</span>) para probar escenarios de estrés financiero en aseguradoras o rotación directiva.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextSeed = seedCounter + 1;
                setSeedCounter(nextSeed);
                handleGenerate(scenario, cohortSize, nextSeed);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Generar Cohorte Sintética</span>
            </button>
            {syntheticRecords.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  exportIpsToCsv(
                    syntheticRecords,
                    `ips_sintetica_${scenario}_${syntheticRecords.length}.csv`
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar Sintética</span>
              </button>
            )}
          </div>
        </div>

        {/* Controls Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Escenario del Sector Salud
              </label>
              <div className="mt-2 space-y-2">
                {(Object.keys(SYNTHETIC_SCENARIOS) as SyntheticScenario[]).map((key) => {
                  const sc = SYNTHETIC_SCENARIOS[key];
                  const active = scenario === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setScenario(key);
                        handleGenerate(key, cohortSize, seedCounter);
                      }}
                      className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-teal-700 bg-teal-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{sc.label}</span>
                        <span className="text-xs font-medium text-teal-800">{sc.subtitle}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{sc.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Tamaño de cohorte sintética
                </span>
                <div className="mt-2 flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {[50, 150, 200, 500].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setCohortSize(size);
                        handleGenerate(scenario, size, seedCounter);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-medium tabular-nums transition-colors ${
                        cohortSize === size
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {size} IPS
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={includeSynthetic}
                  onChange={(e) => onToggleIncludeSynthetic(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>Combinar con los 852 datos reales en Descriptivo</span>
              </label>
            </div>
          </div>

          {/* Right side: Real vs Synthetic Comparison + Preview Table */}
          <div className="space-y-5 lg:col-span-7">
            {synthStats && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">Tasa Retraso Sintética</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                    {synthStats.tasaRetraso.toFixed(1)}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    Real: {realStats.tasaRetraso.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">Prom. Mismo Dueño</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                    {synthStats.avgDueno.toFixed(1)} a
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    Real: {realStats.avgDueno.toFixed(1)} a
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">Prom. % Pasivos</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                    {synthStats.avgPasivos.toFixed(1)}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    Real: {realStats.avgPasivos.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">Prom. Cartera Insumos A</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                    {synthStats.avgCartA.toFixed(2)} M
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    Real: {realStats.avgCartA.toFixed(2)} M
                  </p>
                </div>
              </div>
            )}

            {includeSynthetic && (
              <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Modo combinado activo: la pestaña Descriptivo y Modelos incorporan {realStats.n} reales + {syntheticRecords.length} sintéticas ({realStats.n + syntheticRecords.length} IPS totales).
                </span>
              </div>
            )}

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-700">
                  Muestra de registros sintéticos generados ({syntheticRecords.length} total)
                </span>
                <span className="text-[11px] text-slate-500">
                  Primeras 7 IPS de la cohorte
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-white text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">ID</th>
                      <th className="px-3 py-2 font-medium">Tipo IPS</th>
                      <th className="px-3 py-2 text-right font-medium">Meses</th>
                      <th className="px-3 py-2 text-right font-medium">Mismo Dueño</th>
                      <th className="px-3 py-2 text-right font-medium">Ventas</th>
                      <th className="px-3 py-2 text-right font-medium">% Pasivos</th>
                      <th className="px-3 py-2 text-right font-medium">Cart. A</th>
                      <th className="px-3 py-2 text-right font-medium">Cart. B</th>
                      <th className="px-3 py-2 text-right font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {syntheticRecords.slice(0, 7).map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">
                          S-{r.id - 9000}
                        </td>
                        <td className="px-3 py-2 text-slate-800 whitespace-nowrap">
                          {IPS_TYPE_CATALOG[r.TIPO_ips].short}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.MESES}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.IGUAL_DUENO} a</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.VENTAS_MENS_PROMEDIO.toFixed(0)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.PORC_PASIVOS_VENTA_ANUAL.toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.cartera_actual_insumos_A.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.cartera_actual_insumos_B.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-medium whitespace-nowrap">
                          {r.retrasos === 1 ? (
                            <span className="text-rose-700">En retraso</span>
                          ) : (
                            <span className="text-emerald-700">Al día</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
