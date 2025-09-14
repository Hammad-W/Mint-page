import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { Connection } from '@solana/web3.js';

// Production interfaces matching the Solana monitor service
interface RealTimeMintTransaction {
  id: string;
  signature: string;
  wallet_address: string;
  collection_id: string;
  collection_name: string;
  nft_mint_address: string;
  candy_machine_address: string;
  phase_type: 'GTD' | 'FCFS' | 'PUBLIC';
  quantity: number;
  price_paid_sol: number;
  price_paid_usd: number;
  mint_number?: number;
  block_time: number;
  slot: number;
  network: 'devnet' | 'mainnet-beta';
  status: 'confirmed' | 'finalized';
  transaction_fee: number;
  compute_units_consumed?: number;
  created_at: string;
  updated_at: string;
}

interface MintVelocityMetrics {
  collection_id: string;
  mints_per_minute: number;
  mints_per_hour: number;
  revenue_per_minute: number;
  unique_wallets_last_hour: number;
  average_mint_size: number;
  peak_velocity: number;
  timestamp: number;
}

interface SystemPerformanceMetrics {
  rpc_response_times: {
    average_ms: number;
    min_ms: number;
    max_ms: number;
    p95_ms: number;
  };
  websocket_health: {
    connected: boolean;
    reconnection_count: number;
    last_message_timestamp: number;
    message_rate_per_second: number;
  };
  error_rates: {
    parse_errors_per_minute: number;
    rpc_failures_per_minute: number;
    database_errors_per_minute: number;
  };
  memory_usage: {
    heap_used_mb: number;
    heap_total_mb: number;
    external_mb: number;
  };
}

interface FilterOptions {
  collection: string;
  timeRange: string;
  status: string;
  minAmount: number;
  maxAmount: number;
  phase: string;
}

interface AlertSummary {
  id: string;
  type: string;
  message: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  timestamp: string;
  acknowledged: boolean;
}

// Production API client for real database operations
const productionApiClient = {
  async getMintTransactions(filters: FilterOptions): Promise<{ success: boolean; data: RealTimeMintTransaction[] }> {
    try {
      const params = new URLSearchParams();
      if (filters.collection !== 'all') params.append('collection', filters.collection);
      if (filters.timeRange !== 'all') params.append('timeRange', filters.timeRange);
      if (filters.status !== 'all') params.append('status', filters.status);
      if (filters.phase !== 'all') params.append('phase', filters.phase);
      if (filters.minAmount > 0) params.append('minAmount', filters.minAmount.toString());
      if (filters.maxAmount > 0) params.append('maxAmount', filters.maxAmount.toString());

      const response = await fetch(`/api/monitoring/transactions?${params}`);
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error || 'Failed to fetch transactions');
      
      return { success: true, data: data.data || [] };
    } catch (error) {
      console.error('Error fetching mint transactions:', error);
      return { success: false, data: [] };
    }
  },

  async getVelocityMetrics(): Promise<{ success: boolean; data: MintVelocityMetrics[] }> {
    try {
      const response = await fetch('/api/monitoring/velocity');
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error || 'Failed to fetch velocity metrics');
      
      return { success: true, data: data.data || [] };
    } catch (error) {
      console.error('Error fetching velocity metrics:', error);
      return { success: false, data: [] };
    }
  },

  async getPerformanceMetrics(): Promise<{ success: boolean; data: SystemPerformanceMetrics }> {
    try {
      const response = await fetch('/api/monitoring/performance');
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error || 'Failed to fetch performance metrics');
      
      return { success: true, data: data.data };
    } catch (error) {
      console.error('Error fetching performance metrics:', error);
      return { success: false, data: getDefaultPerformanceMetrics() };
    }
  },

  async getAlertSummary(): Promise<{ success: boolean; data: AlertSummary[] }> {
    try {
      const response = await fetch('/api/monitoring/alerts/summary');
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error || 'Failed to fetch alerts');
      
      return { success: true, data: data.data || [] };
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

  async exportTransactions(filters: FilterOptions, format: 'csv' | 'json'): Promise<string> {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      if (filters.collection !== 'all') params.append('collection', filters.collection);
      if (filters.timeRange !== 'all') params.append('timeRange', filters.timeRange);
      
      const response = await fetch(`/api/monitoring/export?${params}`);
      
      if (!response.ok) throw new Error('Export failed');
      
      return await response.text();
    } catch (error) {
      console.error('Error exporting transactions:', error);
      throw error;
    }
  }
};

