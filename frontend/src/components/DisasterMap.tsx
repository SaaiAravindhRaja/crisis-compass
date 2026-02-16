'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Incident, Resource, AllocationRoute } from '@/lib/types';

interface DisasterMapProps {
  incidents: Incident[];
  resources: Resource[];
  allocations: AllocationRoute[];
  selectedIncidentId: string | null;
  onIncidentSelect: (incidentId: string) => void;
}

export default function DisasterMap({
  incidents,
  resources,
  allocations,
  selectedIncidentId,
  onIncidentSelect,
}: DisasterMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const routesRef = useRef<L.Polyline[]>([]);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView([20.5937, 78.9629], 5);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map);

    mapRef.current = map;

    // Fix Leaflet container size detection
    const timer = setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize();
        mapRef.current.setView([20.5937, 78.9629], 5);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Render incidents
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Clear existing markers
    Object.values(markersRef.current).forEach((marker) => marker.remove());
    markersRef.current = {};

    // Severity colors
    const severityColors: { [key: string]: string } = {
      critical: '#e5484d',
      high: '#f0a500',
      medium: '#8b929e',
      low: '#46a758',
    };

    // Disaster type icons
    const disasterIcons: { [key: string]: string } = {
      flood: '🌊',
      earthquake: '🏚️',
      fire: '🔥',
      cyclone: '🌀',
    };

    incidents.forEach((incident) => {
      const color = severityColors[incident.severity];
      const icon = disasterIcons[incident.type];

      const markerIcon = L.divIcon({
        className: 'custom-marker',
        html: `
          <div class="relative ${incident.severity === 'critical' ? 'pulse-critical' : ''}">
            <div style="background-color: ${color}; border: 2px solid white; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.3);">
              ${icon}
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([incident.location.lat, incident.location.lng], {
        icon: markerIcon,
      }).addTo(map);

      const popupContent = `
        <div class="p-2">
          <h3 class="font-bold text-sm mb-1">${incident.location.name}</h3>
          <div class="space-y-1 text-xs">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded" style="background-color: ${color}20; color: ${color};">
                ${incident.severity.toUpperCase()}
              </span>
              <span class="px-2 py-0.5 rounded bg-gray-700 text-gray-200">
                ${icon} ${incident.type}
              </span>
            </div>
            <p class="text-gray-300">${incident.description}</p>
            <div class="text-gray-400 font-mono">
              <div>Population: ${incident.affected_population.toLocaleString()}</div>
              <div>Damage: ${incident.building_damage_percent}%</div>
              <div>Area: ${incident.area_km2} km²</div>
            </div>
          </div>
        </div>
      `;

      marker.bindPopup(popupContent);

      marker.on('click', () => {
        onIncidentSelect(incident.id);
      });

      markersRef.current[incident.id] = marker;

      // Highlight selected incident
      if (incident.id === selectedIncidentId) {
        marker.openPopup();
      }
    });
  }, [incidents, selectedIncidentId, onIncidentSelect]);

  // Render resources
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    const resourceIcons: { [key: string]: string } = {
      ambulance: '🚑',
      rescue_team: '🚒',
      medical_depot: '🏥',
    };

    resources.forEach((resource) => {
      const icon = resourceIcons[resource.type];

      const markerIcon = L.divIcon({
        className: 'resource-marker',
        html: `
          <div style="background-color: #1a1e27; border: 2px solid #46a758; border-radius: 4px; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; font-size: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.5);">
            ${icon}
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([resource.location.lat, resource.location.lng], {
        icon: markerIcon,
      }).addTo(map);

      const popupContent = `
        <div class="p-2">
          <h3 class="font-bold text-xs">${resource.location.name}</h3>
          <div class="text-xs text-gray-300">
            <div>${icon} ${resource.type.replace('_', ' ')}</div>
            <div>Capacity: ${resource.capacity}</div>
            <div class="text-green-400">${resource.status}</div>
          </div>
        </div>
      `;

      marker.bindPopup(popupContent);
    });
  }, [resources]);

  // Render allocation routes with priority-based colors
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Clear existing routes
    routesRef.current.forEach((route) => route.remove());
    routesRef.current = [];

    // Severity-based route colors (priority visualization)
    const routeColors: { [key: string]: string } = {
      critical: '#e5484d',
      high: '#f0a500',
      medium: '#8b929e',
      low: '#46a758',
    };

    allocations.forEach((allocation) => {
      const { from_location, to_location } = allocation;

      // Find incident at destination to get severity
      const incident = incidents.find(
        (inc) =>
          inc.location.lat === to_location.lat &&
          inc.location.lng === to_location.lng
      );

      const severity = incident?.severity || 'medium';
      const routeColor = routeColors[severity];
      const routeWeight = severity === 'critical' ? 4 : 3; // Thicker lines for critical

      const polyline = L.polyline(
        [
          [from_location.lat, from_location.lng],
          [to_location.lat, to_location.lng],
        ],
        {
          color: routeColor,
          weight: routeWeight,
          opacity: severity === 'critical' ? 0.9 : 0.7,
          dashArray: severity === 'critical' ? '5, 5' : '10, 5',
        }
      ).addTo(map);

      // Add a simple marker at the end point to indicate direction
      const endMarker = L.circleMarker(
        [to_location.lat, to_location.lng],
        {
          radius: severity === 'critical' ? 6 : 5,
          fillColor: routeColor,
          color: '#FFFFFF',
          weight: 2,
          fillOpacity: 1,
        }
      ).addTo(map);

      routesRef.current.push(polyline);
      routesRef.current.push(endMarker as any);
    });
  }, [allocations, incidents]);

  return (
    <div
      ref={mapContainerRef}
      className="w-full h-full rounded-lg overflow-hidden"
      style={{ minHeight: '600px', border: '1px solid var(--border)' }}
    />
  );
}
