const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export async function fetchIncidents() {
  const response = await fetch(`${API_BASE_URL}/incidents`);
  if (!response.ok) throw new Error('Failed to fetch incidents');
  return response.json();
}

export async function fetchResources() {
  const response = await fetch(`${API_BASE_URL}/resources`);
  if (!response.ok) throw new Error('Failed to fetch resources');
  return response.json();
}

export async function predictNeeds(incidentData: any) {
  const response = await fetch(`${API_BASE_URL}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(incidentData),
  });
  if (!response.ok) throw new Error('Failed to predict needs');
  return response.json();
}

export async function predictBatch() {
  const response = await fetch(`${API_BASE_URL}/predict-batch`, {
    method: 'POST',
  });
  if (!response.ok) throw new Error('Failed to predict batch');
  return response.json();
}

export async function optimizeAllocation(incidentIds?: string[]) {
  const response = await fetch(`${API_BASE_URL}/optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ incident_ids: incidentIds }),
  });
  if (!response.ok) throw new Error('Failed to optimize allocation');
  return response.json();
}

export async function getModelMetrics() {
  const response = await fetch(`${API_BASE_URL}/metrics`);
  if (!response.ok) throw new Error('Failed to fetch model metrics');
  return response.json();
}

export async function optimizeMultiStrategy(incidentIds?: string[]) {
  const response = await fetch(`${API_BASE_URL}/optimize-strategies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ incident_ids: incidentIds }),
  });
  if (!response.ok) throw new Error('Failed to optimize multi-strategy');
  return response.json();
}

export async function getPerformanceInsights() {
  const response = await fetch(`${API_BASE_URL}/analytics/insights`);
  if (!response.ok) throw new Error('Failed to fetch insights');
  return response.json();
}

export async function getAllocationHistory() {
  const response = await fetch(`${API_BASE_URL}/analytics/history`);
  if (!response.ok) throw new Error('Failed to fetch history');
  return response.json();
}

export async function recordAllocationResult(metrics: any) {
  const response = await fetch(`${API_BASE_URL}/analytics/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metrics),
  });
  if (!response.ok) throw new Error('Failed to record result');
  return response.json();
}
