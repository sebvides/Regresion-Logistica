import {
  BalancingStrategy,
  ConfusionMetrics,
  DescriptiveStatRow,
  HistogramBin,
  IpsPredictionInput,
  IpsRecord,
  IpsTypeCode,
  IpsTypeSummary,
  LiftPoint,
  LogisticModel,
  ModelEvaluation,
  NumericIpsField,
  RegressionCoef,
  RocPoint,
} from '../types/ips';
import { IPS_TYPE_CATALOG, VARIABLE_CATALOG } from './ipsParser';

// Standard normal two-tailed p-value approximation via Abramowitz & Stegun erf
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? ans : 2 - ans;
}

function twoTailedPValue(z: number): number {
  return Math.min(1, Math.max(0, erfc(Math.abs(z) / Math.SQRT2)));
}

function mean(vals: number[]): number {
  if (vals.length === 0) return 0;
  return vals.reduce((acc, v) => acc + v, 0) / vals.length;
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const sorted = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function stdDev(vals: number[]): number {
  if (vals.length < 2) return 0;
  const m = mean(vals);
  const variance = vals.reduce((acc, v) => acc + (v - m) ** 2, 0) / (vals.length - 1);
  return Math.sqrt(variance);
}

export function computeDescriptiveStats(records: IpsRecord[]): DescriptiveStatRow[] {
  const alDia = records.filter((r) => r.retrasos === 0);
  const retraso = records.filter((r) => r.retrasos === 1);

  return VARIABLE_CATALOG.map((meta) => {
    const vals = records.map((r) => r[meta.key]);
    const vals0 = alDia.map((r) => r[meta.key]);
    const vals1 = retraso.map((r) => r[meta.key]);

    return {
      field: meta.key,
      label: meta.label,
      unit: meta.unit,
      n: vals.length,
      min: vals.length ? Math.min(...vals) : 0,
      max: vals.length ? Math.max(...vals) : 0,
      mean: mean(vals),
      median: median(vals),
      std: stdDev(vals),
      meanAlDia: mean(vals0),
      meanRetraso: mean(vals1),
    };
  });
}

export function computeHistogram(
  records: IpsRecord[],
  field: NumericIpsField,
  numBins = 10
): HistogramBin[] {
  if (records.length === 0) return [];
  const vals = records.map((r) => r[field]);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const span = rawMax - rawMin || 1;
  const step = span / numBins;

  const bins: HistogramBin[] = Array.from({ length: numBins }, (_, i) => {
    const bMin = rawMin + i * step;
    const bMax = i === numBins - 1 ? rawMax : rawMin + (i + 1) * step;
    return {
      rangeLabel:
        step >= 5
          ? `${Math.round(bMin)}–${Math.round(bMax)}`
          : `${bMin.toFixed(1)}–${bMax.toFixed(1)}`,
      min: bMin,
      max: bMax,
      countAlDia: 0,
      countRetraso: 0,
    };
  });

  for (const r of records) {
    const v = r[field];
    let idx = Math.floor((v - rawMin) / step);
    if (idx < 0) idx = 0;
    if (idx >= numBins) idx = numBins - 1;
    if (r.retrasos === 1) {
      bins[idx].countRetraso += 1;
    } else {
      bins[idx].countAlDia += 1;
    }
  }

  return bins;
}

// Deterministic seeded PRNG for reproducible SMOTE / undersampling
function createRng(seed = 2026) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildFeatureVector(r: IpsPredictionInput): number[] {
  return [
    1.0,
    r.MESES,
    r.TIPO_ips === 2 ? 1.0 : 0.0,
    r.TIPO_ips === 3 ? 1.0 : 0.0,
    r.TIPO_ips === 4 ? 1.0 : 0.0,
    r.TIPO_ips === 5 ? 1.0 : 0.0,
    r.IGUAL_DUENO,
    r.AGNOS_DIRECCION_ACTUAL,
    r.VENTAS_MENS_PROMEDIO,
    r.PORC_PASIVOS_VENTA_ANUAL,
    r.cartera_actual_insumos_A,
    r.cartera_actual_insumos_B,
  ];
}

const FEATURE_LABELS: Array<{ key: string; label: string }> = [
  { key: 'INTERCEPTO', label: 'Intercepto (β₀)' },
  { key: 'MESES', label: 'Meses operando' },
  { key: 'TIPO_2', label: 'Tipo 2 · Diagnóstico (vs Tipo 1)' },
  { key: 'TIPO_3', label: 'Tipo 3 · Clínica Esp. (vs Tipo 1)' },
  { key: 'TIPO_4', label: 'Tipo 4 · Domiciliaria (vs Tipo 1)' },
  { key: 'TIPO_5', label: 'Tipo 5 · Hospital (vs Tipo 1)' },
  { key: 'IGUAL_DUENO', label: 'Años con mismo dueño' },
  { key: 'AGNOS_DIRECCION_ACTUAL', label: 'Años en dirección actual' },
  { key: 'VENTAS_MENS_PROMEDIO', label: 'Ventas mensuales promedio' },
  { key: 'PORC_PASIVOS_VENTA_ANUAL', label: '% Pasivos / venta anual' },
  { key: 'cartera_actual_insumos_A', label: 'Cartera actual Insumos A' },
  { key: 'cartera_actual_insumos_B', label: 'Cartera actual Insumos B' },
];

function invertMatrix(M: number[][]): number[][] {
  const n = M.length;
  const A = M.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
    }
    [A[i], A[piv]] = [A[piv], A[i]];

    const div = Math.abs(A[i][i]) > 1e-10 ? A[i][i] : 1e-10;
    for (let j = 0; j < 2 * n; j++) A[i][j] /= div;

    for (let r = 0; r < n; r++) {
      if (r !== i) {
        const fac = A[r][i];
        for (let j = 0; j < 2 * n; j++) {
          A[r][j] -= fac * A[i][j];
        }
      }
    }
  }

  return A.map((row) => row.slice(n));
}

