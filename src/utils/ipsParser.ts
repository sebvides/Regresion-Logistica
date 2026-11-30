import rawCsv from '../data/carteraguia2017.csv?raw';
import { IpsRecord, IpsTypeCode, VariableMeta } from '../types/ips';

export const IPS_TYPE_CATALOG: Record<
  IpsTypeCode,
  { nombre: string; short: string; descripcion: string }
> = {
  1: {
    nombre: 'Tipo 1 · Ambulatoria Básica',
    short: 'Tipo 1 (Ambulatoria)',
    descripcion: 'Consultorios y centros ambulatorios de primer nivel con baja complejidad operativa.',
  },
  2: {
    nombre: 'Tipo 2 · Centro Diagnóstico',
    short: 'Tipo 2 (Diagnóstico)',
    descripcion: 'Laboratorios clínicos e imágenes diagnósticas con rotación constante de reactivos e insumos.',
  },
  3: {
    nombre: 'Tipo 3 · Clínica Especializada',
    short: 'Tipo 3 (Clínica Esp.)',
    descripcion: 'Clínicas de mediana complejidad y cirugía ambulatoria con alta demanda de Insumos A.',
  },
  4: {
    nombre: 'Tipo 4 · IPS Crónicos / Domiciliaria',
    short: 'Tipo 4 (Domiciliaria)',
    descripcion: 'Instituciones de atención domiciliaria y programas crónicos con mayor apalancamiento operativo.',
  },
  5: {
    nombre: 'Tipo 5 · Hospital Alta Complejidad',
    short: 'Tipo 5 (Hospital)',
    descripcion: 'Hospitales de alto volumen de facturación (muestra reducida n = 5 en la base histórica).',
  },
};

export const VARIABLE_CATALOG: VariableMeta[] = [
  {
    key: 'MESES',
    label: 'Meses operando',
    shortLabel: 'Meses operando',
    unit: 'meses',
    description: 'Antigüedad operativa reportada de la IPS en meses (contiene 1 registro atípico con valor -1).',
  },
  {
    key: 'IGUAL_DUENO',
    label: 'Años con el mismo dueño',
    shortLabel: 'Mismo dueño',
    unit: 'años',
    description: 'Continuidad de propiedad y gobierno corporativo de la institución.',
  },
  {
    key: 'AGNOS_DIRECCION_ACTUAL',
    label: 'Años en dirección actual',
    shortLabel: 'Misma sede',
    unit: 'años',
    description: 'Estabilidad física y arraigo de la sede asistencial principal.',
  },
  {
    key: 'VENTAS_MENS_PROMEDIO',
    label: 'Ventas mensuales promedio',
    shortLabel: 'Ventas mensuales',
    unit: 'M COP',
    description: 'Facturación mensual promedio por servicios de salud e insumos.',
  },
  {
    key: 'PORC_PASIVOS_VENTA_ANUAL',
    label: '% Pasivos sobre venta anual',
    shortLabel: '% Pasivos / Venta',
    unit: '%',
    description: 'Razón de endeudamiento y pasivos exigibles frente al volumen anual de ventas.',
  },
  {
    key: 'cartera_actual_insumos_A',
    label: 'Cartera actual Insumos A',
    shortLabel: 'Cartera Insumos A',
    unit: 'M COP',
    description: 'Saldo de cartera corriente asociado a insumos médicos críticos tipo A.',
  },
  {
    key: 'cartera_actual_insumos_B',
    label: 'Cartera actual Insumos B',
    shortLabel: 'Cartera Insumos B',
    unit: 'M COP',
    description: 'Saldo de cartera corriente asociado a insumos médicos complementarios tipo B.',
  },
];

function parseEuropeanNumber(raw: string): number {
  const cleaned = raw.trim().replace(/^"|"$/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export function loadRealIpsDataset(): IpsRecord[] {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // Skip header row
  const records: IpsRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = splitCsvLine(lines[i]);
    if (parts.length < 9) continue;

    const meses = parseEuropeanNumber(parts[0]);
    const tipoRaw = Math.round(parseEuropeanNumber(parts[1]));
    const tipo = (tipoRaw >= 1 && tipoRaw <= 5 ? tipoRaw : 1) as IpsTypeCode;
    const retrasoVal = Math.round(parseEuropeanNumber(parts[8])) === 1 ? 1 : 0;

    records.push({
      id: i,
      MESES: meses,
      TIPO_ips: tipo,
      IGUAL_DUENO: parseEuropeanNumber(parts[2]),
      AGNOS_DIRECCION_ACTUAL: parseEuropeanNumber(parts[3]),
      VENTAS_MENS_PROMEDIO: parseEuropeanNumber(parts[4]),
      PORC_PASIVOS_VENTA_ANUAL: parseEuropeanNumber(parts[5]),
      cartera_actual_insumos_A: parseEuropeanNumber(parts[6]),
      cartera_actual_insumos_B: parseEuropeanNumber(parts[7]),
      retrasos: retrasoVal,
      isSynthetic: false,
      isAnomaly: meses < 0,
    });
  }

  return records;
}
