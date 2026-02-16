'use client';

import { useEffect, useState } from 'react';
import { getPerformanceInsights } from '@/lib/api';

interface Insights {
  insights: string[];
  trends?: {
    response_time_trend: string;
    coverage_trend: string;
    response_time_change: number;
    coverage_change: number;
    total_optimizations: number;
    avg_response_time: number;
    avg_coverage: number;
  };
  message?: string;
  total_optimizations?: number;
}

export default function PerformanceInsights() {
  const [insights, setInsights] = useState<Insights | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadInsights();
  }, []);

  const loadInsights = async () => {
    try {
      const data = await getPerformanceInsights();
      setInsights(data);
    } catch (error) {
      console.error('Failed to load insights:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="glass border border-tactical rounded-lg p-5">
        <div className="text-sm font-mono opacity-60" style={{ color: 'var(--text-secondary)' }}>
          LOADING PERFORMANCE ANALYTICS...
        </div>
      </div>
    );
  }

  if (!insights || insights.insights.length === 0) {
    return (
      <div className="glass border border-tactical rounded-lg p-5">
        <h3 className="text-lg font-display mb-3 flex items-center gap-2" style={{ color: 'var(--alert-info)' }}>
          <span>📊</span>
          <span>PERFORMANCE ANALYTICS</span>
        </h3>
        <p className="text-sm font-mono opacity-60" style={{ color: 'var(--text-secondary)' }}>
          {insights?.message || 'Run optimizations to generate performance insights'}
        </p>
      </div>
    );
  }

  const getTrendIcon = (trend: string) => {
    if (trend === 'improving') return '📈';
    if (trend === 'declining') return '📉';
    return '➡️';
  };

  const getTrendColor = (trend: string) => {
    if (trend === 'improving') return 'var(--alert-success)';
    if (trend === 'declining') return 'var(--alert-warning)';
    return 'var(--text-secondary)';
  };

  return (
    <div className="glass border border-tactical-info rounded-lg p-5 relative overflow-hidden reveal-up reveal-delay-2">
      <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/5 rounded-full blur-3xl"></div>

      <div className="relative z-10">
        <h3 className="text-lg font-display mb-4 flex items-center gap-2 text-glow-info">
          <span>📊</span>
          <span>SYSTEM PERFORMANCE ANALYTICS</span>
          <span className="text-xs font-mono opacity-60 ml-auto" style={{ color: 'var(--text-secondary)' }}>
            LEARNING ENABLED
          </span>
        </h3>

        {insights.trends && (
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="glass border border-tactical-success rounded p-3">
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-60 mb-1" style={{ color: 'var(--text-secondary)' }}>
                RESPONSE TIME TREND
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xl">{getTrendIcon(insights.trends.response_time_trend)}</span>
                <div>
                  <div className="text-lg font-mono font-bold" style={{ color: getTrendColor(insights.trends.response_time_trend) }}>
                    {insights.trends.response_time_trend.toUpperCase()}
                  </div>
                  <div className="text-xs font-mono opacity-60" style={{ color: 'var(--text-secondary)' }}>
                    {insights.trends.response_time_change > 0 ? '+' : ''}{insights.trends.response_time_change} min
                  </div>
                </div>
              </div>
            </div>

            <div className="glass border border-tactical-warning rounded p-3">
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-60 mb-1" style={{ color: 'var(--text-secondary)' }}>
                COVERAGE TREND
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xl">{getTrendIcon(insights.trends.coverage_trend)}</span>
                <div>
                  <div className="text-lg font-mono font-bold" style={{ color: getTrendColor(insights.trends.coverage_trend) }}>
                    {insights.trends.coverage_trend.toUpperCase()}
                  </div>
                  <div className="text-xs font-mono opacity-60" style={{ color: 'var(--text-secondary)' }}>
                    {insights.trends.coverage_change > 0 ? '+' : ''}{insights.trends.coverage_change}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider opacity-60 mb-2" style={{ color: 'var(--text-secondary)' }}>
            AI-GENERATED INSIGHTS
          </div>
          {insights.insights.map((insight, idx) => (
            <div
              key={idx}
              className="glass border border-tactical rounded p-3 text-sm font-mono"
              style={{ color: 'var(--text-primary)' }}
            >
              {insight}
            </div>
          ))}
        </div>

        {insights.trends && (
          <div className="mt-4 pt-3 border-t border-tactical">
            <div className="text-[9px] font-mono uppercase tracking-wider opacity-40" style={{ color: 'var(--text-secondary)' }}>
              TOTAL OPTIMIZATIONS: {insights.trends.total_optimizations} //
              AVG RESPONSE: {insights.trends.avg_response_time} MIN //
              AVG COVERAGE: {insights.trends.avg_coverage}%
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
