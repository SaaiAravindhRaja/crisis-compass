from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Optional
import json
import os
from datetime import datetime

from models.demand_predictor import DemandPredictor
from models.optimizer import greedy_allocation, multi_strategy_optimization, lp_optimized_allocation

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

        # Run optimization using Linear Programming
        result = lp_optimized_allocation(incidents, mock_data['resources'], predictions)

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

@app.post("/optimize-strategies")
def optimize_multi_strategy(request: OptimizeRequest):
    """
    Multi-strategy optimization: Calculate speed, coverage, and balanced strategies
    Demonstrates multi-objective optimization and gives decision-makers trade-off analysis
    """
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

        # Run multi-strategy optimization
        result = multi_strategy_optimization(incidents, mock_data['resources'], predictions)

        # Enhance each strategy with estimated lives saved
        severity_impact = {'critical': 1.0, 'high': 0.6, 'medium': 0.3, 'low': 0.1}
        baseline_time = 40

        for strategy_key, strategy_data in result['strategies'].items():
            optimized_time = strategy_data['result']['metrics']['avg_response_time']
            time_improvement = max(0, baseline_time - optimized_time)

            estimated_lives_saved = 0
            for incident in incidents:
                served = any(
                    a['incident_id'] == incident['id']
                    for a in strategy_data['result']['allocations']
                )
                if served:
                    severity_factor = severity_impact.get(incident['severity'], 0.1)
                    pop_factor = incident['affected_population'] / 10000
                    time_improvement_hours = time_improvement / 60
                    estimated_lives_saved += time_improvement_hours * severity_factor * pop_factor

            strategy_data['result']['metrics']['estimated_lives_saved'] = int(estimated_lives_saved)
            strategy_data['result']['metrics']['response_time_improvement_minutes'] = round(time_improvement, 1)
            strategy_data['result']['metrics']['total_resources_allocated'] = sum(
                len(alloc['resources']) for alloc in strategy_data['result']['allocations']
            )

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

@app.get("/analytics/history")
def get_allocation_history():
    """Get historical allocation performance data"""
    try:
        history_path = os.path.join(os.path.dirname(__file__), 'data', 'allocation_history.json')
        if os.path.exists(history_path):
            with open(history_path, 'r') as f:
                history = json.load(f)
            return {"history": history}
        return {"history": []}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/analytics/insights")
def get_performance_insights():
    """
    Generate insights from historical allocation data
    Shows learning capability - system improves over time
    """
    try:
        history_path = os.path.join(os.path.dirname(__file__), 'data', 'allocation_history.json')

        if not os.path.exists(history_path):
            return {
                "insights": [],
                "trends": {},
                "message": "No historical data available yet. Run optimizations to build history."
            }

        with open(history_path, 'r') as f:
            history = json.load(f)

        if len(history) < 2:
            return {
                "insights": ["Limited historical data. Continue using the system to generate insights."],
                "trends": {},
                "total_optimizations": len(history)
            }

        # Analyze trends
        response_times = [h['metrics']['avg_response_time'] for h in history]
        coverage_percentages = [h['metrics']['coverage_percent'] for h in history]
        lives_saved = [h['metrics'].get('estimated_lives_saved', 0) for h in history]

        # Calculate improvements
        recent_response_time = sum(response_times[-3:]) / min(3, len(response_times[-3:]))
        early_response_time = sum(response_times[:3]) / min(3, len(response_times[:3]))
        response_time_improvement = early_response_time - recent_response_time

        recent_coverage = sum(coverage_percentages[-3:]) / min(3, len(coverage_percentages[-3:]))
        early_coverage = sum(coverage_percentages[:3]) / min(3, len(coverage_percentages[:3]))
        coverage_improvement = recent_coverage - early_coverage

        # Generate insights
        insights = []

        if response_time_improvement > 1:
            insights.append(f"✅ Response times improving: {response_time_improvement:.1f} min faster than initial optimizations")
        elif response_time_improvement < -1:
            insights.append(f"⚠️ Response times degrading: {abs(response_time_improvement):.1f} min slower - review resource distribution")
        else:
            insights.append("➡️ Response times stable - consistent performance")

        if coverage_improvement > 5:
            insights.append(f"✅ Coverage improving: {coverage_improvement:.1f}% more incidents served")
        elif coverage_improvement < -5:
            insights.append(f"⚠️ Coverage declining: {abs(coverage_improvement):.1f}% - resource constraints detected")
        else:
            insights.append("➡️ Coverage stable - maintaining service levels")

        total_lives_saved = sum(lives_saved)
        avg_lives_saved = total_lives_saved / len(lives_saved)

        insights.append(f"📊 Total estimated lives saved across {len(history)} optimizations: {int(total_lives_saved)}")
        insights.append(f"📈 Average lives saved per optimization: {int(avg_lives_saved)}")

        # Best performing optimization
        best_idx = response_times.index(min(response_times))
        insights.append(f"🏆 Best response time: {response_times[best_idx]:.1f} min (Optimization #{best_idx + 1})")

        return {
            "insights": insights,
            "trends": {
                "response_time_trend": "improving" if response_time_improvement > 0.5 else "declining" if response_time_improvement < -0.5 else "stable",
                "coverage_trend": "improving" if coverage_improvement > 2 else "declining" if coverage_improvement < -2 else "stable",
                "response_time_change": round(response_time_improvement, 2),
                "coverage_change": round(coverage_improvement, 2),
                "total_optimizations": len(history),
                "avg_response_time": round(sum(response_times) / len(response_times), 2),
                "avg_coverage": round(sum(coverage_percentages) / len(coverage_percentages), 2)
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analytics/record")
def record_allocation_result(metrics: dict):
    """Record allocation result for historical analysis"""
    try:
        history_path = os.path.join(os.path.dirname(__file__), 'data', 'allocation_history.json')

        history = []
        if os.path.exists(history_path):
            with open(history_path, 'r') as f:
                history = json.load(f)

        # Add timestamp and record
        record = {
            "timestamp": datetime.utcnow().isoformat(),
            "metrics": metrics
        }
        history.append(record)

        # Keep last 50 records
        if len(history) > 50:
            history = history[-50:]

        with open(history_path, 'w') as f:
            json.dump(history, f, indent=2)

        return {"success": True, "total_records": len(history)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
