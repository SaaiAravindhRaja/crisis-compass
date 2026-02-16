'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { fetchIncidents, fetchResources, predictNeeds, optimizeAllocation, optimizeMultiStrategy, recordAllocationResult } from '@/lib/api';
import type {
  Incident,
  Resource,
  Prediction,
  OptimizationResult,
  AllocationRoute,
} from '@/lib/types';

const DisasterMap = dynamic(() => import('@/components/DisasterMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center shimmer-loading rounded-lg" style={{ minHeight: 500, background: 'var(--surface)' }}>
      <span className="font-mono text-xs" style={{ color: 'var(--text-ghost)' }}>LOADING MAP INTERFACE...</span>
    </div>
  ),
});

/* ─── Animated number display ─── */
function AnimNum({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (value === 0) { setDisplay(0); return; }
    let start = 0;
    const step = value / 40;
    const timer = setInterval(() => {
      start += step;
      if (start >= value) { setDisplay(value); clearInterval(timer); }
      else setDisplay(Math.floor(start));
    }, 25);
    return () => clearInterval(timer);
  }, [value]);
  return <span style={{ animation: 'count-in 0.4s ease-out' }}>{display.toLocaleString()}{suffix}</span>;
}

/* ─── Severity helpers ─── */
const SEV_COLORS: Record<string, string> = { critical: '#e5484d', high: '#f0a500', medium: '#8b929e', low: '#46a758' };
const TYPE_ICONS: Record<string, string> = { flood: '🌊', earthquake: '🏚️', fire: '🔥', cyclone: '🌀' };

