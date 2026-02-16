export interface Location {
  lat: number;
  lng: number;
  name: string;
}

export interface Incident {
  id: string;
  type: 'flood' | 'earthquake' | 'fire' | 'cyclone';
  severity: 'critical' | 'high' | 'medium' | 'low';
  location: Location;
  affected_population: number;
  building_damage_percent: number;
  area_km2: number;
  timestamp: string;
  description: string;
}

export interface Resource {
  id: string;
  type: 'ambulance' | 'rescue_team' | 'medical_depot';
  location: Location;
  status: 'available' | 'allocated';
  capacity: number;
}

export interface Prediction {
  predictions: {
    ambulances: number;
    rescue_teams: number;
    medical_kits: number;
  };
  confidence: {
    ambulances: number;
    rescue_teams: number;
    medical_kits: number;
  };
  feature_importances?: {
    [key: string]: number;
  };
  model_metrics?: any;
}

export interface AllocationRoute {
  resource_id: string;
  resource_type: string;
  from_location: Location;
  to_location: Location;
  distance_km: number;
  response_time_minutes: number;
  quantity_allocated: number;
}

export interface IncidentAllocation {
  incident_id: string;
  resources: AllocationRoute[];
}

export interface OptimizationMetrics {
  total_incidents: number;
  incidents_served: number;
  avg_response_time: number;
  total_allocations: number;
  coverage_percent: number;
  estimated_lives_saved?: number;
  response_time_improvement_minutes?: number;
  total_resources_allocated?: number;
}

export interface OptimizationResult {
  allocations: IncidentAllocation[];
  metrics: OptimizationMetrics;
  unmet_needs: any[];
}
