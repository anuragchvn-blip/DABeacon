'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import Navbar from '@/components/Navbar';

interface Incident {
  id: number;
  l2_id: string;
  l2_name: string;
  type: string;
  severity: string;
  description: string;
  detected_at: string;
  resolved_at: string | null;
  resolution_notes: string | null;
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');

  useEffect(() => {
    fetchIncidents();
    const interval = setInterval(fetchIncidents, 15000); // Refresh every 15s
    return () => clearInterval(interval);
  }, []);

  const fetchIncidents = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/v1/incidents');
      if (response.ok) {
        const data = await response.json();
        // Ensure data is an array
        if (Array.isArray(data)) {
          setIncidents(data);
        } else {
          console.error('Invalid incidents data format:', data);
          setIncidents([]);
        }
      } else {
        console.error('Failed to fetch incidents:', response.status);
        setIncidents([]);
      }
    } catch (error) {
      console.error('Error fetching incidents:', error);
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredIncidents = () => {
    if (!Array.isArray(incidents)) return [];
    
    let filtered = incidents;

    if (filter === 'open') {
      filtered = filtered.filter(i => !i.resolved_at);
    } else if (filter === 'resolved') {
      filtered = filtered.filter(i => i.resolved_at);
    }

    if (severityFilter !== 'all') {
      filtered = filtered.filter(i => i.severity === severityFilter);
    }

    return filtered.sort((a, b) => 
      new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime()
    );
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <Badge variant="danger">Critical</Badge>;
      case 'high':
        return <Badge variant="danger">High</Badge>;
      case 'medium':
        return <Badge variant="warning">Medium</Badge>;
      case 'low':
        return <Badge variant="default">Low</Badge>;
      default:
        return <Badge variant="default">{severity}</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    const typeLabels: { [key: string]: string } = {
      'da_failure': 'DA Failure',
      'delayed_batch': 'Delayed Batch',
      'cost_spike': 'Cost Spike',
      'da_unavailable': 'DA Unavailable',
      'submission_gap': 'Submission Gap'
    };
    return <Badge variant="default">{typeLabels[type] || type}</Badge>;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const getTimeAgo = (dateStr: string) => {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  const openIncidentsCount = Array.isArray(incidents) ? incidents.filter(i => !i.resolved_at).length : 0;
  const criticalCount = Array.isArray(incidents) ? incidents.filter(i => i.severity === 'critical' && !i.resolved_at).length : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Incident Response</h1>
          <p className="text-slate-400">Automated detection and tracking of DA failures and anomalies</p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
            <div className="p-6">
              <p className="text-sm text-slate-400 mb-1">Total Incidents</p>
              <p className="text-3xl font-bold text-white">{Array.isArray(incidents) ? incidents.length : 0}</p>
            </div>
          </Card>

          <Card className="bg-slate-800/30 backdrop-blur-sm border border-red-500/30">
            <div className="p-6">
              <p className="text-sm text-slate-400 mb-1">Open Incidents</p>
              <p className="text-3xl font-bold text-red-400">{openIncidentsCount}</p>
            </div>
          </Card>

          <Card className="bg-slate-800/30 backdrop-blur-sm border border-orange-500/30">
            <div className="p-6">
              <p className="text-sm text-slate-400 mb-1">Critical (Open)</p>
              <p className="text-3xl font-bold text-orange-400">{criticalCount}</p>
            </div>
          </Card>
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-wrap gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Status</label>
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  filter === 'all'
                    ? 'bg-brand-500 text-white'
                    : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('open')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  filter === 'open'
                    ? 'bg-brand-500 text-white'
                    : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
                }`}
              >
                Open
              </button>
              <button
                onClick={() => setFilter('resolved')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  filter === 'resolved'
                    ? 'bg-brand-500 text-white'
                    : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
                }`}
              >
                Resolved
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Severity</label>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as any)}
              className="bg-slate-800/50 border border-slate-700 text-white rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-brand-500 border-r-transparent"></div>
            <p className="mt-4 text-slate-400">Loading incidents...</p>
          </div>
        ) : getFilteredIncidents().length > 0 ? (
          <div className="space-y-4">
            {getFilteredIncidents().map((incident) => (
              <Card 
                key={incident.id} 
                className={`backdrop-blur-sm border transition-all ${
                  incident.resolved_at
                    ? 'bg-slate-800/20 border-slate-700/30'
                    : incident.severity === 'critical'
                    ? 'bg-red-950/20 border-red-500/50'
                    : incident.severity === 'high'
                    ? 'bg-orange-950/20 border-orange-500/50'
                    : 'bg-slate-800/30 border-slate-700/50'
                }`}
              >
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3 flex-wrap">
                      {getSeverityBadge(incident.severity)}
                      {getTypeBadge(incident.type)}
                      <Badge variant="default">{incident.l2_name}</Badge>
                      {incident.resolved_at && (
                        <Badge variant="success">Resolved</Badge>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">{formatDate(incident.detected_at)}</p>
                      <p className="text-xs text-slate-400">{getTimeAgo(incident.detected_at)}</p>
                    </div>
                  </div>

                  <p className="text-white mb-3">{incident.description}</p>

                  {incident.resolved_at && (
                    <div className="mt-4 pt-4 border-t border-slate-700/50">
                      <p className="text-sm text-green-400 mb-1">
                        Resolved {getTimeAgo(incident.resolved_at)}
                      </p>
                      {incident.resolution_notes && (
                        <p className="text-sm text-slate-400">{incident.resolution_notes}</p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
            <div className="p-12 text-center">
              <p className="text-slate-400 text-lg">No incidents found.</p>
              <p className="text-slate-500 text-sm mt-2">
                {filter === 'all' 
                  ? 'All systems operational! 🎉' 
                  : `No ${filter} incidents matching your filters.`}
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