export default function Home() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [allocations, setAllocations] = useState<AllocationRoute[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPredicting, setIsPredicting] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showStrategies, setShowStrategies] = useState(false);
  const [strategyResult, setStrategyResult] = useState<any>(null);
  const [isComparingStrategies, setIsComparingStrategies] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [i, r] = await Promise.all([fetchIncidents(), fetchResources()]);
        setIncidents(i.incidents || []);
        setResources(r.resources || []);
      } catch (e) { console.error('Load failed:', e); }
    })();
  }, []);

  useEffect(() => {
    if (!selectedIncidentId) { setPrediction(null); return; }
    const inc = incidents.find(i => i.id === selectedIncidentId);
    if (!inc) return;
    setIsPredicting(true);
    predictNeeds({
      disaster_type: inc.type,
      affected_population: inc.affected_population,
      building_damage_percent: inc.building_damage_percent,
      area_km2: inc.area_km2,
      time_since_incident: 0,
    }).then(setPrediction).catch(console.error).finally(() => setIsPredicting(false));
  }, [selectedIncidentId, incidents]);

  const handleOptimize = async () => {
    setIsLoading(true);
    try {
      const result = await optimizeAllocation();
      setOptimizationResult(result);
      const routes: AllocationRoute[] = [];
      result.allocations.forEach(a => routes.push(...a.resources));
      setAllocations(routes);
      try { await recordAllocationResult(result.metrics); } catch {}
    } catch (e) { console.error('Optimize failed:', e); }
    finally { setIsLoading(false); }
  };

  const handleStrategies = async () => {
    setIsComparingStrategies(true);
    try {
      const r = await optimizeMultiStrategy();
      setStrategyResult(r);
      setShowStrategies(true);
    } catch (e) { console.error(e); }
    finally { setIsComparingStrategies(false); }
  };

  const handleExport = () => {
    if (!optimizationResult) return;
    const report = {
      generated_at: new Date().toISOString(),
      system: 'CrisisCompass v1.0',
      summary: optimizationResult.metrics,
      allocations: optimizationResult.allocations.map(a => ({
        incident_id: a.incident_id,
        location: incidents.find(i => i.id === a.incident_id)?.location.name,
        resources: a.resources.map(r => ({ type: r.resource_type, qty: r.quantity_allocated, time: r.response_time_minutes })),
      })),
      unmet_needs: optimizationResult.unmet_needs,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: `crisis-report-${new Date().toISOString().split('T')[0]}.json` }).click();
    URL.revokeObjectURL(url);
  };

  const selected = incidents.find(i => i.id === selectedIncidentId);
  const m = optimizationResult?.metrics;

  return (
    <div className="min-h-screen" style={{ background: 'var(--void)' }}>

      {/* ═══ HEADER ═══ */}
      <header className="sticky top-0 z-40" style={{ background: 'var(--base)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md flex items-center justify-center text-lg" style={{ background: 'var(--amber-glow)', border: '1px solid var(--amber-dim)' }}>
              🧭
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>CrisisCompass</span>
              <span className="hidden sm:inline text-xs ml-2 font-mono" style={{ color: 'var(--text-ghost)' }}>v1.0</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => setShowGuide(true)} className="btn-command btn-command-ghost text-[11px]">
              Operator Guide
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md" style={{ background: 'var(--green-dim)', border: '1px solid var(--green-dim)' }}>
              <div className="w-1.5 h-1.5 rounded-full pulse-live" style={{ background: 'var(--green)' }} />
              <span className="font-mono text-[10px] font-medium uppercase" style={{ color: 'var(--green)' }}>Live</span>
            </div>
          </div>
        </div>
      </header>

      {/* ═══ METRICS BAR ═══ */}
      <div className="anim-fade-up" style={{ background: 'var(--base)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto px-5 py-4">
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Incidents', value: incidents.length, color: 'var(--amber)' },
              { label: 'Served', value: m?.incidents_served, sub: m ? `/ ${m.total_incidents}` : undefined, color: 'var(--text-primary)' },
              { label: 'Resources', value: m?.total_resources_allocated, sub: m ? `/ ${resources.length}` : undefined, color: 'var(--text-primary)' },
              { label: 'Avg Response', value: m ? Math.round(m.avg_response_time) : undefined, suffix: ' min', color: m && m.avg_response_time < 10 ? 'var(--green)' : 'var(--amber)' },
              { label: 'Lives Saved', value: m?.estimated_lives_saved, color: 'var(--green)' },
              { label: 'Coverage', value: m ? Math.round(m.coverage_percent) : undefined, suffix: '%', color: m && m.coverage_percent >= 80 ? 'var(--green)' : 'var(--amber)' },
            ].map((item, idx) => (
              <div key={idx} className={`metric-cell anim-fade-up anim-delay-${idx + 1}`}>
                <div className="font-mono text-[10px] uppercase tracking-wider mb-2" style={{ color: 'var(--text-tertiary)' }}>
                  {item.label}
                </div>
                <div className="font-mono text-2xl font-bold leading-none" style={{ color: item.value != null ? item.color : 'var(--text-ghost)' }}>
                  {item.value != null ? <AnimNum value={item.value} suffix={item.suffix} /> : '—'}
                  {item.sub && <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-ghost)' }}>{item.sub}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══ UNMET NEEDS ALERT ═══ */}
      {optimizationResult?.unmet_needs?.length > 0 && (
        <div className="anim-fade-up" style={{ background: 'var(--red-glow)', borderBottom: `1px solid var(--red-dim)` }}>
          <div className="max-w-[1600px] mx-auto px-5 py-3 flex items-center gap-3">
            <div className="w-2 h-2 rounded-full pulse-critical" style={{ background: 'var(--red)' }} />
            <span className="font-mono text-xs font-medium" style={{ color: 'var(--red)' }}>
              {optimizationResult.unmet_needs.length} RESOURCE GAP{optimizationResult.unmet_needs.length > 1 ? 'S' : ''} DETECTED
            </span>
            <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>—</span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {optimizationResult.unmet_needs.slice(0, 3).map((n: any) => {
                const inc = incidents.find(i => i.id === n.incident_id);
                return `${inc?.location.name || n.incident_id}: ${n.resource_type} (gap: ${n.gap})`;
              }).join(' · ')}
              {optimizationResult.unmet_needs.length > 3 && ` +${optimizationResult.unmet_needs.length - 3} more`}
            </span>
          </div>
        </div>
      )}

      {/* ═══ MAIN LAYOUT ═══ */}
      <div className="max-w-[1600px] mx-auto px-5 py-5">
        <div className="flex gap-5" style={{ minHeight: 'calc(100vh - 200px)' }}>

          {/* ─── LEFT: MAP (dominant) ─── */}
          <div className="flex-1 flex flex-col gap-4 anim-fade-up anim-delay-2">
            {/* Command bar */}
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Situation Map</h2>
              <div className="flex items-center gap-2">
                {optimizationResult && (
                  <button onClick={handleExport} className="btn-command btn-command-ghost text-[11px]">
                    Export
                  </button>
                )}
                <button onClick={handleStrategies} disabled={isComparingStrategies || !incidents.length} className="btn-command btn-command-amber text-[11px]">
                  {isComparingStrategies ? 'Analyzing...' : 'Strategies'}
                </button>
                <button onClick={handleOptimize} disabled={isLoading || !incidents.length} className="btn-command btn-command-red text-[11px]">
                  {isLoading ? 'Running...' : 'Optimize'}
                </button>
              </div>
            </div>

            {/* Map */}
            <div className="flex-1 panel" style={{ minHeight: 500 }}>
              <DisasterMap
                incidents={incidents}
                resources={resources}
                allocations={allocations}
                selectedIncidentId={selectedIncidentId}
                onIncidentSelect={setSelectedIncidentId}
              />
            </div>
          </div>

          {/* ─── RIGHT: SIDEBAR ─── */}
          <div className="w-[360px] shrink-0 flex flex-col gap-4 anim-fade-up anim-delay-3">

            {/* Incident details */}
            {selected ? (
              <div className="panel">
                <div className="panel-header">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{TYPE_ICONS[selected.type]}</span>
                    <span className="text-sm font-semibold truncate">{selected.location.name}</span>
                  </div>
                  <span className={`severity-${selected.severity} px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase`}>
                    {selected.severity}
                  </span>
                </div>
                <div className="p-4 space-y-4">
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{selected.description}</p>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Population', value: selected.affected_population.toLocaleString() },
                      { label: 'Damage', value: `${selected.building_damage_percent}%` },
                      { label: 'Area', value: `${selected.area_km2} km²` },
                    ].map(d => (
                      <div key={d.label} className="rounded-md p-2.5" style={{ background: 'var(--base)' }}>
                        <div className="font-mono text-[9px] uppercase mb-1" style={{ color: 'var(--text-ghost)' }}>{d.label}</div>
                        <div className="font-mono text-sm font-semibold">{d.value}</div>
                      </div>
                    ))}
                  </div>

                  {/* ML Prediction */}
                  {isPredicting ? (
                    <div className="shimmer-loading rounded-md h-24" />
                  ) : prediction && (
                    <div className="space-y-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                      <div className="flex items-center gap-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--amber)' }}>ML Prediction</div>
                        <div className="font-mono text-[10px]" style={{ color: 'var(--text-ghost)' }}>
                          ~{Math.round((prediction.confidence.ambulances + prediction.confidence.rescue_teams + prediction.confidence.medical_kits) / 3 * 100)}% conf
                        </div>
                      </div>

                      {[
                        { icon: '🚑', label: 'Ambulances', val: prediction.predictions.ambulances, conf: prediction.confidence.ambulances },
                        { icon: '🚒', label: 'Rescue Teams', val: prediction.predictions.rescue_teams, conf: prediction.confidence.rescue_teams },
                        { icon: '🏥', label: 'Medical Kits', val: prediction.predictions.medical_kits, conf: prediction.confidence.medical_kits },
                      ].map(r => (
                        <div key={r.label} className="flex items-center justify-between py-1.5 px-3 rounded-md" style={{ background: 'var(--base)' }}>
                          <span className="text-xs flex items-center gap-2">
                            <span>{r.icon}</span>
                            <span style={{ color: 'var(--text-secondary)' }}>{r.label}</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold">{r.val}</span>
                            <div className="progress-bar w-12">
                              <div className="progress-bar-fill" style={{ width: `${r.conf * 100}%`, background: 'var(--amber)' }} />
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Feature importances */}
                      {prediction.feature_importances && Object.keys(prediction.feature_importances).length > 0 && (
                        <div className="pt-3 space-y-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                          <div className="font-mono text-[9px] uppercase tracking-wider mb-2" style={{ color: 'var(--text-ghost)' }}>Key Factors</div>
                          {Object.entries(prediction.feature_importances)
                            .sort(([, a], [, b]) => b - a)
                            .slice(0, 4)
                            .map(([feat, imp]) => (
                              <div key={feat} className="flex items-center gap-2">
                                <div className="progress-bar flex-1">
                                  <div className="progress-bar-fill" style={{ width: `${imp}%`, background: 'var(--amber-dim)' }} />
                                </div>
                                <span className="font-mono text-[10px] w-10 text-right" style={{ color: 'var(--amber)' }}>{imp.toFixed(0)}%</span>
                                <span className="text-[10px] w-20 truncate" style={{ color: 'var(--text-tertiary)' }}>
                                  {feat.replace('affected_population', 'Population').replace('building_damage_percent', 'Damage').replace('area_km2', 'Area').replace('time_since_incident', 'Time').replace('type_', '')}
                                </span>
                              </div>
                            ))}
                        </div>
                      )}

                      {/* Model metrics */}
                      {prediction.model_metrics && (
                        <div className="pt-3 grid grid-cols-3 gap-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                          {Object.entries(prediction.model_metrics).map(([model, met]: [string, any]) => (
                            <div key={model} className="rounded p-2 text-center" style={{ background: 'var(--base)' }}>
                              <div className="font-mono text-[8px] uppercase mb-0.5" style={{ color: 'var(--text-ghost)' }}>
                                {model.replace('_needed', '').split('_').map(w => w[0].toUpperCase()).join('')}
                              </div>
                              <div className={`font-mono text-xs font-bold ${met.r2 > 0.8 ? '' : ''}`} style={{ color: met.r2 > 0.8 ? 'var(--green)' : 'var(--amber)' }}>
                                R² {met.r2.toFixed(2)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="panel p-6 flex flex-col items-center justify-center text-center" style={{ minHeight: 200 }}>
                <div className="text-3xl mb-3 opacity-30">🎯</div>
                <div className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Select an Incident</div>
                <div className="text-xs" style={{ color: 'var(--text-ghost)' }}>Click a marker on the map or choose from the list below</div>
              </div>
            )}

            {/* Incident list */}
            <div className="panel flex-1 flex flex-col min-h-0">
              <div className="panel-header">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Active Incidents
                </span>
                <span className="font-mono text-xs" style={{ color: 'var(--text-ghost)' }}>{incidents.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {incidents.map((inc) => (
                  <button
                    key={inc.id}
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className={`incident-item w-full text-left ${selectedIncidentId === inc.id ? 'incident-item-active' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-sm shrink-0">{TYPE_ICONS[inc.type]}</span>
                      <span className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>{inc.location.name}</span>
                    </div>
                    <span className={`severity-${inc.severity} shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium`}>
                      {inc.severity}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ OPTIMIZATION ANALYTICS ═══ */}
      {optimizationResult && (
        <div className="max-w-[1600px] mx-auto px-5 pb-5 anim-fade-up">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Severity Distribution */}
            <div className="panel">
              <div className="panel-header">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Incident Severity Distribution</span>
              </div>
              <div className="p-4 space-y-3">
                {(['critical', 'high', 'medium', 'low'] as const).map(sev => {
                  const count = incidents.filter(i => i.severity === sev).length;
                  const served = optimizationResult.allocations.filter(a => {
                    const inc = incidents.find(i => i.id === a.incident_id);
                    return inc?.severity === sev;
                  }).length;
                  const pct = incidents.length ? (count / incidents.length) * 100 : 0;
                  return (
                    <div key={sev}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono uppercase" style={{ color: SEV_COLORS[sev] }}>{sev}</span>
                        <span className="text-[10px] font-mono" style={{ color: 'var(--text-ghost)' }}>{served}/{count} served</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--base)' }}>
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: SEV_COLORS[sev], opacity: 0.8 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Resource Utilization */}
            <div className="panel">
              <div className="panel-header">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Resource Utilization</span>
              </div>
              <div className="p-4 space-y-3">
                {[
                  { type: 'ambulance', label: 'Ambulances', icon: '🚑' },
                  { type: 'rescue_team', label: 'Rescue Teams', icon: '🚒' },
                  { type: 'medical_depot', label: 'Medical Depots', icon: '🏥' },
                ].map(res => {
                  const total = resources.filter(r => r.type === res.type).length;
                  const used = new Set(
                    allocations.filter(a => a.resource_type === res.type).map(a => a.resource_id)
                  ).size;
                  const pct = total ? (used / total) * 100 : 0;
                  return (
                    <div key={res.type}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                          <span>{res.icon}</span> {res.label}
                        </span>
                        <span className="text-[10px] font-mono" style={{ color: 'var(--text-ghost)' }}>{used}/{total} deployed</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--base)' }}>
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: 'var(--amber)' }} />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 mt-2" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="flex justify-between text-[10px] font-mono" style={{ color: 'var(--text-ghost)' }}>
                    <span>Total Allocations</span>
                    <span style={{ color: 'var(--amber)' }}>{m?.total_resources_allocated || 0}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Performance Metrics */}
            <div className="panel">
              <div className="panel-header">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Optimization Performance</span>
              </div>
              <div className="p-4 space-y-3">
                {[
                  { label: 'Baseline Response', value: 40, unit: 'min', color: 'var(--red)' },
                  { label: 'Optimized Response', value: Math.round(m?.avg_response_time || 0), unit: 'min', color: 'var(--green)' },
                  { label: 'Time Saved', value: Math.round(m?.response_time_improvement_minutes || 0), unit: 'min', color: 'var(--amber)' },
                ].map(metric => (
                  <div key={metric.label} className="flex items-center justify-between py-2 px-3 rounded-md" style={{ background: 'var(--base)' }}>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-tertiary)' }}>{metric.label}</span>
                    <span className="font-mono text-lg font-bold" style={{ color: metric.color }}>{metric.value}<span className="text-[10px] font-normal ml-1">{metric.unit}</span></span>
                  </div>
                ))}
                <div className="pt-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-ghost)' }}>Improvement</span>
                    <span className="font-mono text-sm font-bold" style={{ color: 'var(--green)' }}>
                      {m?.avg_response_time ? `${Math.round((1 - m.avg_response_time / 40) * 100)}%` : '—'} faster
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ OPERATOR GUIDE MODAL ═══ */}
      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="modal-content max-w-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5" style={{ borderBottom: '1px solid var(--border)' }}>
              <h2 className="text-lg font-semibold">Operator Guide</h2>
              <button onClick={() => setShowGuide(false)} className="text-xl leading-none" style={{ color: 'var(--text-ghost)' }}>×</button>
            </div>
            <div className="p-5 space-y-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {[
                { title: 'Quick Start', items: ['Review active incidents on the map (color-coded by severity)', 'Click an incident to see AI-predicted resource needs', 'Click "Optimize" to run LP-based resource assignment', 'Review allocated routes and check for resource gaps', 'Use "Strategies" to compare different optimization approaches'] },
                { title: 'ML Predictions', items: ['Predicted needs are based on disaster type, population, damage %, and area', 'Confidence bars show model certainty (longer = more confident)', 'Key Factors show which variables drove the prediction', 'R² scores: >0.85 excellent, >0.70 good, <0.70 use caution'] },
                { title: 'Map Color Coding', items: ['Red markers/routes = CRITICAL severity (highest priority)', 'Amber markers/routes = HIGH severity', 'Gray markers = MEDIUM severity', 'Green markers = LOW severity', 'Route thickness indicates priority level'] },
                { title: 'Best Practices', items: ['Re-run optimization when situations change', 'Use Strategy Comparison for different operational priorities', 'Export reports for documentation and handoffs', 'Override AI only with ground-truth information', 'Track model R² scores — request retraining if below 0.70'] },
                { title: 'Limitations', items: ['Predictions are estimates — verify critical decisions with ground teams', 'Response times assume optimal traffic conditions', 'Model trained on historical data — novel scenarios may be less accurate', 'System does not account for resource condition/readiness'] },
              ].map(section => (
                <div key={section.title}>
                  <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--amber)' }}>{section.title}</h3>
                  <ul className="space-y-1">
                    {section.items.map((item, i) => (
                      <li key={i} className="flex gap-2 text-xs">
                        <span style={{ color: 'var(--text-ghost)' }}>•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ═══ STRATEGY COMPARISON MODAL ═══ */}
      {showStrategies && strategyResult && (
        <div className="modal-backdrop" onClick={() => setShowStrategies(false)}>
          <div className="modal-content max-w-4xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5" style={{ borderBottom: '1px solid var(--border)' }}>
              <div>
                <h2 className="text-lg font-semibold">Strategy Comparison</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>Multi-objective optimization — choose the best approach for your scenario</p>
              </div>
              <button onClick={() => setShowStrategies(false)} className="text-xl leading-none" style={{ color: 'var(--text-ghost)' }}>×</button>
            </div>
            <div className="p-5 space-y-5">
              {/* Strategy cards */}
              <div className="grid grid-cols-3 gap-3">
                {Object.entries(strategyResult.strategies).map(([key, strategy]: [string, any]) => {
                  const met = strategy.result.metrics;
                  const isRec = key === 'lp_optimized' || key === 'balanced';
                  return (
                    <div key={key} className="metric-cell relative" style={isRec ? { borderColor: 'var(--amber-dim)' } : {}}>
                      {isRec && <div className="absolute top-0 left-0 right-0 h-0.5" style={{ background: 'var(--amber)' }} />}
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-sm font-semibold">{strategy.name}</span>
                        {isRec && <span className="font-mono text-[9px] px-1.5 py-0.5 rounded" style={{ color: 'var(--amber)', background: 'var(--amber-glow)' }}>REC</span>}
                      </div>
                      <p className="text-[11px] mb-4" style={{ color: 'var(--text-tertiary)' }}>{strategy.description}</p>
                      <div className="space-y-2">
                        {[
                          { label: 'Response Time', value: `${met.avg_response_time} min` },
                          { label: 'Coverage', value: `${met.coverage_percent}%` },
                          { label: 'Incidents Served', value: `${met.incidents_served}/${met.total_incidents}` },
                          { label: 'Lives Saved', value: `${met.estimated_lives_saved || 0}` },
                        ].map(row => (
                          <div key={row.label} className="flex justify-between text-xs">
                            <span style={{ color: 'var(--text-tertiary)' }}>{row.label}</span>
                            <span className="font-mono font-medium">{row.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Decision guide */}
              <div className="rounded-lg p-4" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div className="font-mono text-[10px] uppercase tracking-wider mb-3" style={{ color: 'var(--amber)' }}>When to use each strategy</div>
                <div className="grid grid-cols-3 gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <div>
                    <div className="font-medium mb-1" style={{ color: 'var(--text-primary)' }}>Speed-Optimized</div>
                    <p>Urban areas, time-critical emergencies, flash floods with rising water</p>
                  </div>
                  <div>
                    <div className="font-medium mb-1" style={{ color: 'var(--text-primary)' }}>Coverage-Optimized</div>
                    <p>Severe resource shortage, large-scale disasters, when all districts must be served</p>
                  </div>
                  <div>
                    <div className="font-medium mb-1" style={{ color: 'var(--text-primary)' }}>LP-Optimized</div>
                    <p>Standard operations — mathematically balanced severity weighting with LP solver</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