function applySmote(records: IpsRecord[], seed = 2026): IpsRecord[] {
  const rng = createRng(seed);
  const maj = records.filter((r) => r.retrasos === 0);
  const min = records.filter((r) => r.retrasos === 1);
  if (min.length === 0 || min.length >= maj.length) return records;

  const needed = maj.length - min.length;
  const syntheticMin: IpsRecord[] = [];

  // Normalize numeric features for k-NN distance
  const keys: NumericIpsField[] = [
    'MESES',
    'IGUAL_DUENO',
    'AGNOS_DIRECCION_ACTUAL',
    'VENTAS_MENS_PROMEDIO',
    'PORC_PASIVOS_VENTA_ANUAL',
    'cartera_actual_insumos_A',
    'cartera_actual_insumos_B',
  ];

  const scales = keys.map((k) => Math.max(1e-6, stdDev(min.map((r) => r[k]))));

  for (let s = 0; s < needed; s++) {
    const baseIdx = Math.floor(rng() * min.length);
    const base = min[baseIdx];

    // Find 5 nearest neighbors in minority class
    const dists = min
      .map((cand, idx) => {
        if (idx === baseIdx) return { idx, d: Infinity };
        let sumSq = 0;
        for (let k = 0; k < keys.length; k++) {
          const diff = (base[keys[k]] - cand[keys[k]]) / scales[k];
          sumSq += diff * diff;
        }
        return { idx, d: sumSq };
      })
      .sort((a, b) => a.d - b.d);

    const kPool = dists.slice(0, Math.min(5, dists.length));
    const neighbor = min[kPool[Math.floor(rng() * kPool.length)].idx];
    const alpha = rng();

    syntheticMin.push({
      id: 10000 + s,
      MESES: Math.max(1, Math.round(base.MESES + alpha * (neighbor.MESES - base.MESES))),
      TIPO_ips: rng() < 0.5 ? base.TIPO_ips : neighbor.TIPO_ips,
      IGUAL_DUENO: Number((base.IGUAL_DUENO + alpha * (neighbor.IGUAL_DUENO - base.IGUAL_DUENO)).toFixed(1)),
      AGNOS_DIRECCION_ACTUAL: Number(
        (
          base.AGNOS_DIRECCION_ACTUAL +
          alpha * (neighbor.AGNOS_DIRECCION_ACTUAL - base.AGNOS_DIRECCION_ACTUAL)
        ).toFixed(1)
      ),
      VENTAS_MENS_PROMEDIO: Number(
        (
          base.VENTAS_MENS_PROMEDIO +
          alpha * (neighbor.VENTAS_MENS_PROMEDIO - base.VENTAS_MENS_PROMEDIO)
        ).toFixed(2)
      ),
      PORC_PASIVOS_VENTA_ANUAL: Number(
        (
          base.PORC_PASIVOS_VENTA_ANUAL +
          alpha * (neighbor.PORC_PASIVOS_VENTA_ANUAL - base.PORC_PASIVOS_VENTA_ANUAL)
        ).toFixed(2)
      ),
      cartera_actual_insumos_A: Number(
        (
          base.cartera_actual_insumos_A +
          alpha * (neighbor.cartera_actual_insumos_A - base.cartera_actual_insumos_A)
        ).toFixed(2)
      ),
      cartera_actual_insumos_B: Number(
        (
          base.cartera_actual_insumos_B +
          alpha * (neighbor.cartera_actual_insumos_B - base.cartera_actual_insumos_B)
        ).toFixed(2)
      ),
      retrasos: 1,
      isSynthetic: true,
    });
  }

  return [...records, ...syntheticMin];
}

