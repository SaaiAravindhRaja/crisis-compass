from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Optional
import json
import os
from datetime import datetime

from models.demand_predictor import DemandPredictor
from models.optimizer import greedy_allocation

app = FastAPI(title="CrisisCompass API", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load mock data
data_path = os.path.join(os.path.dirname(__file__), 'data', 'mock_scenarios.json')
with open(data_path, 'r') as f:
    mock_data = json.load(f)

# Initialize ML predictor
predictor = DemandPredictor()

# Request/Response models
class Location(BaseModel):
    lat: float
    lng: float
    name: str

class PredictRequest(BaseModel):
    disaster_type: str
    affected_population: int
    building_damage_percent: float
    area_km2: float
    time_since_incident: Optional[float] = 0

class OptimizeRequest(BaseModel):
    incident_ids: Optional[List[str]] = None  # If None, optimize all

@app.get("/")
def read_root():
    return {
        "message": "CrisisCompass API",
        "version": "1.0.0",
        "endpoints": ["/incidents", "/resources", "/predict", "/optimize", "/metrics"]
    }

@app.get("/incidents")
def get_incidents():
    """Get all disaster incidents"""
    return {"incidents": mock_data['incidents']}

@app.get("/resources")
def get_resources():
    """Get all available resources"""
    return {"resources": mock_data['resources']}

@app.post("/predict")
def predict_needs(request: PredictRequest):
    """Predict resource needs for an incident using ML"""
    try:
        incident_data = {
            'disaster_type': request.disaster_type,
            'affected_population': request.affected_population,
            'building_damage_percent': request.building_damage_percent,
            'area_km2': request.area_km2,
            'time_since_incident': request.time_since_incident
        }

        result = predictor.predict(incident_data)
        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict-batch")
def predict_batch():
    """Predict needs for all current incidents"""
    try:
        predictions = {}

        for incident in mock_data['incidents']:
            incident_data = {
                'disaster_type': incident['type'],
                'affected_population': incident['affected_population'],
                'building_damage_percent': incident['building_damage_percent'],
                'area_km2': incident['area_km2'],
                'time_since_incident': 0  # Could calculate from timestamp
            }

            result = predictor.predict(incident_data)
            predictions[incident['id']] = result

        return {'predictions': predictions}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/optimize")
def optimize_allocation(request: OptimizeRequest):
    """Optimize resource allocation using constraint optimization"""
    try:
        # Get incidents to optimize
        if request.incident_ids:
            incidents = [
                inc for inc in mock_data['incidents']
                if inc['id'] in request.incident_ids
            ]
        else:
            incidents = mock_data['incidents']

        # Get predictions for all incidents
        predictions = {}
        for incident in incidents:
            incident_data = {
                'disaster_type': incident['type'],
                'affected_population': incident['affected_population'],
                'building_damage_percent': incident['building_damage_percent'],
                'area_km2': incident['area_km2'],
                'time_since_incident': 0
            }
            result = predictor.predict(incident_data)
            predictions[incident['id']] = result

        # Run optimization
        result = greedy_allocation(incidents, mock_data['resources'], predictions)

        # Calculate additional metrics
        total_resources_allocated = sum(
            len(alloc['resources']) for alloc in result['allocations']
        )

        # Estimate lives saved (simplified formula)
        # Baseline: 40 min response time, Optimized: avg response time from result
        baseline_time = 40  # minutes
        optimized_time = result['metrics']['avg_response_time']
        time_improvement = max(0, baseline_time - optimized_time)

        # Calculate based on severity and population (conservative estimate)
        # Formula: for each served incident, lives saved = (time_improvement_hours) * severity_factor * (pop/10000)
        # This assumes roughly 1 life saved per hour of time improvement per 10k affected people for critical incidents
        estimated_lives_saved = 0
        severity_impact = {'critical': 1.0, 'high': 0.6, 'medium': 0.3, 'low': 0.1}

        for incident in incidents:
            served = any(a['incident_id'] == incident['id'] for a in result['allocations'])
            if served:
                severity_factor = severity_impact.get(incident['severity'], 0.1)
                pop_factor = incident['affected_population'] / 10000  # Lives per 10k people
                time_improvement_hours = time_improvement / 60  # Convert to hours
                estimated_lives_saved += time_improvement_hours * severity_factor * pop_factor

        result['metrics']['estimated_lives_saved'] = int(estimated_lives_saved)
        result['metrics']['response_time_improvement_minutes'] = round(time_improvement, 1)
        result['metrics']['total_resources_allocated'] = total_resources_allocated

        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/metrics")
def get_model_metrics():
    """Get ML model performance metrics"""
    return predictor.get_model_metrics()

@app.get("/health")
def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