function getDefaultPerformanceMetrics(): SystemPerformanceMetrics {
  return {
    rpc_response_times: { average_ms: 0, min_ms: 0, max_ms: 0, p95_ms: 0 },
    websocket_health: { connected: false, reconnection_count: 0, last_message_timestamp: 0, message_rate_per_second: 0 },
    error_rates: { parse_errors_per_minute: 0, rpc_failures_per_minute: 0, database_errors_per_minute: 0 },
    memory_usage: { heap_used_mb: 0, heap_total_mb: 0, external_mb: 0 }
  };
}

// Real-time WebSocket connection for live updates
class ProductionWebSocketManager {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private callbacks: Map<string, (data: any) => void> = new Map();

  constructor() {
    this.connect();
  }

  private connect() {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/monitoring/ws`;
      
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = () => {
        console.log('Production WebSocket connected');
        this.reconnectAttempts = 0;
        this.emitEvent('connection_established', { connected: true });
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.emitEvent(message.type, message.data);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      this.ws.onclose = () => {
        console.log('WebSocket connection closed');
        this.emitEvent('connection_lost', { connected: false });
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.emitEvent('connection_error', { error });
      };

    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      this.attemptReconnect();
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts), 30000);
      
      setTimeout(() => {
        console.log(`Attempting WebSocket reconnection ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
        this.connect();
      }, delay);
    }
  }

  public addEventListener(event: string, callback: (data: any) => void) {
    this.callbacks.set(event, callback);
  }

  public removeEventListener(event: string) {
    this.callbacks.delete(event);
  }

  private emitEvent(event: string, data: any) {
    const callback = this.callbacks.get(event);
    if (callback) {
      callback(data);
    }
  }

  public disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export default function ProductionLiveMintMonitor() {
  // State management
  const { connection } = useConnection();
  const [transactions, setTransactions] = useState<RealTimeMintTransaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<RealTimeMintTransaction[]>([]);
  const [velocityMetrics, setVelocityMetrics] = useState<Map<string, MintVelocityMetrics>>(new Map());
  const [performanceMetrics, setPerformanceMetrics] = useState<SystemPerformanceMetrics>(getDefaultPerformanceMetrics());
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  // Filter state
  const [filters, setFilters] = useState<FilterOptions>({
    collection: 'all',
    timeRange: '1h',
    status: 'all',
    minAmount: 0,
    maxAmount: 0,
    phase: 'all'
  });

  // Real-time connection manager
  const wsManager = useRef<ProductionWebSocketManager | null>(null);

  // Collection configurations
  const COLLECTIONS = [
    { id: 'common', name: 'Common', color: '#6B7280', price: 0.594 },
    { id: 'rare', name: 'Rare', color: '#3B82F6', price: 0.9 },
    { id: 'epic', name: 'Epic', color: '#8B5CF6', price: 1.62 },
    { id: 'legendary', name: 'Legendary', color: '#F59E0B', price: 2.7 }
  ];

  // Initialize WebSocket connection
  useEffect(() => {
    wsManager.current = new ProductionWebSocketManager();
    
    // Set up event listeners
    wsManager.current.addEventListener('connection_established', () => setIsConnected(true));
    wsManager.current.addEventListener('connection_lost', () => setIsConnected(false));
    wsManager.current.addEventListener('new_mint', handleNewMint);
    wsManager.current.addEventListener('velocity_updated', handleVelocityUpdate);
    wsManager.current.addEventListener('performance_updated', handlePerformanceUpdate);
    wsManager.current.addEventListener('alert_triggered', handleNewAlert);

    return () => {
      if (wsManager.current) {
        wsManager.current.disconnect();
      }
    };
  }, []);

  // Load initial data
  useEffect(() => {
    loadInitialData();
    const interval = setInterval(loadInitialData, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  // Apply filters when they change
  useEffect(() => {
    applyFilters();
  }, [transactions, filters]);

  const loadInitialData = async () => {
    try {
      setIsLoading(true);

      const [transactionsResult, velocityResult, performanceResult, alertsResult] = await Promise.all([
        productionApiClient.getMintTransactions(filters),
        productionApiClient.getVelocityMetrics(),
        productionApiClient.getPerformanceMetrics(),
        productionApiClient.getAlertSummary()
      ]);

      if (transactionsResult.success) {
        setTransactions(transactionsResult.data);
      }

      if (velocityResult.success) {
        const metricsMap = new Map();
        velocityResult.data.forEach(metric => {
          metricsMap.set(metric.collection_id, metric);
        });
        setVelocityMetrics(metricsMap);
      }

      if (performanceResult.success) {
        setPerformanceMetrics(performanceResult.data);
      }

      if (alertsResult.success) {
        setAlerts(alertsResult.data);
      }

      setLastUpdate(new Date());
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewMint = useCallback((mintData: RealTimeMintTransaction) => {
    setTransactions(prev => [mintData, ...prev].slice(0, 1000)); // Keep last 1000 transactions
    setLastUpdate(new Date());
  }, []);

  const handleVelocityUpdate = useCallback((velocityData: MintVelocityMetrics) => {
    setVelocityMetrics(prev => new Map(prev).set(velocityData.collection_id, velocityData));
  }, []);

  const handlePerformanceUpdate = useCallback((performanceData: SystemPerformanceMetrics) => {
    setPerformanceMetrics(performanceData);
  }, []);

  const handleNewAlert = useCallback((alertData: AlertSummary) => {
    setAlerts(prev => [alertData, ...prev.slice(0, 49)]); // Keep last 50 alerts
  }, []);

  const applyFilters = useCallback(() => {
    let filtered = [...transactions];

    if (filters.collection !== 'all') {
      filtered = filtered.filter(tx => tx.collection_id === filters.collection);
    }

    if (filters.phase !== 'all') {
      filtered = filtered.filter(tx => tx.phase_type === filters.phase);
    }

    if (filters.status !== 'all') {
      filtered = filtered.filter(tx => tx.status === filters.status);
    }

    const now = Date.now();
    switch (filters.timeRange) {
      case '1h':
        filtered = filtered.filter(tx => now - new Date(tx.created_at).getTime() < 3600000);
        break;
      case '6h':
        filtered = filtered.filter(tx => now - new Date(tx.created_at).getTime() < 21600000);
        break;
      case '24h':
        filtered = filtered.filter(tx => now - new Date(tx.created_at).getTime() < 86400000);
        break;
      case '7d':
        filtered = filtered.filter(tx => now - new Date(tx.created_at).getTime() < 604800000);
        break;
    }

    if (filters.minAmount > 0) {
      filtered = filtered.filter(tx => tx.price_paid_sol >= filters.minAmount);
    }
    if (filters.maxAmount > 0) {
      filtered = filtered.filter(tx => tx.price_paid_sol <= filters.maxAmount);
    }

    setFilteredTransactions(filtered);
  }, [transactions, filters]);

  const exportTransactions = async (format: 'csv' | 'json') => {
    try {
      setIsExporting(true);
      const data = await productionApiClient.exportTransactions(filters, format);
      
      const blob = new Blob([data], { 
        type: format === 'csv' ? 'text/csv' : 'application/json' 
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vntg-production-mints-${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      const success = await productionApiClient.acknowledgeAlert(alertId);
      if (success) {
        setAlerts(prev => prev.map(alert => 
          alert.id === alertId ? { ...alert, acknowledged: true } : alert
        ));
      }
    } catch (error) {
      console.error('Error acknowledging alert:', error);
    }
  };

  const formatWallet = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`;
  const formatSOL = (amount: number) => `${amount.toFixed(4)} SOL`;
  const formatUSD = (amount: number) => `$${amount.toFixed(2)}`;
  const formatTime = (timestamp: string) => new Date(timestamp).toLocaleString();

  // Calculate aggregate statistics
  const aggregateStats = {
    totalMints: filteredTransactions.reduce((sum, tx) => sum + tx.quantity, 0),
    totalRevenue: filteredTransactions.reduce((sum, tx) => sum + tx.price_paid_sol, 0),
    totalRevenueUSD: filteredTransactions.reduce((sum, tx) => sum + tx.price_paid_usd, 0),
    uniqueWallets: new Set(filteredTransactions.map(tx => tx.wallet_address)).size,
    averagePrice: filteredTransactions.length > 0 
      ? filteredTransactions.reduce((sum, tx) => sum + tx.price_paid_sol, 0) / filteredTransactions.length 
      : 0,
    confirmedTransactions: filteredTransactions.filter(tx => tx.status === 'confirmed').length,
    averageFee: filteredTransactions.length > 0
      ? filteredTransactions.reduce((sum, tx) => sum + tx.transaction_fee, 0) / filteredTransactions.length
      : 0
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-xl font-semibold text-white mb-2">Initializing Production Monitor</p>
          <p className="text-gray-400">Connecting to Solana network and loading transaction data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between">
            <div className="mb-4 lg:mb-0">
              <h1 className="text-2xl lg:text-3xl font-bold text-white mb-2">
                VNTG Production Monitor
              </h1>
              <p className="text-gray-400">
                Real-time blockchain monitoring for high-value NFT minting
              </p>
              <div className="flex items-center mt-2 space-x-4">
                <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm ${
                  isConnected ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'
                }`}>
                  <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`}></div>
                  <span>{isConnected ? 'LIVE' : 'DISCONNECTED'}</span>
                </div>
                <span className="text-sm text-gray-500">
                  Updated: {formatTime(lastUpdate.toISOString())}
                </span>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center space-x-3">
              <button
                onClick={() => exportTransactions('csv')}
                disabled={isExporting || filteredTransactions.length === 0}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
              >
                {isExporting ? 'Exporting...' : `Export CSV (${filteredTransactions.length})`}
              </button>
              <button
                onClick={() => exportTransactions('json')}
                disabled={isExporting || filteredTransactions.length === 0}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
              >
                Export JSON
              </button>
              <button
                onClick={loadInitialData}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Alert Summary */}
      {alerts.filter(alert => !alert.acknowledged).length > 0 && (
        <div className="mb-6">
          <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
            <h3 className="text-lg font-semibold text-red-300 mb-3">
              Active Alerts ({alerts.filter(alert => !alert.acknowledged).length})
            </h3>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {alerts.filter(alert => !alert.acknowledged).slice(0, 5).map(alert => (
                <div key={alert.id} className="flex items-center justify-between bg-red-900/30 rounded p-2">
                  <div className="flex-1">
                    <span className={`inline-block px-2 py-1 rounded text-xs font-medium mr-3 ${
                      alert.severity === 'CRITICAL' ? 'bg-red-600 text-white' :
                      alert.severity === 'HIGH' ? 'bg-orange-600 text-white' :
                      alert.severity === 'MEDIUM' ? 'bg-yellow-600 text-black' :
                      'bg-blue-600 text-white'
                    }`}>
                      {alert.severity}
                    </span>
                    <span className="text-red-200 text-sm">{alert.message}</span>
                  </div>
                  <button
                    onClick={() => acknowledgeAlert(alert.id)}
                    className="ml-3 px-3 py-1 bg-red-700 hover:bg-red-600 text-red-100 rounded text-sm transition-colors"
                  >
                    Acknowledge
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Performance Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-2">Total Mints</h3>
          <p className="text-2xl font-bold text-white">{aggregateStats.totalMints.toLocaleString()}</p>
          <p className="text-sm text-gray-500">{aggregateStats.confirmedTransactions} confirmed</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-2">Revenue</h3>
          <p className="text-xl font-bold text-green-400">{formatSOL(aggregateStats.totalRevenue)}</p>
          <p className="text-sm text-gray-500">{formatUSD(aggregateStats.totalRevenueUSD)}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-2">Unique Wallets</h3>
          <p className="text-2xl font-bold text-blue-400">{aggregateStats.uniqueWallets}</p>
          <p className="text-sm text-gray-500">Active minters</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-2">Avg Price</h3>
          <p className="text-xl font-bold text-purple-400">{formatSOL(aggregateStats.averagePrice)}</p>
          <p className="text-sm text-gray-500">Per mint</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium mb-2">RPC Health</h3>
          <p className="text-xl font-bold text-yellow-400">{performanceMetrics.rpc_response_times.average_ms.toFixed(0)}ms</p>
          <p className="text-sm text-gray-500">Avg response</p>
        </div>
      </div>

      {/* Collection Velocity Metrics */}
      {velocityMetrics.size > 0 && (
        <div className="mb-6">
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-lg font-bold text-white mb-4">Collection Velocity Metrics</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4">
              {COLLECTIONS.map(collection => {
                const metrics = velocityMetrics.get(collection.id);
                return (
                  <div key={collection.id} className="bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-white">{collection.name}</h4>
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: collection.color }}
                      ></div>
                    </div>
                    {metrics ? (
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-400">Per Hour:</span>
                          <span className="text-white font-medium">{metrics.mints_per_hour}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Per Minute:</span>
                          <span className="text-green-400 font-medium">{metrics.mints_per_minute}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Revenue/min:</span>
                          <span className="text-yellow-400 font-mono">{formatSOL(metrics.revenue_per_minute)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Unique wallets:</span>
                          <span className="text-blue-400">{metrics.unique_wallets_last_hour}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm">No recent activity</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="mb-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-bold text-white mb-4">Transaction Filters</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Collection</label>
              <select
                value={filters.collection}
                onChange={(e) => setFilters(prev => ({ ...prev, collection: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">All Collections</option>
                {COLLECTIONS.map(collection => (
                  <option key={collection.id} value={collection.id}>{collection.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Time Range</label>
              <select
                value={filters.timeRange}
                onChange={(e) => setFilters(prev => ({ ...prev, timeRange: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
              >
                <option value="1h">Last Hour</option>
                <option value="6h">Last 6 Hours</option>
                <option value="24h">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="all">All Time</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Phase</label>
              <select
                value={filters.phase}
                onChange={(e) => setFilters(prev => ({ ...prev, phase: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">All Phases</option>
                <option value="GTD">GTD</option>
                <option value="FCFS">FCFS</option>
                <option value="PUBLIC">Public</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Status</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">All Status</option>
                <option value="confirmed">Confirmed</option>
                <option value="finalized">Finalized</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Min Amount</label>
              <input
                type="number"
                step="0.1"
                value={filters.minAmount}
                onChange={(e) => setFilters(prev => ({ ...prev, minAmount: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                placeholder="0.0 SOL"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Max Amount</label>
              <input
                type="number"
                step="0.1"
                value={filters.maxAmount}
                onChange={(e) => setFilters(prev => ({ ...prev, maxAmount: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:ring-2 focus:ring-purple-500"
                placeholder="No limit"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Showing {filteredTransactions.length.toLocaleString()} of {transactions.length.toLocaleString()} transactions
            </p>
            <button
              onClick={() => setFilters({
                collection: 'all',
                timeRange: '1h',
                status: 'all',
                minAmount: 0,
                maxAmount: 0,
                phase: 'all'
              })}
              className="px-3 py-1 bg-gray-600 hover:bg-gray-500 text-white rounded text-sm transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Transaction Table */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">
          Live Transaction Stream
        </h3>
        
        {filteredTransactions.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 text-lg mb-4">No transactions match current filters</p>
            <button
              onClick={() => setFilters({
                collection: 'all',
                timeRange: 'all',
                status: 'all',
                minAmount: 0,
                maxAmount: 0,
                phase: 'all'
              })}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              View All Transactions
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="pb-3 text-gray-400 font-medium">Signature</th>
                  <th className="pb-3 text-gray-400 font-medium">Wallet</th>
                  <th className="pb-3 text-gray-400 font-medium">Collection</th>
                  <th className="pb-3 text-gray-400 font-medium">Phase</th>
                  <th className="pb-3 text-gray-400 font-medium">Amount</th>
                  <th className="pb-3 text-gray-400 font-medium">Status</th>
                  <th className="pb-3 text-gray-400 font-medium">Fee</th>
                  <th className="pb-3 text-gray-400 font-medium">Time</th>
                  <th className="pb-3 text-gray-400 font-medium">Explorer</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.slice(0, 100).map((tx) => {
                  const collection = COLLECTIONS.find(c => c.id === tx.collection_id);
                  return (
                    <tr key={tx.id} className="border-b border-gray-700 hover:bg-gray-750 transition-colors">
                      <td className="py-3">
                        <div className="font-mono text-blue-400 text-xs">
                          {tx.signature.slice(0, 8)}...{tx.signature.slice(-8)}
                        </div>
                        {tx.mint_number && (
                          <div className="text-xs text-gray-500">#{tx.mint_number}</div>
                        )}
                      </td>
                      <td className="py-3">
                        <span className="font-mono text-gray-300 text-xs">
                          {formatWallet(tx.wallet_address)}
                        </span>
                      </td>
                      <td className="py-3">
                        <span 
                          className="px-2 py-1 rounded text-xs font-medium text-white"
                          style={{ backgroundColor: collection?.color || '#6B7280' }}
                        >
                          {collection?.name || tx.collection_id.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          tx.phase_type === 'GTD' ? 'bg-yellow-600 text-white' :
                          tx.phase_type === 'FCFS' ? 'bg-blue-600 text-white' :
                          'bg-green-600 text-white'
                        }`}>
                          {tx.phase_type}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="font-mono text-white">
                          {formatSOL(tx.price_paid_sol)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatUSD(tx.price_paid_usd)}
                        </div>
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          tx.status === 'confirmed' ? 'bg-green-600 text-white' :
                          'bg-blue-600 text-white'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="font-mono text-gray-300 text-xs">
                          {formatSOL(tx.transaction_fee)}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="text-gray-300 text-xs">
                          {formatTime(tx.created_at)}
                        </span>
                      </td>
                      <td className="py-3">
                        <a
                          href={`https://explorer.solana.com/tx/${tx.signature}${tx.network === 'devnet' ? '?cluster=devnet' : ''}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300 text-xs underline"
                        >
                          View
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredTransactions.length > 100 && (
          <div className="mt-4 text-center">
            <p className="text-gray-400 text-sm">
              Showing first 100 transactions. Use export for complete data.
            </p>
          </div>
        )}
      </div>

      {/* System Performance Footer */}
      <div className="mt-6">
        <div className="bg-gray-800 rounded-lg p-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div className="text-center">
              <p className="text-gray-400">WebSocket Health</p>
              <p className={`font-medium ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </p>
            </div>
            <div className="text-center">
              <p className="text-gray-400">RPC Avg Response</p>
              <p className="text-white font-medium">
                {performanceMetrics.rpc_response_times.average_ms.toFixed(0)}ms
              </p>
            </div>
            <div className="text-center">
              <p className="text-gray-400">Error Rate</p>
              <p className="text-white font-medium">
                {(performanceMetrics.error_rates.parse_errors_per_minute + 
                  performanceMetrics.error_rates.rpc_failures_per_minute).toFixed(0)}/min
              </p>
            </div>
            <div className="text-center">
              <p className="text-gray-400">Memory Usage</p>
              <p className="text-white font-medium">
                {performanceMetrics.memory_usage.heap_used_mb.toFixed(0)}MB
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}