function applyUndersample(records: IpsRecord[], seed = 2026): IpsRecord[] {
  const rng = createRng(seed);
  const maj = [...records.filter((r) => r.retrasos === 0)];
  const min = records.filter((r) => r.retrasos === 1);
  if (min.length === 0 || maj.length <= min.length) return records;

  // Deterministic Fisher-Yates shuffle
  for (let i = maj.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [maj[i], maj[j]] = [maj[j], maj[i]];
  }

  return [...maj.slice(0, min.length), ...min];
}

export function fitLogisticRegression(
  records: IpsRecord[],
  strategy: BalancingStrategy = 'none'
): LogisticModel {
  let trainRecords = records;
  if (strategy === 'smote') {
    trainRecords = applySmote(records, 2026);
  } else if (strategy === 'undersample') {
    trainRecords = applyUndersample(records, 2026);
  }

  const n = trainRecords.length;
  const X = trainRecords.map(buildFeatureVector);
  const y = trainRecords.map((r) => r.retrasos);
  const p = X[0]?.length ?? 12;

  const posCount = y.filter((v) => v === 1).length;
  const negCount = n - posCount;

  const weights = trainRecords.map((r) => {
    if (strategy !== 'class_weight' || posCount === 0 || negCount === 0) return 1.0;
    return r.retrasos === 1 ? n / (2 * posCount) : n / (2 * negCount);
  });

  let beta = new Array(p).fill(0);
  const ridge = 1e-6; // Mild numerical stabilizer for small TIPO_5 stratum

  for (let iter = 0; iter < 45; iter++) {
    const g = new Array(p).fill(0);
    const H: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));

    for (let i = 0; i < n; i++) {
      let z = 0;
      for (let j = 0; j < p; j++) z += beta[j] * X[i][j];
      z = Math.max(-30, Math.min(30, z));
      const prob = 1 / (1 + Math.exp(-z));
      const w = weights[i];
      const diff = w * (y[i] - prob);
      const v = w * prob * (1 - prob);

      for (let j = 0; j < p; j++) {
        g[j] += diff * X[i][j];
        for (let k = 0; k < p; k++) {
          H[j][k] += v * X[i][j] * X[i][k];
        }
      }
    }

    for (let j = 0; j < p; j++) H[j][j] += ridge;

    const Hinv = invertMatrix(H);
    const step = new Array(p).fill(0);
    for (let j = 0; j < p; j++) {
      for (let k = 0; k < p; k++) step[j] += Hinv[j][k] * g[k];
    }

    beta = beta.map((b, j) => b + step[j]);
    const maxStep = Math.max(...step.map(Math.abs));
    if (maxStep < 1e-8) break;
  }

  // Final covariance & log-likelihood
  const Hfinal: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  let logLikelihood = 0;
  let weightedPos = 0;
  let totalWeight = 0;

  for (let i = 0; i < n; i++) {
    let z = 0;
    for (let j = 0; j < p; j++) z += beta[j] * X[i][j];
    z = Math.max(-30, Math.min(30, z));
    const prob = 1 / (1 + Math.exp(-z));
    const probC = Math.max(1e-12, Math.min(1 - 1e-12, prob));
    const w = weights[i];
    logLikelihood += w * (y[i] * Math.log(probC) + (1 - y[i]) * Math.log(1 - probC));
    weightedPos += w * y[i];
    totalWeight += w;
    const v = w * prob * (1 - prob);
    for (let j = 0; j < p; j++) {
      for (let k = 0; k < p; k++) {
        Hfinal[j][k] += v * X[i][j] * X[i][k];
      }
    }
  }
  for (let j = 0; j < p; j++) Hfinal[j][j] += ridge;
  const cov = invertMatrix(Hfinal);

  const pNull = Math.max(1e-12, Math.min(1 - 1e-12, weightedPos / Math.max(1, totalWeight)));
  const nullLogLikelihood =
    weightedPos * Math.log(pNull) + (totalWeight - weightedPos) * Math.log(1 - pNull);

  const coefficients: RegressionCoef[] = FEATURE_LABELS.map((meta, j) => {
    const b = beta[j];
    const se = Math.sqrt(Math.max(0, cov[j][j]));
    const zStat = se > 0 ? b / se : 0;
    const pValue = twoTailedPValue(zStat);
    const oddsRatio = Math.exp(Math.max(-20, Math.min(20, b)));
    const ciLower = Math.exp(Math.max(-20, Math.min(20, b - 1.96 * se)));
    const ciUpper = Math.exp(Math.max(-20, Math.min(20, b + 1.96 * se)));

    return {
      key: meta.key,
      label: meta.label,
      beta: b,
      stdError: se,
      zStat,
      pValue,
      oddsRatio,
      ciLower,
      ciUpper,
      significant: pValue < 0.05,
      direction: j === 0 ? 'neutral' : b > 0 ? 'risk' : 'protective',
    };
  });

  const pseudoR2 = nullLogLikelihood !== 0 ? 1 - logLikelihood / nullLogLikelihood : 0;
  const aic = 2 * p - 2 * logLikelihood;

  return {
    strategy,
    sampleSizeUsed: n,
    positiveCountUsed: posCount,
    negativeCountUsed: negCount,
    coefficients,
    logLikelihood,
    nullLogLikelihood,
    pseudoR2,
    aic,
    featureNames: FEATURE_LABELS.map((f) => f.label),
    betas: beta,
  };
}

