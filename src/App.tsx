import { useMemo, useState } from 'react';
import { AppSection, TopBar } from './components/TopBar';
import { ContextSyntheticView } from './components/ContextSyntheticView';
import { DescriptiveView } from './components/DescriptiveView';
import { OddsRegressionView } from './components/OddsRegressionView';
import { IpsTypesView } from './components/IpsTypesView';
import { ForecastView } from './components/ForecastView';
import { BalancingView } from './components/BalancingView';
import { IpsPredictionInput, IpsRecord } from './types/ips';
import { loadRealIpsDataset } from './utils/ipsParser';
import { evaluateModelOnRecords, fitLogisticRegression } from './utils/logisticRegression';
import { generateSyntheticIpsCohort } from './utils/syntheticGenerator';

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('contexto');
  const [excludeAnomaly, setExcludeAnomaly] = useState<boolean>(false);
  const [includeSynthetic, setIncludeSynthetic] = useState<boolean>(false);

  const realRecords = useMemo(() => loadRealIpsDataset(), []);

  // Baseline logistic regression fitted on the real empirical dataset
  const baselineRealRecords = useMemo(
    () => (excludeAnomaly ? realRecords.filter((r) => !r.isAnomaly) : realRecords),
    [realRecords, excludeAnomaly]
  );

  const baselineModel = useMemo(
    () => fitLogisticRegression(baselineRealRecords, 'none'),
    [baselineRealRecords]
  );

  const baselineEval = useMemo(
    () => evaluateModelOnRecords(baselineRealRecords, baselineModel, 0.5),
    [baselineRealRecords, baselineModel]
  );

  const [syntheticRecords, setSyntheticRecords] = useState<IpsRecord[]>(() =>
    generateSyntheticIpsCohort(200, 'equilibrio', baselineModel, 4091)
  );

  const activeRecords = useMemo(() => {
    const base = excludeAnomaly ? realRecords.filter((r) => !r.isAnomaly) : realRecords;
    return includeSynthetic ? [...base, ...syntheticRecords] : base;
  }, [realRecords, syntheticRecords, excludeAnomaly, includeSynthetic]);

  const activeModel = useMemo(() => {
    if (!includeSynthetic) return baselineModel;
    return fitLogisticRegression(activeRecords, 'none');
  }, [activeRecords, baselineModel, includeSynthetic]);

  const [forecastInitialInput, setForecastInitialInput] = useState<IpsPredictionInput>({
    MESES: 36,
    TIPO_ips: 3,
    IGUAL_DUENO: 2,
    AGNOS_DIRECCION_ACTUAL: 3,
    VENTAS_MENS_PROMEDIO: 68,
    PORC_PASIVOS_VENTA_ANUAL: 21.5,
    cartera_actual_insumos_A: 5.8,
    cartera_actual_insumos_B: 8.8,
  });

  const handleSelectSection = (section: AppSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectIpsInForecast = (record: IpsRecord) => {
    setForecastInitialInput({
      MESES: Math.max(18, record.MESES),
      TIPO_ips: record.TIPO_ips,
      IGUAL_DUENO: record.IGUAL_DUENO,
      AGNOS_DIRECCION_ACTUAL: record.AGNOS_DIRECCION_ACTUAL,
      VENTAS_MENS_PROMEDIO: record.VENTAS_MENS_PROMEDIO,
      PORC_PASIVOS_VENTA_ANUAL: record.PORC_PASIVOS_VENTA_ANUAL,
      cartera_actual_insumos_A: record.cartera_actual_insumos_A,
      cartera_actual_insumos_B: record.cartera_actual_insumos_B,
    });
    handleSelectSection('pronostico');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar activeSection={activeSection} onSelectSection={handleSelectSection} />

      <main className="mx-auto w-full max-w-[1380px] flex-1 px-6 py-8">
        {activeSection === 'contexto' && (
          <ContextSyntheticView
            realRecords={baselineRealRecords}
            baselineModel={baselineModel}
            baselineAuc={baselineEval.auc}
            syntheticRecords={syntheticRecords}
            includeSynthetic={includeSynthetic}
            onGenerateSynthetic={setSyntheticRecords}
            onToggleIncludeSynthetic={setIncludeSynthetic}
            onNavigateNext={() => handleSelectSection('descriptivo')}
          />
        )}

        {activeSection === 'descriptivo' && (
          <DescriptiveView
            records={activeRecords}
            excludeAnomaly={excludeAnomaly}
            onToggleExcludeAnomaly={setExcludeAnomaly}
            onNavigateNext={() => handleSelectSection('odds')}
          />
        )}

        {activeSection === 'odds' && (
          <OddsRegressionView
            records={activeRecords}
            model={activeModel}
            onNavigateNext={() => handleSelectSection('tipos')}
          />
        )}

        {activeSection === 'tipos' && (
          <IpsTypesView
            records={activeRecords}
            model={activeModel}
            onNavigateNext={() => handleSelectSection('pronostico')}
            onInspectIpsInForecast={handleInspectIpsInForecast}
          />
        )}

        {activeSection === 'pronostico' && (
          <ForecastView
            records={activeRecords}
            model={activeModel}
            initialInput={forecastInitialInput}
            onNavigateNext={() => handleSelectSection('balanceo')}
          />
        )}

        {activeSection === 'balanceo' && (
          <BalancingView
            records={activeRecords}
            onNavigateToForecast={() => handleSelectSection('pronostico')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-[1380px] flex-col items-start justify-between gap-2 px-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <span>
            CarteraMed IPS · Análisis de Regresión Logística sobre Cartera Hospitalaria (n = {activeRecords.length} IPS)
          </span>
          <span>
            Metodología: Estimación Máxima Verosimilitud (IRLS), Odds Ratios Exp(β), Matriz de Confusión y Balanceo
          </span>
        </div>
      </footer>
    </div>
  );
}
