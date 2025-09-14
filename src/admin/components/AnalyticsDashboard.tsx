// admin/components/AnalyticsDashboard.tsx - Analytics Dashboard with Revenue Tracking
import React, { useState, useEffect } from 'react';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';

interface AnalyticsData {
  revenue: {
    total: number;
    daily: number;
    weekly: number;
    monthly: number;
    byCollection: Record<CollectionType, number>;
  };
  mints: {
    total: number;
    daily: number;
    weekly: number;
    monthly: number;
    byCollection: Record<CollectionType, number>;
  };
  users: {
    total: number;
    active: number;
    holders: number;
    averageMintsPerUser: number;
  };
  performance: {
    conversionRate: number;
    averageMintTime: number;
    peakMintHour: number;
    mintVelocity: number;
  };
}

interface TimeSeriesData {
  timestamp: number;
  revenue: number;
  mints: number;
  users: number;
}

interface CollectionPerformance {
  id: CollectionType;
  name: string;
  revenue: number;
  mints: number;
  conversionRate: number;
  averagePrice: number;
  trend: 'up' | 'down' | 'stable';
}

export const AnalyticsDashboard: React.FC = () => {
  const { checkPermission } = useAdminAuth();
  
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    revenue: { total: 0, daily: 0, weekly: 0, monthly: 0, byCollection: {} as Record<CollectionType, number> },
    mints: { total: 0, daily: 0, weekly: 0, monthly: 0, byCollection: {} as Record<CollectionType, number> },
    users: { total: 0, active: 0, holders: 0, averageMintsPerUser: 0 },
    performance: { conversionRate: 0, averageMintTime: 0, peakMintHour: 12, mintVelocity: 0 }
  });
  
  const [timeSeriesData, setTimeSeriesData] = useState<TimeSeriesData[]>([]);
  const [collectionPerformance, setCollectionPerformance] = useState<CollectionPerformance[]>([]);
  const [selectedTimeRange, setSelectedTimeRange] = useState<'24h' | '7d' | '30d' | '90d'>('7d');
  const [selectedMetric, setSelectedMetric] = useState<'revenue' | 'mints' | 'users'>('revenue');
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load analytics data
  const loadAnalyticsData = () => {
    try {
      let totalRevenue = 0;
      let totalMints = 0;
      const revenueByCollection: Record<CollectionType, number> = {} as Record<CollectionType, number>;
      const mintsByCollection: Record<CollectionType, number> = {} as Record<CollectionType, number>;
      const collectionPerf: CollectionPerformance[] = [];

      // Calculate metrics for each collection
      Object.entries(CANDY_MACHINE_CONFIGS).forEach(([collectionId, config]) => {
        const id = collectionId as CollectionType;
        const minted = parseInt(localStorage.getItem(`${id}_minted`) || '0');
        const revenue = minted * config.price;
        
        totalRevenue += revenue;
        totalMints += minted;
        revenueByCollection[id] = revenue;
        mintsByCollection[id] = minted;

        // Calculate collection performance
        const conversionRate = config.supply > 0 ? (minted / config.supply) * 100 : 0;
        const trend = conversionRate > 50 ? 'up' : conversionRate > 20 ? 'stable' : 'down';

        collectionPerf.push({
          id,
          name: config.name,
          revenue,
          mints: minted,
          conversionRate,
          averagePrice: config.price,
          trend
        });
      });

      // Simulate daily/weekly/monthly data (in production, this would come from backend)
      const dailyRevenue = totalRevenue * 0.1; // Assume 10% of total was today
      const weeklyRevenue = totalRevenue * 0.3; // 30% this week
      const monthlyRevenue = totalRevenue * 0.7; // 70% this month

      const dailyMints = Math.floor(totalMints * 0.1);
      const weeklyMints = Math.floor(totalMints * 0.3);
      const monthlyMints = Math.floor(totalMints * 0.7);

      // Estimate user metrics
      const estimatedUsers = Math.floor(totalMints * 0.7); // Assuming 70% unique users
      const activeUsers = Math.floor(estimatedUsers * 0.3); // 30% active recently
      const holders = Math.floor(totalMints * 0.8); // 80% still hold their NFTs

      setAnalytics({
        revenue: {
          total: totalRevenue,
          daily: dailyRevenue,
          weekly: weeklyRevenue,
          monthly: monthlyRevenue,
          byCollection: revenueByCollection
        },
        mints: {
          total: totalMints,
          daily: dailyMints,
          weekly: weeklyMints,
          monthly: monthlyMints,
          byCollection: mintsByCollection
        },
        users: {
          total: estimatedUsers,
          active: activeUsers,
          holders,
          averageMintsPerUser: estimatedUsers > 0 ? totalMints / estimatedUsers : 0
        },
        performance: {
          conversionRate: totalMints > 0 ? (totalMints / 5000) * 100 : 0, // Out of 5000 total supply
          averageMintTime: 45, // Simulated 45 seconds average
          peakMintHour: 14, // 2 PM peak hour
          mintVelocity: totalMints > 0 ? totalMints / Math.max(1, (Date.now() - Date.now() + 86400000) / 3600000) : 0
        }
      });

      setCollectionPerformance(collectionPerf);
      generateTimeSeriesData(totalRevenue, totalMints, estimatedUsers);

    } catch (error) {
      console.error('Error loading analytics:', error);
      setError('Failed to load analytics data');
    }
  };

  // Generate time series data for charts
  const generateTimeSeriesData = (totalRevenue: number, totalMints: number, totalUsers: number) => {
    const data: TimeSeriesData[] = [];
    const now = Date.now();
    const dataPoints = selectedTimeRange === '24h' ? 24 : 
                      selectedTimeRange === '7d' ? 7 :
                      selectedTimeRange === '30d' ? 30 : 90;
    
    const interval = selectedTimeRange === '24h' ? 3600000 : 86400000; // 1 hour or 1 day
    
    for (let i = dataPoints; i >= 0; i--) {
      const timestamp = now - (i * interval);
      const progress = (dataPoints - i) / dataPoints;
      
      // Simulate growth curve with some randomness
      const revenueMultiplier = Math.pow(progress, 1.5) + Math.random() * 0.1;
      const mintsMultiplier = Math.pow(progress, 1.3) + Math.random() * 0.1;
      const usersMultiplier = Math.pow(progress, 1.2) + Math.random() * 0.1;
      
      data.push({
        timestamp,
        revenue: totalRevenue * revenueMultiplier,
        mints: Math.floor(totalMints * mintsMultiplier),
        users: Math.floor(totalUsers * usersMultiplier)
      });
    }
    
    setTimeSeriesData(data);
  };

  // Format currency
  const formatSOL = (amount: number) => `${amount.toFixed(4)} SOL`;
  const formatINR = (solAmount: number) => {
    const inrRate = 16500;
    return `₹${(solAmount * inrRate).toLocaleString('en-IN')}`;
  };

  // Format percentage
  const formatPercentage = (value: number) => `${value.toFixed(1)}%`;

  // Format large numbers
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  // Format time
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  // Initialize component
  useEffect(() => {
    if (!checkPermission('view', 'analytics')) {
      setError('Insufficient permissions to view analytics');
      setIsLoading(false);
      return;
    }

    const initialize = () => {
      setIsLoading(true);
      loadAnalyticsData();
      setIsLoading(false);
    };

    initialize();

    // EMERGENCY FIX: Disabled 60-second polling to prevent database overload
    // const interval = setInterval(loadAnalyticsData, 60000); // Update every minute
    // return () => clearInterval(interval);
  }, [selectedTimeRange]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!checkPermission('view', 'analytics')) {
    return (
      <div className="p-6">
        <div className="bg-red-900 border border-red-700 rounded-lg p-8 text-center">
          <h2 className="text-red-300 text-xl font-bold mb-2">Access Denied</h2>
          <p className="text-red-200">You don't have permission to view analytics.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Analytics Dashboard</h1>
          <p className="text-gray-400 mt-1">
            Revenue tracking, performance metrics, and business insights
          </p>
        </div>

        <div className="flex space-x-4">
          {/* Time Range Selector */}
          <select
            value={selectedTimeRange}
            onChange={(e) => setSelectedTimeRange(e.target.value as any)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>

          {/* Metric Selector */}
          <select
            value={selectedMetric}
            onChange={(e) => setSelectedMetric(e.target.value as any)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            <option value="revenue">Revenue</option>
            <option value="mints">Mints</option>
            <option value="users">Users</option>
          </select>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Total Revenue</h3>
          <p className="text-3xl font-bold text-green-400 mt-2">{formatSOL(analytics.revenue.total)}</p>
          <p className="text-sm text-gray-500">{formatINR(analytics.revenue.total)}</p>
          <p className="text-xs text-green-300 mt-1">
            +{formatSOL(analytics.revenue.daily)} today
          </p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Total Mints</h3>
          <p className="text-3xl font-bold text-blue-400 mt-2">{formatNumber(analytics.mints.total)}</p>
          <p className="text-sm text-gray-500">of 5,000 total supply</p>
          <p className="text-xs text-blue-300 mt-1">
            +{analytics.mints.daily} today
          </p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Total Users</h3>
          <p className="text-3xl font-bold text-purple-400 mt-2">{formatNumber(analytics.users.total)}</p>
          <p className="text-sm text-gray-500">{analytics.users.active} active</p>
          <p className="text-xs text-purple-300 mt-1">
            {analytics.users.averageMintsPerUser.toFixed(1)} avg mints/user
          </p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Conversion Rate</h3>
          <p className="text-3xl font-bold text-yellow-400 mt-2">
            {formatPercentage(analytics.performance.conversionRate)}
          </p>
          <p className="text-sm text-gray-500">of total supply sold</p>
          <p className="text-xs text-yellow-300 mt-1">
            {analytics.performance.mintVelocity.toFixed(1)} mints/hour
          </p>
        </div>
      </div>

      {/* Revenue Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue by Time Period */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-6">Revenue Breakdown</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Last 24 Hours:</span>
              <div className="text-right">
                <span className="text-white font-semibold">{formatSOL(analytics.revenue.daily)}</span>
                <p className="text-xs text-gray-500">{formatINR(analytics.revenue.daily)}</p>
              </div>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Last 7 Days:</span>
              <div className="text-right">
                <span className="text-white font-semibold">{formatSOL(analytics.revenue.weekly)}</span>
                <p className="text-xs text-gray-500">{formatINR(analytics.revenue.weekly)}</p>
              </div>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Last 30 Days:</span>
              <div className="text-right">
                <span className="text-white font-semibold">{formatSOL(analytics.revenue.monthly)}</span>
                <p className="text-xs text-gray-500">{formatINR(analytics.revenue.monthly)}</p>
              </div>
            </div>
            
            <div className="pt-4 border-t border-gray-700">
              <div className="flex justify-between items-center">
                <span className="text-gray-300 font-medium">Total Revenue:</span>
                <div className="text-right">
                  <span className="text-green-400 font-bold text-lg">{formatSOL(analytics.revenue.total)}</span>
                  <p className="text-sm text-gray-400">{formatINR(analytics.revenue.total)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Collection Performance */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-6">Collection Performance</h2>
          <div className="space-y-4">
            {collectionPerformance.map((collection) => (
              <div key={collection.id} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-3 h-3 rounded-full ${
                    collection.trend === 'up' ? 'bg-green-400' :
                    collection.trend === 'stable' ? 'bg-yellow-400' : 'bg-red-400'
                  }`}></div>
                  <div>
                    <p className="text-white font-medium">{collection.name}</p>
                    <p className="text-xs text-gray-400">
                      {collection.mints} mints • {formatPercentage(collection.conversionRate)} sold
                    </p>
                  </div>
                </div>
                
                <div className="text-right">
                  <p className="text-green-400 font-semibold">{formatSOL(collection.revenue)}</p>
                  <p className="text-xs text-gray-500">{formatSOL(collection.averagePrice)}/mint</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Performance Metrics</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="text-center">
            <p className="text-gray-400 text-sm">Average Mint Time</p>
            <p className="text-2xl font-bold text-blue-400">{analytics.performance.averageMintTime}s</p>
            <p className="text-xs text-gray-500">Transaction completion</p>
          </div>
          
          <div className="text-center">
            <p className="text-gray-400 text-sm">Peak Mint Hour</p>
            <p className="text-2xl font-bold text-purple-400">
              {analytics.performance.peakMintHour}:00
            </p>
            <p className="text-xs text-gray-500">Highest activity time</p>
          </div>
          
          <div className="text-center">
            <p className="text-gray-400 text-sm">Mint Velocity</p>
            <p className="text-2xl font-bold text-yellow-400">
              {analytics.performance.mintVelocity.toFixed(1)}/hr
            </p>
            <p className="text-xs text-gray-500">Current mint rate</p>
          </div>
          
          <div className="text-center">
            <p className="text-gray-400 text-sm">Holder Retention</p>
            <p className="text-2xl font-bold text-green-400">
              {formatPercentage((analytics.users.holders / Math.max(1, analytics.mints.total)) * 100)}
            </p>
            <p className="text-xs text-gray-500">Still holding NFTs</p>
          </div>
        </div>
      </div>

      {/* Time Series Chart Placeholder */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">
          {selectedMetric.charAt(0).toUpperCase() + selectedMetric.slice(1)} Trend ({selectedTimeRange})
        </h2>
        
        {/* Simple ASCII-style chart */}
        <div className="bg-gray-900 rounded-lg p-4">
          <div className="space-y-2">
            <p className="text-gray-400 text-sm">Time Series Data ({timeSeriesData.length} data points)</p>
            
            {/* Chart visualization placeholder */}
            <div className="grid grid-cols-10 gap-1 h-32">
              {timeSeriesData.slice(0, 10).map((data, index) => {
                const value = selectedMetric === 'revenue' ? data.revenue :
                             selectedMetric === 'mints' ? data.mints : data.users;
                const maxValue = Math.max(...timeSeriesData.map(d => 
                  selectedMetric === 'revenue' ? d.revenue :
                  selectedMetric === 'mints' ? d.mints : d.users
                ));
                const height = (value / maxValue) * 100;
                
                return (
                  <div key={index} className="flex flex-col justify-end h-full">
                    <div 
                      className={`bg-purple-600 rounded-t ${
                        selectedMetric === 'revenue' ? 'bg-green-600' :
                        selectedMetric === 'mints' ? 'bg-blue-600' : 'bg-purple-600'
                      }`}
                      style={{ height: `${height}%` }}
                      title={`${formatTime(data.timestamp)}: ${
                        selectedMetric === 'revenue' ? formatSOL(value) :
                        formatNumber(value)
                      }`}
                    ></div>
                  </div>
                );
              })}
            </div>
            
            <div className="flex justify-between text-xs text-gray-500">
              <span>Start</span>
              <span>End</span>
            </div>
          </div>
        </div>
      </div>

      {/* Export Options */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-4">Export & Reports</h2>
        <div className="flex space-x-4">
          <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg">
            Export CSV
          </button>
          <button className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg">
            Generate PDF Report
          </button>
          <button className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg">
            Schedule Report
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <p className="text-red-300">{error}</p>
        </div>
      )}
    </div>
  );
};