export function predictSingleIps(
  input: IpsPredictionInput,
  model: LogisticModel
): {
  z: number;
  probability: number;
  odds: number;
  breakdown: Array<{ label: string; value: number; beta: number; contribution: number }>;
} {
  const vec = buildFeatureVector(input);
  let z = 0;
  const breakdown = vec.map((val, idx) => {
    const beta = model.betas[idx] ?? 0;
    const contribution = val * beta;
    z += contribution;
    return {
      label: model.featureNames[idx] ?? `Var ${idx}`,
      value: val,
      beta,
      contribution,
    };
  });

  const zClamped = Math.max(-30, Math.min(30, z));
  const probability = 1 / (1 + Math.exp(-zClamped));
  const odds = probability / Math.max(1e-9, 1 - probability);

  return { z, probability, odds, breakdown };
}

export function evaluateModelOnRecords(
  records: IpsRecord[],
  model: LogisticModel,
  threshold = 0.5
): ModelEvaluation {
  const scoredRecords = records.map((record) => {
    const res = predictSingleIps(record, model);
    return {
      record,
      prob: res.probability,
      odds: res.odds,
      z: res.z,
    };
  });

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;

  for (const item of scoredRecords) {
    const pred = item.prob >= threshold ? 1 : 0;
    const actual = item.record.retrasos;
    if (actual === 1 && pred === 1) tp++;
    else if (actual === 0 && pred === 1) fp++;
    else if (actual === 1 && pred === 0) fn++;
    else tn++;
  }

  const total = records.length || 1;
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const specificity = tn + fp > 0 ? tn / (tn + fp) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const oer = (fp + fn) / total;

  const confusion: ConfusionMetrics = {
    tp,
    fp,
    fn,
    tn,
    total: records.length,
    accuracy,
    precision,
    recall,
    specificity,
    f1Score,
    oer,
  };

  // Sort descending by predicted probability for ROC and Lift
  const sorted = [...scoredRecords].sort((a, b) => b.prob - a.prob);
  const totalP = records.filter((r) => r.retrasos === 1).length || 1;
  const totalN = records.filter((r) => r.retrasos === 0).length || 1;

  const rocPoints: RocPoint[] = [{ fpr: 0, tpr: 0, threshold: 1 }];
  let runTp = 0;
  let runFp = 0;
  let prevFpr = 0;
  let prevTpr = 0;
  let auc = 0;

  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].record.retrasos === 1) runTp++;
    else runFp++;
    const tpr = runTp / totalP;
    const fpr = runFp / totalN;
    auc += ((fpr - prevFpr) * (tpr + prevTpr)) / 2;
    prevFpr = fpr;
    prevTpr = tpr;
    if (i % 12 === 0 || i === sorted.length - 1) {
      rocPoints.push({ fpr, tpr, threshold: sorted[i].prob });
    }
  }

  const liftPoints: LiftPoint[] = [{ decilePct: 0, capturedPct: 0, randomPct: 0, lift: 1, hits: 0 }];
  for (let d = 1; d <= 10; d++) {
    const k = Math.max(1, Math.floor((sorted.length * d) / 10));
    const hits = sorted.slice(0, k).filter((item) => item.record.retrasos === 1).length;
    const capturedPct = (hits / totalP) * 100;
    const randomPct = d * 10;
    liftPoints.push({
      decilePct: d * 10,
      capturedPct,
      randomPct,
      lift: capturedPct / randomPct,
      hits,
    });
  }

  return {
    confusion,
    rocPoints,
    auc,
    liftPoints,
    scoredRecords,
  };
}

