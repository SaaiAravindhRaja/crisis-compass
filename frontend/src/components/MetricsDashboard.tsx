'use client';

import { useEffect, useState } from 'react';
import type { OptimizationMetrics } from '@/lib/types';

interface MetricsDashboardProps {
  metrics: OptimizationMetrics | null;
  totalIncidents: number;
  totalResources: number;
}

function CountUpNumber({ end, duration = 1500 }: { end: number; duration?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const increment = end / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);

    return () => clearInterval(timer);
  }, [end, duration]);

  return <span className="count-up">{count.toLocaleString()}</span>;
}

export default function MetricsDashboard({
  metrics,
  totalIncidents,
  totalResources,
}: MetricsDashboardProps) {
  const getStatusColor = (value: number, threshold: number) => {
    return value >= threshold ? 'text-green-400' : 'text-red-400';
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
      {/* Total Incidents */}
      <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
        <div className="text-xs text-[#94A3B8] uppercase tracking-wide mb-1">
          Total Incidents
        </div>
        <div className="text-3xl font-bold font-mono">
          <CountUpNumber end={totalIncidents} />
        </div>
        <div className="text-xs text-[#94A3B8] mt-1">Active disasters</div>
      </div>

      {/* Incidents Served */}
      <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
        <div className="text-xs text-[#94A3B8] uppercase tracking-wide mb-1">
          Incidents Served
        </div>
        <div className="text-3xl font-bold font-mono">
          {metrics ? (
            <>
              <CountUpNumber end={metrics.incidents_served} />
              <span className="text-lg text-[#94A3B8]">
                {' '}
                / {totalIncidents}
              </span>
            </>
          ) : (
            <span className="text-[#94A3B8]">--</span>
          )}
        </div>
        <div className="text-xs text-[#94A3B8] mt-1">
          {metrics ? `${metrics.coverage_percent}% coverage` : 'Awaiting optimization'}
        </div>
      </div>

      {/* Resources Allocated */}
      <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
        <div className="text-xs text-[#94A3B8] uppercase tracking-wide mb-1">
          Resources Allocated
        </div>
        <div className="text-3xl font-bold font-mono">
          {metrics && metrics.total_resources_allocated !== undefined ? (
            <>
              <CountUpNumber end={metrics.total_resources_allocated} />
              <span className="text-lg text-[#94A3B8]">
                {' '}
                / {totalResources}
              </span>
            </>
          ) : (
            <span className="text-[#94A3B8]">--</span>
          )}
        </div>
        <div className="text-xs text-[#94A3B8] mt-1">
          {metrics
            ? `${Math.round((metrics.total_resources_allocated! / totalResources) * 100)}% utilized`
            : 'Awaiting optimization'}
        </div>
      </div>

      {/* Average Response Time */}
      <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
        <div className="text-xs text-[#94A3B8] uppercase tracking-wide mb-1">
          Avg Response Time
        </div>
        <div className="text-3xl font-bold font-mono">
          {metrics ? (
            <>
              <span className={getStatusColor(40 - metrics.avg_response_time, 20)}>
                <CountUpNumber end={Math.round(metrics.avg_response_time)} />
              </span>
              <span className="text-lg text-[#94A3B8]"> min</span>
            </>
          ) : (
            <span className="text-[#94A3B8]">--</span>
          )}
        </div>
        <div className="text-xs mt-1">
          {metrics && metrics.response_time_improvement_minutes !== undefined ? (
            <span className="text-green-400">
              ↓ {metrics.response_time_improvement_minutes} min vs baseline
            </span>
          ) : (
            <span className="text-[#94A3B8]">Baseline: 40 min</span>
          )}
        </div>
      </div>

      {/* Estimated Lives Saved */}
      <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
        <div className="text-xs text-[#94A3B8] uppercase tracking-wide mb-1">
          Estimated Lives Saved
        </div>
        <div className="text-3xl font-bold font-mono text-green-400">
          {metrics && metrics.estimated_lives_saved !== undefined ? (
            <CountUpNumber end={metrics.estimated_lives_saved} duration={2000} />
          ) : (
            <span className="text-[#94A3B8]">--</span>
          )}
        </div>
        <div className="text-xs text-[#94A3B8] mt-1">
          Based on response time improvement
        </div>
      </div>

      {/* Coverage Percentage */}
      <div className="bg-[#2D3748] border border-[#475569] rounded-md p-4">
        <div className="text-xs text-[#94A3B8] uppercase tracking-wide mb-1">
          Coverage
        </div>
        <div className="text-3xl font-bold font-mono">
          {metrics ? (
            <>
              <span className={getStatusColor(metrics.coverage_percent, 80)}>
                <CountUpNumber end={Math.round(metrics.coverage_percent)} />
              </span>
              <span className="text-lg text-[#94A3B8]">%</span>
            </>
          ) : (
            <span className="text-[#94A3B8]">--</span>
          )}
        </div>
        <div className="text-xs text-[#94A3B8] mt-1">
          Incidents with resource allocation
        </div>
      </div>
    </div>
  );
}
