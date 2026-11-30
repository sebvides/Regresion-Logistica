import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { IpsPredictionInput, IpsRecord, IpsTypeCode, LogisticModel } from '../types/ips';
import { IPS_TYPE_CATALOG } from '../utils/ipsParser';
import { evaluateModelOnRecords, predictSingleIps } from '../utils/logisticRegression';

interface ForecastViewProps {
  records: IpsRecord[];
  model: LogisticModel;
  initialInput: IpsPredictionInput;
  onNavigateNext: () => void;
}

const PRESET_PROFILES: Array<{ label: string; input: IpsPredictionInput }> = [
  {
    label: 'Tipo 3 Alto Riesgo',
    input: {
      MESES: 36,
      TIPO_ips: 3,
      IGUAL_DUENO: 2,
      AGNOS_DIRECCION_ACTUAL: 3,
      VENTAS_MENS_PROMEDIO: 68,
      PORC_PASIVOS_VENTA_ANUAL: 21.5,
      cartera_actual_insumos_A: 5.8,
      cartera_actual_insumos_B: 8.8,
    },
  },
  {
    label: 'Tipo 1 Estable',
    input: {
      MESES: 42,
      TIPO_ips: 1,
      IGUAL_DUENO: 16,
      AGNOS_DIRECCION_ACTUAL: 14,
      VENTAS_MENS_PROMEDIO: 54,
      PORC_PASIVOS_VENTA_ANUAL: 5.2,
      cartera_actual_insumos_A: 0.75,
      cartera_actual_insumos_B: 2.05,
    },
  },
  {
    label: 'Caso Umbral (p ≈ 50%)',
    input: {
      MESES: 32,
      TIPO_ips: 2,
      IGUAL_DUENO: 4,
      AGNOS_DIRECCION_ACTUAL: 5,
      VENTAS_MENS_PROMEDIO: 40,
      PORC_PASIVOS_VENTA_ANUAL: 14.5,
      cartera_actual_insumos_A: 2.5,
      cartera_actual_insumos_B: 3.3,
    },
  },
];

