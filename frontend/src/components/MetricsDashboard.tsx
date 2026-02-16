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
    return value >= threshold ? 'text-glow-success' : 'text-glow-critical';
  };

  const metricCards = [
    {
      label: 'TOTAL INCIDENTS',
      value: totalIncidents,
      suffix: '',
      detail: 'ACTIVE DISASTERS',
      color: 'warning',
      delay: 1
    },
    {
      label: 'INCIDENTS SERVED',
      value: metrics?.incidents_served,
      suffix: ` / ${totalIncidents}`,
      detail: metrics ? `${metrics.coverage_percent}% COVERAGE` : 'AWAITING OPTIMIZATION',
      color: 'info',
      delay: 2
    },
    {
      label: 'RESOURCES ALLOCATED',
      value: metrics?.total_resources_allocated,
      suffix: ` / ${totalResources}`,
      detail: metrics ? `${Math.round((metrics.total_resources_allocated! / totalResources) * 100)}% UTILIZED` : 'AWAITING OPTIMIZATION',
      color: 'info',
      delay: 3
    },
    {
      label: 'AVG RESPONSE TIME',
      value: metrics ? Math.round(metrics.avg_response_time) : null,
      suffix: ' MIN',
      detail: metrics && metrics.response_time_improvement_minutes !== undefined
        ? `↓ ${metrics.response_time_improvement_minutes} MIN VS BASELINE`
        : 'BASELINE: 40 MIN',
      color: metrics && (40 - metrics.avg_response_time) >= 20 ? 'success' : 'critical',
      isGood: metrics ? (40 - metrics.avg_response_time) >= 20 : false,
      delay: 4
    },
    {
      label: 'ESTIMATED LIVES SAVED',
      value: metrics?.estimated_lives_saved,
      suffix: '',
      detail: 'BASED ON RESPONSE TIME IMPROVEMENT',
      color: 'success',
      delay: 5
    },
    {
      label: 'COVERAGE',
      value: metrics ? Math.round(metrics.coverage_percent) : null,
      suffix: '%',
      detail: 'INCIDENTS WITH RESOURCE ALLOCATION',
      color: metrics && metrics.coverage_percent >= 80 ? 'success' : 'warning',
      isGood: metrics ? metrics.coverage_percent >= 80 : false,
      delay: 6
    }
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
      {metricCards.map((card, index) => (
        <div
          key={index}
          className={`glass border border-tactical-${card.color} rounded-lg p-4 relative overflow-hidden reveal-up reveal-delay-${card.delay} hover:scale-105 transition-transform duration-300`}
        >
          <div className={`absolute inset-0 bg-gradient-to-br opacity-5 pointer-events-none ${
            card.color === 'critical' ? 'from-red-500' :
            card.color === 'warning' ? 'from-yellow-500' :
            card.color === 'success' ? 'from-green-500' : 'from-blue-500'
          }`}></div>
          <div className="relative z-10">
            <div className="text-[10px] font-mono uppercase tracking-widest mb-2 opacity-60" style={{ color: 'var(--text-secondary)' }}>
              {card.label}
            </div>
            <div className="text-4xl font-mono font-bold mb-1">
              {card.value !== null && card.value !== undefined ? (
                <>
                  <span className={card.isGood !== undefined ?
                    (card.isGood ? 'text-glow-success' : 'text-glow-warning') :
                    `text-glow-${card.color}`
                  }>
                    <CountUpNumber end={card.value} duration={card.label === 'ESTIMATED LIVES SAVED' ? 2000 : 1500} />
                  </span>
                  <span className="text-sm opacity-50" style={{ color: 'var(--text-secondary)' }}>
                    {card.suffix}
                  </span>
                </>
              ) : (
                <span className="opacity-30" style={{ color: 'var(--text-secondary)' }}>--</span>
              )}
            </div>
            <div className="text-[9px] font-mono uppercase tracking-wider opacity-60" style={{ color: 'var(--text-secondary)' }}>
              {card.detail}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