export function computeIpsTypeSummaries(
  records: IpsRecord[],
  model: LogisticModel
): IpsTypeSummary[] {
  const total = records.length || 1;
  const types: IpsTypeCode[] = [1, 2, 3, 4, 5];

  return types.map((tipo) => {
    const sub = records.filter((r) => r.TIPO_ips === tipo);
    const n = sub.length;
    const retrasosCount = sub.filter((r) => r.retrasos === 1).length;
    const alDiaCount = n - retrasosCount;
    const probEmp = n > 0 ? retrasosCount / n : 0;
    const oddsEmp = alDiaCount > 0 ? retrasosCount / alDiaCount : 0;

    const predictedProbs = sub.map((r) => predictSingleIps(r, model).probability);
    const probPredMean = predictedProbs.length > 0 ? mean(predictedProbs) : 0;

    // Dummy coefficient lookup (Tipo 1 is reference = 0, OR = 1)
    let betaEst = 0;
    let orEst = 1;
    let pValEst = 1;
    if (tipo >= 2) {
      const coef = model.coefficients.find((c) => c.key === `TIPO_${tipo}`);
      if (coef) {
        betaEst = coef.beta;
        orEst = coef.oddsRatio;
        pValEst = coef.pValue;
      }
    }

    const cat = IPS_TYPE_CATALOG[tipo];
    return {
      tipo,
      nombre: cat.nombre,
      descripcion: cat.descripcion,
      n,
      sharePct: (n / total) * 100,
      retrasosCount,
      alDiaCount,
      probabilidadEmpirica: probEmp,
      oddsEmpiricos: oddsEmp,
      probabilidadPredichaMedia: probPredMean,
      oddsRatioEstructural: orEst,
      betaEstructural: betaEst,
      pValorEstructural: pValEst,
      meanIgualDueno: mean(sub.map((r) => r.IGUAL_DUENO)),
      meanPasivos: mean(sub.map((r) => r.PORC_PASIVOS_VENTA_ANUAL)),
      meanCarteraA: mean(sub.map((r) => r.cartera_actual_insumos_A)),
      meanCarteraB: mean(sub.map((r) => r.cartera_actual_insumos_B)),
      meanVentas: mean(sub.map((r) => r.VENTAS_MENS_PROMEDIO)),
      meanMeses: mean(sub.map((r) => r.MESES)),
    };
  });
}