export const ForecastView: React.FC<ForecastViewProps> = ({
  records,
  model,
  initialInput,
  onNavigateNext,
}) => {
  const [input, setInput] = useState<IpsPredictionInput>(initialInput);
  const [threshold, setThreshold] = useState<number>(0.5);

  useEffect(() => {
    setInput(initialInput);
  }, [initialInput]);

  const singlePrediction = useMemo(() => predictSingleIps(input, model), [input, model]);
  const evaluation = useMemo(
    () => evaluateModelOnRecords(records, model, threshold),
    [records, model, threshold]
  );

  const isDelayed = singlePrediction.probability >= threshold;

  const sigmoidPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const zVal = -6 + (12 * i) / 60;
      const pVal = 1 / (1 + Math.exp(-zVal));
      const x = 32 + ((zVal + 6) / 12) * 336;
      const y = 170 - pVal * 140;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const clampedZ = Math.max(-6, Math.min(6, singlePrediction.z));
  const dotX = 32 + ((clampedZ + 6) / 12) * 336;
  const dotY = 170 - singlePrediction.probability * 140;
  const thrY = 170 - threshold * 140;

  const rocPath = useMemo(() => {
    return evaluation.rocPoints
      .map((pt, idx) => {
        const x = 35 + pt.fpr * 245;
        const y = 215 - pt.tpr * 190;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [evaluation.rocPoints]);

  const liftPath = useMemo(() => {
    return evaluation.liftPoints
      .map((pt, idx) => {
        const x = 35 + (pt.decilePct / 100) * 245;
        const y = 215 - (pt.capturedPct / 100) * 190;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [evaluation.liftPoints]);

  const cm = evaluation.confusion;

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Motor Predictivo de Regresión Logística</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Umbral de clasificación τ = {threshold.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">AUC = {evaluation.auc.toFixed(3)}</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Pronóstico de Retraso de Cartera por IPS y Evaluación del Modelo
            </h1>
            <p className="max-w-3xl text-sm text-slate-600">
              Ingresa los parámetros financieros y operativos de una IPS para pronosticar su probabilidad de quedar en retraso, visualizar su posición sobre la curva sigmoide y auditar las métricas de clasificación (Matriz de Confusión, Curva COR y Lift Chart).
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateNext}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 lg:self-auto"
          >
            <span>Ver Recomendación de Balanceo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Individual IPS Forecast Simulator */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Parámetros de la IPS a Evaluar
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_PROFILES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setInput(preset.input)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="tipo-ips-select" className="block text-xs font-semibold text-slate-700">
              Tipo de IPS (TIPO_ips)
            </label>
            <select
              id="tipo-ips-select"
              value={input.TIPO_ips}
              onChange={(e) =>
                setInput((prev) => ({ ...prev, TIPO_ips: Number(e.target.value) as IpsTypeCode }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {([1, 2, 3, 4, 5] as IpsTypeCode[]).map((t) => (
                <option key={t} value={t}>
                  {IPS_TYPE_CATALOG[t].nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">Años mismo dueño</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.IGUAL_DUENO} años
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={input.IGUAL_DUENO}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, IGUAL_DUENO: Number(e.target.value) }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">Años dirección actual</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.AGNOS_DIRECCION_ACTUAL} años
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={input.AGNOS_DIRECCION_ACTUAL}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    AGNOS_DIRECCION_ACTUAL: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">% Pasivos / venta anual</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.PORC_PASIVOS_VENTA_ANUAL.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={40}
                step={0.5}
                value={input.PORC_PASIVOS_VENTA_ANUAL}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    PORC_PASIVOS_VENTA_ANUAL: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">Cartera Insumos A</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.cartera_actual_insumos_A.toFixed(2)} M
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={0.25}
                value={input.cartera_actual_insumos_A}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    cartera_actual_insumos_A: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">Cartera Insumos B</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.cartera_actual_insumos_B.toFixed(2)} M
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={0.25}
                value={input.cartera_actual_insumos_B}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    cartera_actual_insumos_B: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">Ventas mensuales prom.</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.VENTAS_MENS_PROMEDIO} M
                </span>
              </div>
              <input
                type="range"
                min={13}
                max={250}
                step={1}
                value={input.VENTAS_MENS_PROMEDIO}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    VENTAS_MENS_PROMEDIO: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-700">Meses operando</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {input.MESES} meses
                </span>
              </div>
              <input
                type="range"
                min={18}
                max={56}
                step={1}
                value={input.MESES}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, MESES: Number(e.target.value) }))
                }
                className="mt-1.5 w-full accent-teal-700"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="threshold-slider" className="font-semibold text-slate-800">
                Umbral de decisión clínica-financiera (τ)
              </label>
              <span className="font-mono font-semibold text-teal-800 tabular-nums">
                p ≥ {threshold.toFixed(2)} ⇒ Retraso (ŷ = 1)
              </span>
            </div>
            <input
              id="threshold-slider"
              type="range"
              min={0.15}
              max={0.85}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-teal-700"
            />
          </div>
        </div>

        {/* Right: Sigmoid Curve & Forecast Output */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Resultado del Pronóstico</p>
              <div className="mt-1 flex items-baseline gap-3">
                <span
                  className={`font-mono text-4xl font-bold tabular-nums ${
                    isDelayed ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {(singlePrediction.probability * 100).toFixed(1)}%
                </span>
                <span className="text-xs font-semibold text-slate-700">
                  {isDelayed
                    ? 'Pronóstico: EN RETRASO (ŷ = 1)'
                    : 'Pronóstico: AL DÍA (ŷ = 0)'}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Odds pronosticados / Logit z</p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                Odds = {singlePrediction.odds.toFixed(3)} · z = {singlePrediction.z.toFixed(3)}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>Función Logística Sigmoide: p = 1 / (1 + e⁻ᶻ)</span>
              <span className="font-mono tabular-nums">z ∈ [-6, +6]</span>
            </div>
            <svg viewBox="0 0 400 195" className="w-full h-auto" role="img" aria-label="Curva sigmoide logística">
              <line x1="32" y1="30" x2="368" y2="30" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="32" y1="170" x2="368" y2="170" stroke="#cbd5e1" />
              <line x1="200" y1="25" x2="200" y2="175" stroke="#cbd5e1" />
              <line x1="32" y1={thrY} x2="368" y2={thrY} stroke="#d97706" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x="36" y={thrY - 4} fontSize="9" fill="#b45309" fontFamily="JetBrains Mono">
                Umbral τ={threshold.toFixed(2)}
              </text>
              <text x="8" y="34" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">1.0</text>
              <text x="8" y="103" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">0.5</text>
              <text x="8" y="173" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">0.0</text>
              <text x="195" y="188" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">z=0</text>
              <path d={sigmoidPath} fill="none" stroke="#0f766e" strokeWidth="2.5" />
              <line x1={dotX} y1={dotY} x2={dotX} y2="170" stroke={isDelayed ? '#be123c' : '#15803d'} strokeWidth="1" strokeDasharray="2 2" />
              <circle
                cx={dotX}
                cy={dotY}
                r="5.5"
                fill={isDelayed ? '#be123c' : '#15803d'}
                stroke="#ffffff"
                strokeWidth="2"
              />
            </svg>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Contribución de las principales variables al Logit (z)
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              {singlePrediction.breakdown
                .filter((b) => Math.abs(b.contribution) > 0.001)
                .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
                .slice(0, 6)
                .map((b) => (
                  <div
                    key={b.label}
                    className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-1.5"
                  >
                    <span className="truncate text-slate-600 pr-2">{b.label}</span>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        b.contribution >= 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {b.contribution >= 0 ? `+${b.contribution.toFixed(2)}` : b.contribution.toFixed(2)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </section>

      {/* Global Portfolio Confusion Matrix, ROC & Lift Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Métricas de Evaluación sobre toda la Base ({records.length} IPS) con Umbral τ = {threshold.toFixed(2)}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Mueve el umbral en el panel superior para observar cómo cambian en tiempo real la Matriz de Confusión, la Exhaustividad (Recall), la Precisión y la Tasa de Error Total (OER).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Confusion Matrix & Classification Metrics */}
          <div className="space-y-5 lg:col-span-5">
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-center text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold">Observado \ Pronóstico</th>
                    <th className="px-3 py-2.5 font-semibold">Retraso (ŷ=1)</th>
                    <th className="px-3 py-2.5 font-semibold">Al día (ŷ=0)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3 py-3 text-left font-semibold text-slate-800 bg-slate-50/50">
                      Real: Retraso (y=1)
                    </td>
                    <td className="px-3 py-3 bg-emerald-50/60">
                      <div className="font-mono text-lg font-bold text-emerald-800 tabular-nums">
                        {cm.tp}
                      </div>
                      <div className="text-[11px] text-emerald-700">Verdadero Positivo (TP)</div>
                    </td>
                    <td className="px-3 py-3 bg-rose-50/60">
                      <div className="font-mono text-lg font-bold text-rose-800 tabular-nums">
                        {cm.fn}
                      </div>
                      <div className="text-[11px] text-rose-700">Falso Negativo (FN)</div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-3 text-left font-semibold text-slate-800 bg-slate-50/50">
                      Real: Al día (y=0)
                    </td>
                    <td className="px-3 py-3 bg-amber-50/60">
                      <div className="font-mono text-lg font-bold text-amber-800 tabular-nums">
                        {cm.fp}
                      </div>
                      <div className="text-[11px] text-amber-700">Falso Positivo (FP)</div>
                    </td>
                    <td className="px-3 py-3 bg-emerald-50/40">
                      <div className="font-mono text-lg font-bold text-emerald-800 tabular-nums">
                        {cm.tn}
                      </div>
                      <div className="text-[11px] text-emerald-700">Verdadero Negativo (TN)</div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Accuracy</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {(cm.accuracy * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Precisión</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {(cm.precision * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Recall (Sensib.)</p>
                <p className="mt-1 font-mono text-lg font-semibold text-rose-700 tabular-nums">
                  {(cm.recall * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">F1-Score</p>
                <p className="mt-1 font-mono text-lg font-semibold text-teal-800 tabular-nums">
                  {(cm.f1Score * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Error Total (OER)</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-700 tabular-nums">
                  {(cm.oer * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Especificidad</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-700 tabular-nums">
                  {(cm.specificity * 100).toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          {/* Curva COR & Lift Chart */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {/* Curva COR */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">Curva COR (ROC)</h3>
                <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums">
                  AUC = {evaluation.auc.toFixed(3)}
                </span>
              </div>
              <svg viewBox="0 0 300 245" className="w-full h-auto" role="img" aria-label="Curva COR">
                <line x1="35" y1="25" x2="35" y2="215" stroke="#cbd5e1" />
                <line x1="35" y1="215" x2="280" y2="215" stroke="#cbd5e1" />
                <line x1="35" y1="215" x2="280" y2="25" stroke="#94a3b8" strokeDasharray="4 3" />
                <path d={rocPath} fill="none" stroke="#0f766e" strokeWidth="2.3" />
                <text x="100" y="236" fontSize="10" fill="#475569">1 - Especificidad (FPR)</text>
                <text x="8" y="130" fontSize="10" fill="#475569" transform="rotate(-90 12 130)">Sensibilidad (TPR)</text>
                <text x="10" y="30" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">1.0</text>
                <text x="10" y="217" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">0.0</text>
                <text x="266" y="227" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">1.0</text>
              </svg>
            </div>

            {/* Lift Chart */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">Lift Chart (Ganancia Acum.)</h3>
                <span className="font-mono text-xs font-semibold text-sky-800 tabular-nums">
                  Top 20% = {evaluation.liftPoints[2]?.capturedPct.toFixed(1)}%
                </span>
              </div>
              <svg viewBox="0 0 300 245" className="w-full h-auto" role="img" aria-label="Gráfico Lift">
                <line x1="35" y1="25" x2="35" y2="215" stroke="#cbd5e1" />
                <line x1="35" y1="215" x2="280" y2="215" stroke="#cbd5e1" />
                <line x1="35" y1="215" x2="280" y2="25" stroke="#94a3b8" strokeDasharray="4 3" />
                <path d={liftPath} fill="none" stroke="#0369a1" strokeWidth="2.3" />
                <text x="95" y="236" fontSize="10" fill="#475569">% Base ordenada por riesgo</text>
                <text x="8" y="135" fontSize="10" fill="#475569" transform="rotate(-90 12 135)">% Retrasos capturados</text>
                <text x="6" y="30" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">100%</text>
                <text x="14" y="217" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">0%</text>
                <text x="260" y="227" fontSize="9" fill="#64748b" fontFamily="JetBrains Mono">100%</text>
              </svg>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
