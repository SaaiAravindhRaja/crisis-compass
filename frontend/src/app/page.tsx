'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import MetricsDashboard from '@/components/MetricsDashboard';
import { fetchIncidents, fetchResources, predictNeeds, optimizeAllocation } from '@/lib/api';
import type {
  Incident,
  Resource,
  Prediction,
  OptimizationResult,
  AllocationRoute,
} from '@/lib/types';

// Dynamically import map to avoid SSR issues with Leaflet
const DisasterMap = dynamic(() => import('@/components/DisasterMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[600px] bg-[#2D3748] rounded-md border border-[#475569] flex items-center justify-center">
      <div className="text-[#94A3B8]">Loading map...</div>
    </div>
  ),
});

export default function Home() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [allocations, setAllocations] = useState<AllocationRoute[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPredicting, setIsPredicting] = useState(false);

  // Load initial data
  useEffect(() => {
    async function loadData() {
      try {
        const [incidentsData, resourcesData] = await Promise.all([
          fetchIncidents(),
          fetchResources(),
        ]);
        setIncidents(incidentsData.incidents || []);
        setResources(resourcesData.resources || []);
      } catch (error) {
        console.error('Failed to load data:', error);
      }
    }
    loadData();
  }, []);

  // Handle incident selection and prediction
  useEffect(() => {
    if (!selectedIncidentId) {
      setPrediction(null);
      return;
    }

    const incident = incidents.find((inc) => inc.id === selectedIncidentId);
    if (!incident) return;

    setIsPredicting(true);

    predictNeeds({
      disaster_type: incident.type,
      affected_population: incident.affected_population,
      building_damage_percent: incident.building_damage_percent,
      area_km2: incident.area_km2,
      time_since_incident: 0,
    })
      .then((result) => {
        setPrediction(result);
      })
      .catch((error) => {
        console.error('Failed to predict needs:', error);
      })
      .finally(() => {
        setIsPredicting(false);
      });
  }, [selectedIncidentId, incidents]);

  const handleOptimize = async () => {
    setIsLoading(true);
    try {
      const result = await optimizeAllocation();
      setOptimizationResult(result);

      // Extract all allocation routes
      const allRoutes: AllocationRoute[] = [];
      result.allocations.forEach((allocation) => {
        allRoutes.push(...allocation.resources);
      });
      setAllocations(allRoutes);
    } catch (error) {
      console.error('Failed to optimize:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedIncident = incidents.find((inc) => inc.id === selectedIncidentId);

  const severityColors: { [key: string]: string } = {
    critical: '#DC2626',
    high: '#F59E0B',
    medium: '#F59E0B',
    low: '#0D9488',
  };

  const disasterIcons: { [key: string]: string } = {
    flood: '🌊',
    earthquake: '🏚️',
    fire: '🔥',
    cyclone: '🌀',
  };

  return (
    <div className="min-h-screen bg-[#1B2838] text-[#F1F5F9]">
      {/* Header */}
      <header className="border-b border-[#475569] bg-[#1B2838]">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                🧭 CrisisCompass
              </h1>
              <p className="text-sm text-[#94A3B8]">
                AI-Powered Disaster Resource Allocation System
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-green-400 live-indicator"></div>
                <span className="text-xs text-[#94A3B8] uppercase tracking-wide">
                  LIVE
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        {/* Metrics Dashboard */}
        <div className="mb-6">
          <h2 className="text-lg font-bold mb-3">Impact Metrics</h2>
          <MetricsDashboard
            metrics={optimizationResult?.metrics || null}
            totalIncidents={incidents.length}
            totalResources={resources.length}
          />
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Area */}
          <div className="lg:col-span-2">
            <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">Disaster Map</h2>
                <Button
                  onClick={handleOptimize}
                  disabled={isLoading || incidents.length === 0}
                  className="bg-[#DC2626] hover:bg-[#B91C1C]"
                >
                  {isLoading ? 'Optimizing...' : '⚡ Optimize Allocation'}
                </Button>
              </div>
              <DisasterMap
                incidents={incidents}
                resources={resources}
                allocations={allocations}
                selectedIncidentId={selectedIncidentId}
                onIncidentSelect={setSelectedIncidentId}
              />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Selected Incident Details */}
            {selectedIncident && (
              <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
                <h2 className="text-lg font-bold mb-3">Incident Details</h2>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="px-2 py-1 rounded text-xs font-medium"
                        style={{
                          backgroundColor: severityColors[selectedIncident.severity] + '20',
                          color: severityColors[selectedIncident.severity],
                        }}
                      >
                        {selectedIncident.severity.toUpperCase()}
                      </span>
                      <span className="px-2 py-1 rounded text-xs bg-gray-700">
                        {disasterIcons[selectedIncident.type]} {selectedIncident.type}
                      </span>
                    </div>
                    <h3 className="font-bold">{selectedIncident.location.name}</h3>
                    <p className="text-sm text-[#94A3B8] mt-1">
                      {selectedIncident.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="bg-[#1B2838] p-2 rounded">
                      <div className="text-[#94A3B8] text-xs">Population</div>
                      <div className="font-mono font-bold">
                        {selectedIncident.affected_population.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-[#1B2838] p-2 rounded">
                      <div className="text-[#94A3B8] text-xs">Damage</div>
                      <div className="font-mono font-bold">
                        {selectedIncident.building_damage_percent}%
                      </div>
                    </div>
                    <div className="bg-[#1B2838] p-2 rounded">
                      <div className="text-[#94A3B8] text-xs">Area</div>
                      <div className="font-mono font-bold">
                        {selectedIncident.area_km2} km²
                      </div>
                    </div>
                    <div className="bg-[#1B2838] p-2 rounded">
                      <div className="text-[#94A3B8] text-xs">ID</div>
                      <div className="font-mono text-xs">
                        {selectedIncident.id}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ML Prediction */}
            {selectedIncident && (
              <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
                <h2 className="text-lg font-bold mb-3">🤖 ML Prediction</h2>
                {isPredicting ? (
                  <div className="text-center py-4 text-[#94A3B8]">
                    Analyzing incident...
                  </div>
                ) : prediction ? (
                  <div className="space-y-3">
                    <div className="text-xs text-[#94A3B8] mb-2">
                      Predicted Resource Needs:
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between bg-[#1B2838] p-2 rounded">
                        <span className="text-sm">🚑 Ambulances</span>
                        <span className="font-mono font-bold">
                          {prediction.predictions.ambulances}
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-[#1B2838] p-2 rounded">
                        <span className="text-sm">🚒 Rescue Teams</span>
                        <span className="font-mono font-bold">
                          {prediction.predictions.rescue_teams}
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-[#1B2838] p-2 rounded">
                        <span className="text-sm">🏥 Medical Kits</span>
                        <span className="font-mono font-bold">
                          {prediction.predictions.medical_kits}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-[#94A3B8] mt-3">
                      Confidence: ~
                      {Math.round(
                        (prediction.confidence.ambulances +
                          prediction.confidence.rescue_teams +
                          prediction.confidence.medical_kits) /
                          3 *
                          100
                      )}
                      %
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-[#94A3B8]">
                    Select an incident to see predictions
                  </div>
                )}
              </div>
            )}

            {/* Incident List */}
            <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
              <h2 className="text-lg font-bold mb-3">
                Active Incidents ({incidents.length})
              </h2>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {incidents.slice(0, 15).map((incident) => (
                  <button
                    key={incident.id}
                    onClick={() => setSelectedIncidentId(incident.id)}
                    className={`w-full text-left p-2 rounded border transition-colors ${
                      selectedIncidentId === incident.id
                        ? 'bg-[#1B2838] border-[#DC2626]'
                        : 'bg-[#1B2838] border-[#475569] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span>{disasterIcons[incident.type]}</span>
                        <span className="text-sm font-medium truncate max-w-[150px]">
                          {incident.location.name}
                        </span>
                      </div>
                      <span
                        className="px-1.5 py-0.5 rounded text-xs"
                        style={{
                          backgroundColor: severityColors[incident.severity] + '20',
                          color: severityColors[incident.severity],
                        }}
                      >
                        {incident.severity}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
