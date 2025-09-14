import React, { useState, useEffect, useCallback } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';

export {}; // Make this a module to avoid TypeScript issues

// Production interfaces for alert management
interface AlertCondition {
  id: string;
  type: 'MINT_VELOCITY' | 'ERROR_RATE' | 'PERFORMANCE' | 'REVENUE_SPIKE';
  threshold: number;
  comparison: 'greater_than' | 'less_than' | 'equals';
  time_window_minutes: number;
  enabled: boolean;
  collection_id?: string | undefined;
  webhook_url?: string | undefined;
  email?: string | undefined;
  created_at: string;
}

interface AlertSummary {
  id: string;
  type: string;
  message: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  timestamp: string;
  acknowledged: boolean;
  collection_id?: string;
  actual_value?: number;
  threshold_value?: number;
}

interface SystemHealth {
  overall_status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  rpc_health: 'GOOD' | 'SLOW' | 'FAILING';
  websocket_health: 'CONNECTED' | 'DISCONNECTED' | 'RECONNECTING';
  database_health: 'HEALTHY' | 'SLOW' | 'ERROR';
  memory_usage: number;
  cpu_usage: number;
  disk_usage: number;
  last_update: string;
}

// Production API client for alert management
const alertApiClient = {
  async getAlerts(): Promise<{ success: boolean; data: AlertSummary[] }> {
    try {
      const response = await fetch('/api/monitoring/alerts/summary');
      const data = await response.json();
      return { success: response.ok, data: data.data || [] };
    } catch (error) {
      console.error('Error fetching alerts:', error);
      return { success: false, data: [] };
    }
  },

  async acknowledgeAlert(alertId: string): Promise<boolean> {
    try {
      const response = await fetch(`/api/monitoring/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return response.ok;
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      return false;
    }
  },

  async getAlertConditions(): Promise<{ success: boolean; data: AlertCondition[] }> {
    try {
      const response = await fetch('/api/monitoring/alert-conditions');
      const data = await response.json();
      return { success: response.ok, data: data.data || [] };
    } catch (error) {
      console.error('Error fetching alert conditions:', error);
      return { success: false, data: [] };
    }
  },

  async saveAlertCondition(condition: Omit<AlertCondition, 'id' | 'created_at'>): Promise<boolean> {
    try {
      const response = await fetch('/api/monitoring/alert-conditions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(condition)
      });
      return response.ok;
    } catch (error) {
      console.error('Error saving alert condition:', error);
      return false;
    }
  },

  async updateAlertCondition(id: string, updates: Partial<AlertCondition>): Promise<boolean> {
    try {
      const response = await fetch(`/api/monitoring/alert-conditions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      return response.ok;
    } catch (error) {
      console.error('Error updating alert condition:', error);
      return false;
    }
  },

  async deleteAlertCondition(id: string): Promise<boolean> {
    try {
      const response = await fetch(`/api/monitoring/alert-conditions/${id}`, {
        method: 'DELETE'
      });
      return response.ok;
    } catch (error) {
      console.error('Error deleting alert condition:', error);
      return false;
    }
  },

  async getSystemHealth(): Promise<{ success: boolean; data: SystemHealth }> {
    try {
      const response = await fetch('/api/monitoring/system-health');
      const data = await response.json();
      return { success: response.ok, data: data.data };
    } catch (error) {
      console.error('Error fetching system health:', error);
      return { 
        success: false, 
        data: {
          overall_status: 'CRITICAL',
          rpc_health: 'FAILING',
          websocket_health: 'DISCONNECTED',
          database_health: 'ERROR',
          memory_usage: 0,
          cpu_usage: 0,
          disk_usage: 0,
          last_update: new Date().toISOString()
        }
      };
    }
  }
};

export default function MobileAlertManagementDashboard() {
  // State management
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);
  const [alertConditions, setAlertConditions] = useState<AlertCondition[]>([]);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'alerts' | 'conditions' | 'health'>('alerts');
  const [showNewCondition, setShowNewCondition] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // New condition form state
  const [newCondition, setNewCondition] = useState<Omit<AlertCondition, 'id' | 'created_at'>>({
    type: 'MINT_VELOCITY',
    threshold: 10,
    comparison: 'greater_than',
    time_window_minutes: 5,
    enabled: true,
    collection_id: '',
    webhook_url: '',
    email: ''
  });

  // Collections for dropdown
  const COLLECTIONS = [
    { id: 'common', name: 'Common' },
    { id: 'rare', name: 'Rare' },
    { id: 'epic', name: 'Epic' },
    { id: 'legendary', name: 'Legendary' }
  ];

  // Load all data
  const loadData = useCallback(async () => {
    try {
      setIsRefreshing(true);
      
      const [alertsResult, conditionsResult, healthResult] = await Promise.all([
        alertApiClient.getAlerts(),
        alertApiClient.getAlertConditions(),
        alertApiClient.getSystemHealth()
      ]);

      if (alertsResult.success) {
        setAlerts(alertsResult.data);
      }

      if (conditionsResult.success) {
        setAlertConditions(conditionsResult.data);
      }

      if (healthResult.success) {
        setSystemHealth(healthResult.data);
      }

      setLastRefresh(new Date());
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Initialize and set up auto-refresh
  useEffect(() => {
    loadData();
    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(loadData, 30000); // Refresh every 30 seconds
    // return () => clearInterval(interval);
  }, [loadData]);

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      const success = await alertApiClient.acknowledgeAlert(alertId);
      if (success) {
        setAlerts(prev => prev.map(alert => 
          alert.id === alertId ? { ...alert, acknowledged: true } : alert
        ));
      }
    } catch (error) {
      console.error('Error acknowledging alert:', error);
    }
  };

  const handleSaveCondition = async () => {
    try {
      // Clean up empty strings and ensure proper typing
      const conditionToSave: Omit<AlertCondition, 'id' | 'created_at'> = {
        ...newCondition,
        collection_id: newCondition.collection_id?.trim() || undefined,
        webhook_url: newCondition.webhook_url?.trim() || undefined,
        email: newCondition.email?.trim() || undefined
      };

      const success = await alertApiClient.saveAlertCondition(conditionToSave);
      if (success) {
        await loadData(); // Reload conditions
        setShowNewCondition(false);
        setNewCondition({
          type: 'MINT_VELOCITY',
          threshold: 10,
          comparison: 'greater_than',
          time_window_minutes: 5,
          enabled: true,
          collection_id: '',
          webhook_url: '',
          email: ''
        });
      }
    } catch (error) {
      console.error('Error saving condition:', error);
    }
  };

  const handleToggleCondition = async (id: string, enabled: boolean) => {
    try {
      const success = await alertApiClient.updateAlertCondition(id, { enabled });
      if (success) {
        setAlertConditions(prev => prev.map(condition => 
          condition.id === id ? { ...condition, enabled } : condition
        ));
      }
    } catch (error) {
      console.error('Error toggling condition:', error);
    }
  };

  const handleDeleteCondition = async (id: string) => {
    if (!confirm('Are you sure you want to delete this alert condition?')) return;
    
    try {
      const success = await alertApiClient.deleteAlertCondition(id);
      if (success) {
        setAlertConditions(prev => prev.filter(condition => condition.id !== id));
      }
    } catch (error) {
      console.error('Error deleting condition:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'HEALTHY': case 'GOOD': case 'CONNECTED': return 'text-green-400';
      case 'WARNING': case 'SLOW': case 'RECONNECTING': return 'text-yellow-400';
      case 'CRITICAL': case 'FAILING': case 'DISCONNECTED': case 'ERROR': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'LOW': return 'bg-blue-600';
      case 'MEDIUM': return 'bg-yellow-600';
      case 'HIGH': return 'bg-orange-600';
      case 'CRITICAL': return 'bg-red-600';
      default: return 'bg-gray-600';
    }
  };

  const formatTime = (timestamp: string) => new Date(timestamp).toLocaleString();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-white text-lg font-semibold">Loading Alert Dashboard</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Mobile-first header */}
      <div className="bg-gray-800 p-4 lg:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4">
          <div className="mb-4 sm:mb-0">
            <h1 className="text-xl lg:text-2xl font-bold text-white mb-1">
              VNTG Alert Center
            </h1>
            <p className="text-gray-400 text-sm">
              Production monitoring and alerting system
            </p>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={loadData}
              disabled={isRefreshing}
              className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded text-sm font-medium transition-colors"
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </button>
            
            <div className="text-xs text-gray-500">
              {formatTime(lastRefresh.toISOString())}
            </div>
          </div>
        </div>

        {/* System Health Status Bar */}
        {systemHealth && (
          <div className={`p-3 rounded-lg border ${
            systemHealth.overall_status === 'HEALTHY' ? 'bg-green-900/20 border-green-700' :
            systemHealth.overall_status === 'WARNING' ? 'bg-yellow-900/20 border-yellow-700' :
            'bg-red-900/20 border-red-700'
          }`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${
                  systemHealth.overall_status === 'HEALTHY' ? 'bg-green-400' :
                  systemHealth.overall_status === 'WARNING' ? 'bg-yellow-400' :
                  'bg-red-400'
                }`}></div>
                <span className={`font-semibold text-sm ${getStatusColor(systemHealth.overall_status)}`}>
                  System {systemHealth.overall_status}
                </span>
              </div>
              
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className={getStatusColor(systemHealth.rpc_health)}>
                  RPC: {systemHealth.rpc_health}
                </span>
                <span className={getStatusColor(systemHealth.websocket_health)}>
                  WS: {systemHealth.websocket_health}
                </span>
                <span className={getStatusColor(systemHealth.database_health)}>
                  DB: {systemHealth.database_health}
                </span>
                <span className="text-gray-400">
                  Mem: {systemHealth.memory_usage.toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile tab navigation */}
      <div className="bg-gray-800 border-t border-gray-700">
        <div className="flex">
          {[
            { id: 'alerts', label: 'Active Alerts', count: alerts.filter(a => !a.acknowledged).length },
            { id: 'conditions', label: 'Alert Rules', count: alertConditions.filter(c => c.enabled).length },
            { id: 'health', label: 'System Health', count: null }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 px-3 py-4 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'text-white bg-gray-700 border-b-2 border-purple-500'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
              }`}
            >
              <div className="flex items-center justify-center space-x-2">
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                {tab.count !== null && tab.count > 0 && (
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                    tab.id === 'alerts' ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 lg:p-6">
        {/* Active Alerts Tab */}
        {activeTab === 'alerts' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between">
              <h2 className="text-lg font-semibold text-white mb-2 sm:mb-0">
                Active Alerts ({alerts.filter(a => !a.acknowledged).length})
              </h2>
            </div>

            {alerts.filter(a => !a.acknowledged).length === 0 ? (
              <div className="bg-gray-800 rounded-lg p-8 text-center">
                <div className="text-4xl mb-4">✅</div>
                <h3 className="text-lg font-semibold text-white mb-2">All Clear!</h3>
                <p className="text-gray-400">No active alerts at this time.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.filter(a => !a.acknowledged).map(alert => (
                  <div key={alert.id} className="bg-gray-800 rounded-lg p-4 border-l-4 border-red-500">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between">
                      <div className="flex-1 mb-3 sm:mb-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className={`px-2 py-1 rounded text-xs font-medium text-white ${getSeverityColor(alert.severity)}`}>
                            {alert.severity}
                          </span>
                          <span className="text-gray-400 text-xs">
                            {alert.type}
                          </span>
                          {alert.collection_id && (
                            <span className="px-2 py-1 bg-gray-700 rounded text-xs text-gray-300">
                              {alert.collection_id.toUpperCase()}
                            </span>
                          )}
                        </div>
                        
                        <p className="text-white font-medium mb-1">{alert.message}</p>
                        
                        <div className="text-sm text-gray-400">
                          <div className="flex flex-wrap gap-4">
                            <span>Time: {formatTime(alert.timestamp)}</span>
                            {alert.actual_value !== undefined && (
                              <span>Value: {alert.actual_value}</span>
                            )}
                            {alert.threshold_value !== undefined && (
                              <span>Threshold: {alert.threshold_value}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <button
                        onClick={() => handleAcknowledgeAlert(alert.id)}
                        className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-medium transition-colors whitespace-nowrap"
                      >
                        Acknowledge
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Recent acknowledged alerts */}
            {alerts.filter(a => a.acknowledged).length > 0 && (
              <div className="mt-8">
                <h3 className="text-lg font-semibold text-white mb-4">
                  Recently Acknowledged ({alerts.filter(a => a.acknowledged).length})
                </h3>
                <div className="space-y-2">
                  {alerts.filter(a => a.acknowledged).slice(0, 5).map(alert => (
                    <div key={alert.id} className="bg-gray-800 rounded-lg p-3 opacity-60">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className={`px-2 py-1 rounded text-xs font-medium text-white ${getSeverityColor(alert.severity)}`}>
                              {alert.severity}
                            </span>
                            <span className="text-gray-500 text-xs">{alert.type}</span>
                          </div>
                          <p className="text-gray-300 text-sm">{alert.message}</p>
                        </div>
                        <div className="text-xs text-gray-500 mt-2 sm:mt-0">
                          ✓ Acknowledged
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Alert Conditions Tab */}
        {activeTab === 'conditions' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between">
              <h2 className="text-lg font-semibold text-white mb-2 sm:mb-0">
                Alert Conditions ({alertConditions.length})
              </h2>
              <button
                onClick={() => setShowNewCondition(true)}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded font-medium transition-colors"
              >
                Add New Rule
              </button>
            </div>

            {/* New condition form */}
            {showNewCondition && (
              <div className="bg-gray-800 rounded-lg p-4 border border-gray-600">
                <h3 className="text-lg font-semibold text-white mb-4">Create New Alert Rule</h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Alert Type</label>
                    <select
                      value={newCondition.type}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, type: e.target.value as any }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="MINT_VELOCITY">Mint Velocity</option>
                      <option value="ERROR_RATE">Error Rate</option>
                      <option value="PERFORMANCE">Performance</option>
                      <option value="REVENUE_SPIKE">Revenue Spike</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Collection</label>
                    <select
                      value={newCondition.collection_id}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, collection_id: e.target.value }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="">All Collections</option>
                      {COLLECTIONS.map(collection => (
                        <option key={collection.id} value={collection.id}>{collection.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Threshold</label>
                    <input
                      type="number"
                      step="0.1"
                      value={newCondition.threshold}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, threshold: parseFloat(e.target.value) }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Comparison</label>
                    <select
                      value={newCondition.comparison}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, comparison: e.target.value as any }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="greater_than">Greater Than</option>
                      <option value="less_than">Less Than</option>
                      <option value="equals">Equals</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Time Window (minutes)</label>
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      value={newCondition.time_window_minutes}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, time_window_minutes: parseInt(e.target.value) }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Webhook URL (optional)</label>
                    <input
                      type="url"
                      value={newCondition.webhook_url}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, webhook_url: e.target.value }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                      placeholder="https://..."
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-300 mb-2">Email (optional)</label>
                    <input
                      type="email"
                      value={newCondition.email}
                      onChange={(e) => setNewCondition(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                      placeholder="admin@vntg.io"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 mt-6">
                  <button
                    onClick={() => setShowNewCondition(false)}
                    className="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveCondition}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded transition-colors"
                  >
                    Create Rule
                  </button>
                </div>
              </div>
            )}

            {/* Existing conditions */}
            <div className="space-y-3">
              {alertConditions.map(condition => (
                <div key={condition.id} className="bg-gray-800 rounded-lg p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between">
                    <div className="flex-1 mb-3 sm:mb-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          condition.enabled ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'
                        }`}>
                          {condition.enabled ? 'ENABLED' : 'DISABLED'}
                        </span>
                        <span className="text-gray-400 text-xs">{condition.type}</span>
                        {condition.collection_id && (
                          <span className="px-2 py-1 bg-gray-700 rounded text-xs text-gray-300">
                            {condition.collection_id.toUpperCase()}
                          </span>
                        )}
                      </div>
                      
                      <p className="text-white font-medium mb-1">
                        {condition.type.replace('_', ' ')} {condition.comparison.replace('_', ' ')} {condition.threshold}
                      </p>
                      
                      <p className="text-sm text-gray-400">
                        Time window: {condition.time_window_minutes} minutes
                        {condition.webhook_url && ' • Webhook configured'}
                        {condition.email && ' • Email configured'}
                      </p>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleToggleCondition(condition.id, !condition.enabled)}
                        className={`px-3 py-2 rounded text-sm font-medium transition-colors ${
                          condition.enabled
                            ? 'bg-yellow-600 hover:bg-yellow-700 text-white'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                        }`}
                      >
                        {condition.enabled ? 'Disable' : 'Enable'}
                      </button>
                      
                      <button
                        onClick={() => handleDeleteCondition(condition.id)}
                        className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm font-medium transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {alertConditions.length === 0 && (
              <div className="bg-gray-800 rounded-lg p-8 text-center">
                <div className="text-4xl mb-4">⚙️</div>
                <h3 className="text-lg font-semibold text-white mb-2">No Alert Rules</h3>
                <p className="text-gray-400 mb-4">Create your first alert condition to start monitoring.</p>
                <button
                  onClick={() => setShowNewCondition(true)}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded font-medium transition-colors"
                >
                  Create First Rule
                </button>
              </div>
            )}
          </div>
        )}

        {/* System Health Tab */}
        {activeTab === 'health' && systemHealth && (
          <div className="space-y-6">
            <div className="bg-gray-800 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-white mb-4">System Health Overview</h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="text-center p-4 bg-gray-700 rounded-lg">
                  <div className={`text-2xl font-bold mb-1 ${getStatusColor(systemHealth.overall_status)}`}>
                    {systemHealth.overall_status}
                  </div>
                  <div className="text-gray-400 text-sm">Overall Status</div>
                </div>
                
                <div className="text-center p-4 bg-gray-700 rounded-lg">
                  <div className={`text-2xl font-bold mb-1 ${getStatusColor(systemHealth.rpc_health)}`}>
                    {systemHealth.rpc_health}
                  </div>
                  <div className="text-gray-400 text-sm">RPC Health</div>
                </div>
                
                <div className="text-center p-4 bg-gray-700 rounded-lg">
                  <div className={`text-2xl font-bold mb-1 ${getStatusColor(systemHealth.websocket_health)}`}>
                    {systemHealth.websocket_health}
                  </div>
                  <div className="text-gray-400 text-sm">WebSocket</div>
                </div>
                
                <div className="text-center p-4 bg-gray-700 rounded-lg">
                  <div className={`text-2xl font-bold mb-1 ${getStatusColor(systemHealth.database_health)}`}>
                    {systemHealth.database_health}
                  </div>
                  <div className="text-gray-400 text-sm">Database</div>
                </div>
              </div>
              
              {/* Resource Usage */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-gray-700 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 text-sm">Memory Usage</span>
                    <span className="text-white font-medium">{systemHealth.memory_usage.toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-gray-600 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all duration-300 ${
                        systemHealth.memory_usage > 80 ? 'bg-red-500' :
                        systemHealth.memory_usage > 60 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${Math.min(systemHealth.memory_usage, 100)}%` }}
                    ></div>
                  </div>
                </div>
                
                <div className="bg-gray-700 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 text-sm">CPU Usage</span>
                    <span className="text-white font-medium">{systemHealth.cpu_usage.toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-gray-600 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all duration-300 ${
                        systemHealth.cpu_usage > 80 ? 'bg-red-500' :
                        systemHealth.cpu_usage > 60 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${Math.min(systemHealth.cpu_usage, 100)}%` }}
                    ></div>
                  </div>
                </div>
                
                <div className="bg-gray-700 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 text-sm">Disk Usage</span>
                    <span className="text-white font-medium">{systemHealth.disk_usage.toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-gray-600 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all duration-300 ${
                        systemHealth.disk_usage > 80 ? 'bg-red-500' :
                        systemHealth.disk_usage > 60 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${Math.min(systemHealth.disk_usage, 100)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
              
              <div className="mt-4 text-xs text-gray-500 text-center">
                Last updated: {formatTime(systemHealth.last_update)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}