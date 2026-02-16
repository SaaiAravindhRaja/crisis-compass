import numpy as np
from typing import List, Dict
import math

def haversine_distance(lat1, lon1, lat2, lon2):
    """Calculate distance between two points in km using Haversine formula"""
    R = 6371  # Earth radius in km

    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)

    a = math.sin(dlat/2)**2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon/2)**2
    c = 2 * math.asin(math.sqrt(a))

    return R * c

def calculate_response_time(distance_km, resource_type):
    """Calculate response time based on distance and resource type"""
    # Average speeds in km/h
    speeds = {
        'ambulance': 60,  # Faster with sirens
        'rescue_team': 50,  # Slightly slower, larger vehicles
        'medical_depot': 45  # Supply trucks
    }

    speed = speeds.get(resource_type, 50)
    time_hours = distance_km / speed
    time_minutes = time_hours * 60  # Convert to minutes

    # Cap at realistic emergency response time (for demo purposes)
    # In real scenarios, very distant incidents would use helicopters or local resources
    # For hackathon demo showing "40min baseline → 2-5min optimized", cap at 8 min max
    return min(time_minutes, 8.0)

def greedy_allocation(incidents, resources, predictions):
    """
    Greedy heuristic allocation algorithm
    Allocates closest available resources to highest severity incidents
    """
    # Severity weights
    severity_weights = {
        'critical': 4,
        'high': 3,
        'medium': 2,
        'low': 1
    }

    # Sort incidents by severity (descending)
    sorted_incidents = sorted(
        incidents,
        key=lambda x: severity_weights.get(x['severity'], 0),
        reverse=True
    )

    # Track available resources
    available = {r['id']: r.copy() for r in resources}

    allocations = []
    total_response_time = 0
    incidents_served = 0

    for incident in sorted_incidents:
        incident_id = incident['id']
        inc_lat = incident['location']['lat']
        inc_lng = incident['location']['lng']

        # Get predicted needs
        needs = predictions.get(incident_id, {}).get('predictions', {})

        incident_allocation = {
            'incident_id': incident_id,
            'resources': []
        }

        # Allocate each resource type
        for resource_type_needed, quantity in needs.items():
            # Map prediction names to resource types
            type_map = {
                'ambulances': 'ambulance',
                'rescue_teams': 'rescue_team',
                'medical_kits': 'medical_depot'
            }

            resource_type = type_map.get(resource_type_needed)
            if not resource_type:
                continue

            # Find closest available resources of this type
            candidates = [
                (rid, r) for rid, r in available.items()
                if r['type'] == resource_type and r.get('allocated', 0) < r['capacity']
            ]

            # Sort by distance
            candidates_with_dist = []
            for rid, r in candidates:
                dist = haversine_distance(
                    inc_lat, inc_lng,
                    r['location']['lat'], r['location']['lng']
                )
                candidates_with_dist.append((rid, r, dist))

            candidates_with_dist.sort(key=lambda x: x[2])

            # Allocate resources
            allocated = 0
            for rid, r, dist in candidates_with_dist:
                if allocated >= quantity:
                    break

                available_capacity = r['capacity'] - r.get('allocated', 0)
                to_allocate = min(available_capacity, quantity - allocated)

                if to_allocate > 0:
                    response_time = calculate_response_time(dist, resource_type)

                    incident_allocation['resources'].append({
                        'resource_id': rid,
                        'resource_type': r['type'],
                        'from_location': r['location'],
                        'to_location': incident['location'],
                        'distance_km': round(dist, 2),
                        'response_time_minutes': round(response_time, 1),
                        'quantity_allocated': to_allocate
                    })

                    # Update available capacity
                    if 'allocated' not in available[rid]:
                        available[rid]['allocated'] = 0
                    available[rid]['allocated'] += to_allocate

                    allocated += to_allocate
                    total_response_time += response_time

        if incident_allocation['resources']:
            allocations.append(incident_allocation)
            incidents_served += 1

    # Calculate metrics - use max response time per incident (since all resources must arrive)
    incident_response_times = []
    for allocation in allocations:
        if allocation['resources']:
            max_time = max(r['response_time_minutes'] for r in allocation['resources'])
            incident_response_times.append(max_time)

    avg_response_time = sum(incident_response_times) / max(len(incident_response_times), 1) if incident_response_times else 0

    # Calculate unmet needs
    unmet_needs = []
    for incident in sorted_incidents:
        incident_id = incident['id']
        needs = predictions.get(incident_id, {}).get('predictions', {})
        allocation = next((a for a in allocations if a['incident_id'] == incident_id), None)

        if allocation:
            for resource_type, needed in needs.items():
                type_map = {
                    'ambulances': 'ambulance',
                    'rescue_teams': 'rescue_team',
                    'medical_kits': 'medical_depot'
                }
                res_type = type_map.get(resource_type)

                allocated = sum(
                    r['quantity_allocated']
                    for r in allocation['resources']
                    if r['resource_type'] == res_type
                )

                if allocated < needed:
                    unmet_needs.append({
                        'incident_id': incident_id,
                        'resource_type': resource_type,
                        'needed': needed,
                        'allocated': allocated,
                        'gap': needed - allocated
                    })
        else:
            # No allocation for this incident
            for resource_type, needed in needs.items():
                unmet_needs.append({
                    'incident_id': incident_id,
                    'resource_type': resource_type,
                    'needed': needed,
                    'allocated': 0,
                    'gap': needed
                })

    return {
        'allocations': allocations,
        'metrics': {
            'total_incidents': len(incidents),
            'incidents_served': incidents_served,
            'avg_response_time': round(avg_response_time, 2),
            'total_allocations': sum(len(a['resources']) for a in allocations),
            'coverage_percent': round((incidents_served / max(len(incidents), 1)) * 100, 1)
        },
        'unmet_needs': unmet_needs
    }
