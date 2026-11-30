export type IpsTypeCode = 1 | 2 | 3 | 4 | 5;

export interface IpsRecord {
  id: number;
  MESES: number;
  TIPO_ips: IpsTypeCode;
  IGUAL_DUENO: number;
  AGNOS_DIRECCION_ACTUAL: number;
  VENTAS_MENS_PROMEDIO: number;
  PORC_PASIVOS_VENTA_ANUAL: number;
  cartera_actual_insumos_A: number;
  cartera_actual_insumos_B: number;
  retrasos: 0 | 1;
  isSynthetic?: boolean;
  isAnomaly?: boolean;
}

export type NumericIpsField =
  | 'MESES'
  | 'IGUAL_DUENO'
  | 'AGNOS_DIRECCION_ACTUAL'
  | 'VENTAS_MENS_PROMEDIO'
  | 'PORC_PASIVOS_VENTA_ANUAL'
  | 'cartera_actual_insumos_A'
  | 'cartera_actual_insumos_B';

export interface VariableMeta {
  key: NumericIpsField;
  label: string;
  shortLabel: string;
  unit: string;
  description: string;
}

export interface DescriptiveStatRow {
  field: NumericIpsField;
  label: string;
  unit: string;
  n: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
  meanAlDia: number;
  meanRetraso: number;
}

export interface HistogramBin {
  rangeLabel: string;
  min: number;
  max: number;
  countAlDia: number;
  countRetraso: number;
}

export interface RegressionCoef {
  key: string;
  label: string;
  beta: number;
  stdError: number;
  zStat: number;
  pValue: number;
  oddsRatio: number;
  ciLower: number;
  ciUpper: number;
  significant: boolean;
  direction: 'risk' | 'protective' | 'neutral';
}

export type BalancingStrategy = 'none' | 'class_weight' | 'smote' | 'undersample';

export interface LogisticModel {
  strategy: BalancingStrategy;
  sampleSizeUsed: number;
  positiveCountUsed: number;
  negativeCountUsed: number;
  coefficients: RegressionCoef[];
  logLikelihood: number;
  nullLogLikelihood: number;
  pseudoR2: number;
  aic: number;
  featureNames: string[];
  betas: number[];
}

export interface ConfusionMetrics {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  total: number;
  accuracy: number;
  precision: number;
  recall: number;
  specificity: number;
  f1Score: number;
  oer: number;
}

export interface RocPoint {
  fpr: number;
  tpr: number;
  threshold: number;
}

export interface LiftPoint {
  decilePct: number;
  capturedPct: number;
  randomPct: number;
  lift: number;
  hits: number;
}

export interface ModelEvaluation {
  confusion: ConfusionMetrics;
  rocPoints: RocPoint[];
  auc: number;
  liftPoints: LiftPoint[];
  scoredRecords: Array<{ record: IpsRecord; prob: number; odds: number; z: number }>;
}

export interface IpsTypeSummary {
  tipo: IpsTypeCode;
  nombre: string;
  descripcion: string;
  n: number;
  sharePct: number;
  retrasosCount: number;
  alDiaCount: number;
  probabilidadEmpirica: number;
  oddsEmpiricos: number;
  probabilidadPredichaMedia: number;
  oddsRatioEstructural: number;
  betaEstructural: number;
  pValorEstructural: number;
  meanIgualDueno: number;
  meanPasivos: number;
  meanCarteraA: number;
  meanCarteraB: number;
  meanVentas: number;
  meanMeses: number;
}

export type SyntheticScenario = 'equilibrio' | 'estres_eps' | 'rotacion_directiva';

export interface IpsPredictionInput {
  MESES: number;
  TIPO_ips: IpsTypeCode;
  IGUAL_DUENO: number;
  AGNOS_DIRECCION_ACTUAL: number;
  VENTAS_MENS_PROMEDIO: number;
  PORC_PASIVOS_VENTA_ANUAL: number;
  cartera_actual_insumos_A: number;
  cartera_actual_insumos_B: number;
}
