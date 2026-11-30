import { IpsRecord, IpsTypeCode, LogisticModel, SyntheticScenario } from '../types/ips';
import { predictSingleIps } from './logisticRegression';

function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function normalSample(rng: () => number, mean: number, sd: number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z0 * sd;
}

export const SYNTHETIC_SCENARIOS: Record<
  SyntheticScenario,
  {
    label: string;
    subtitle: string;
    description: string;
  }
> = {
  equilibrio: {
    label: 'Equilibrio Sectorial Histórico',
    subtitle: 'Réplica calibrada de la cartera IPS',
    description:
      'Genera IPS manteniendo las distribuciones empíricas de antigüedad, ventas y rotación de cartera observadas en el sector.',
  },
  estres_eps: {
    label: 'Estrés de Liquidez EPS',
    subtitle: '+45% en pasivos y concentración Insumos A',
    description:
      'Simula un choque de demoras de pago de EPS: eleva el % de pasivos sobre ventas y concentra la deuda en Insumos A críticos.',
  },
  rotacion_directiva: {
    label: 'Alta Rotación de Dueños',
    subtitle: 'Menor continuidad patrimonial',
    description:
      'Simula procesos de fusión o cambio de propietarios donde se reduce la permanencia del mismo dueño y dirección de sede.',
  },
};

export function generateSyntheticIpsCohort(
  count: number,
  scenario: SyntheticScenario,
  baselineModel: LogisticModel,
  seed = 4091
): IpsRecord[] {
  const rng = createRng(seed + count + scenario.length * 37);

  // Empirical probabilities for TIPO_ips: [1: 54.2%, 2: 27.6%, 3: 11.9%, 4: 5.7%, 5: 0.6%]
  const tipoCumProbs = [0.542, 0.818, 0.937, 0.994, 1.0];

  const records: IpsRecord[] = [];
  for (let i = 0; i < count; i++) {
    const u = rng();
    let tipo: IpsTypeCode = 1;
    for (let t = 0; t < tipoCumProbs.length; t++) {
      if (u <= tipoCumProbs[t]) {
        tipo = (t + 1) as IpsTypeCode;
        break;
      }
    }

    const baseMeses =
      tipo === 5 ? normalSample(rng, 42, 6) : normalSample(rng, 35, 7.8);
    const meses = Math.round(Math.max(18, Math.min(58, baseMeses)));

    let duenoMean = tipo === 1 ? 9.5 : tipo === 2 ? 7.7 : tipo === 3 ? 8.0 : tipo === 4 ? 5.2 : 8.8;
    if (scenario === 'rotacion_directiva') {
      duenoMean *= 0.52;
    }
    const igualDueno = Math.round(
      Math.max(0, Math.min(meses - 12, normalSample(rng, duenoMean, 5.6)))
    );

    let dirMean = 8.4;
    if (scenario === 'rotacion_directiva') dirMean *= 0.68;
    const agnosDir = Math.round(
      Math.max(0, Math.min(meses - 10, normalSample(rng, dirMean, 5.8)))
    );

    const salesBase =
      tipo === 1 ? 38 : tipo === 2 ? 46 : tipo === 3 ? 62 : tipo === 4 ? 58 : 135;
    const ventas = Math.round(
      Math.max(13, Math.exp(normalSample(rng, Math.log(salesBase), 0.52)))
    );

    let pasivosMean = tipo === 3 || tipo === 4 ? 10.7 : tipo === 5 ? 7.2 : 10.0;
    if (scenario === 'estres_eps') pasivosMean *= 1.45;
    const porcPasivos = Number(
      Math.max(0.8, Math.min(42, normalSample(rng, pasivosMean, 5.8))).toFixed(2)
    );

    // Exact structural identity discovered in real dataset:
    // cartera_A + cartera_B ≈ VENTAS_MENS_PROMEDIO * (PORC_PASIVOS / 100)
    const totalCartera = ventas * (porcPasivos / 100);
    const shareABase = scenario === 'estres_eps' ? 0.54 : 0.34;
    const shareA = Math.max(0.08, Math.min(0.88, normalSample(rng, shareABase, 0.14)));
    const carteraA = Number((totalCartera * shareA).toFixed(2));
    const carteraB = Number((totalCartera * (1 - shareA)).toFixed(2));

    const pred = predictSingleIps(
      {
        MESES: meses,
        TIPO_ips: tipo,
        IGUAL_DUENO: igualDueno,
        AGNOS_DIRECCION_ACTUAL: agnosDir,
        VENTAS_MENS_PROMEDIO: ventas,
        PORC_PASIVOS_VENTA_ANUAL: porcPasivos,
        cartera_actual_insumos_A: carteraA,
        cartera_actual_insumos_B: carteraB,
      },
      baselineModel
    );

    const retrasos: 0 | 1 = rng() < pred.probability ? 1 : 0;

    records.push({
      id: 9000 + i + 1,
      MESES: meses,
      TIPO_ips: tipo,
      IGUAL_DUENO: igualDueno,
      AGNOS_DIRECCION_ACTUAL: agnosDir,
      VENTAS_MENS_PROMEDIO: ventas,
      PORC_PASIVOS_VENTA_ANUAL: porcPasivos,
      cartera_actual_insumos_A: carteraA,
      cartera_actual_insumos_B: carteraB,
      retrasos,
      isSynthetic: true,
    });
  }

  return records;
}

export function exportIpsToCsv(records: IpsRecord[], filename: string): void {
  const header =
    'MESES,TIPO_ips,IGUAL_DUENO,AGNOS_DIRECCION_ACTUAL,VENTAS_MENS_PROMEDIO,PORC_PASIVOS_VENTA_ANUAL,cartera_actual_insumos_A,cartera_actual_insumos_B,retrasos';
  const rows = records.map((r) =>
    [
      r.MESES,
      r.TIPO_ips,
      r.IGUAL_DUENO,
      r.AGNOS_DIRECCION_ACTUAL,
      `"${r.VENTAS_MENS_PROMEDIO.toFixed(2).replace('.', ',')}"`,
      `"${r.PORC_PASIVOS_VENTA_ANUAL.toFixed(2).replace('.', ',')}"`,
      `"${r.cartera_actual_insumos_A.toFixed(2).replace('.', ',')}"`,
      `"${r.cartera_actual_insumos_B.toFixed(2).replace('.', ',')}"`,
      r.retrasos,
    ].join(',')
  );

  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
