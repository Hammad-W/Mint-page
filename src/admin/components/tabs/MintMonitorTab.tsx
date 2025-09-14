// Mint Monitor Tab - Live minting activity and TX hash export
import React, { useState, useEffect } from 'react';
import { COLLECTIONS } from '../../../data/collections';
import TierManager, { CollectionTierConfig } from '../../../config/tierConfig';

interface MintTransaction {
  id: string;
  txHash: string;
  walletAddress: string;
  collectionId: string;
  tier: string;
  price: number;
  amount: number;
  timestamp: number;
  status: 'pending' | 'confirmed' | 'failed';
  blockHeight?: number;
}

export const MintMonitorTab: React.FC = () => {
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [mintTransactions, setMintTransactions] = useState<MintTransaction[]>([]);
  const [isLiveMode, setIsLiveMode] = useState(true);
  const [filters, setFilters] = useState({
    tier: 'all',
    status: 'all',
    timeRange: '1h'
  });

  // Load existing mint records from localStorage
  useEffect(() => {
    const savedTransactions = localStorage.getItem('vntg-mint-transactions');
    if (savedTransactions) {
      try {
        const transactions = JSON.parse(savedTransactions);
        setMintTransactions(transactions);
      } catch (error) {
        console.error('Failed to parse mint transactions:', error);
      }
    }
  }, []);

  // Real-time updates when in live mode
  useEffect(() => {
    if (!isLiveMode) return;

    const interval = setInterval(() => {
      // In a real implementation, this would fetch from blockchain/API
      // For now, we'll simulate with stored data
      refreshMintData();
    }, 5000);

    return () => clearInterval(interval);
  }, [isLiveMode]);

  const refreshMintData = () => {
    // This would normally fetch from blockchain or backend API
    // For now, we'll use the data we have and potentially add mock transactions
    const savedTransactions = localStorage.getItem('vntg-mint-transactions');
    if (savedTransactions) {
      try {
        const transactions = JSON.parse(savedTransactions);
        setMintTransactions(transactions);
      } catch (error) {
        console.error('Failed to refresh mint data:', error);
      }
    }
  };

  const addMockTransaction = () => {
    const mockWallets = [
      '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
      '8rKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsV',
      '9sLXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsW'
    ];

    const mockTx: MintTransaction = {
      id: `mock-${Date.now()}`,
      txHash: `${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`,
      walletAddress: mockWallets[Math.floor(Math.random() * mockWallets.length)] || mockWallets[0] || 'unknown',
      collectionId: COLLECTIONS[Math.floor(Math.random() * COLLECTIONS.length)]?.id || 'common',
      tier: (['gtd', 'fcfs', 'public'] as const)[Math.floor(Math.random() * 3)] || 'public',
      price: Math.random() * 2 + 0.5,
      amount: Math.floor(Math.random() * 3) + 1,
      timestamp: Date.now(),
      status: Math.random() > 0.1 ? 'confirmed' : 'pending',
      blockHeight: Math.floor(Math.random() * 1000000) + 180000000
    };

    const updatedTransactions = [mockTx, ...mintTransactions].slice(0, 100);
    setMintTransactions(updatedTransactions);
    localStorage.setItem('vntg-mint-transactions', JSON.stringify(updatedTransactions));

    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: `🎯 New mint: ${mockTx.amount}x ${mockTx.collectionId.toUpperCase()} (${mockTx.price.toFixed(3)} SOL)` }
    }));
  };

  const exportTransactions = (format: 'csv' | 'json') => {
    const filteredTxs = getFilteredTransactions();
    
    if (format === 'csv') {
      const csvContent = [
        ['TX Hash', 'Wallet', 'Collection', 'Tier', 'Amount', 'Price (SOL)', 'Status', 'Timestamp'].join(','),
        ...filteredTxs.map(tx => [
          tx.txHash,
          tx.walletAddress,
          tx.collectionId,
          tx.tier,
          tx.amount,
          tx.price.toFixed(3),
          tx.status,
          new Date(tx.timestamp).toISOString()
        ].join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vntg-mint-transactions-${Date.now()}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } else {
      const jsonContent = JSON.stringify(filteredTxs, null, 2);
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vntg-mint-transactions-${Date.now()}.json`;
      a.click();
      window.URL.revokeObjectURL(url);
    }

    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: `📁 Exported ${filteredTxs.length} transactions as ${format.toUpperCase()}` }
    }));
  };

  const getFilteredTransactions = () => {
    return mintTransactions.filter(tx => {
      if (selectedCollection !== 'all' && tx.collectionId !== selectedCollection) return false;
      if (filters.tier !== 'all' && tx.tier !== filters.tier) return false;
      if (filters.status !== 'all' && tx.status !== filters.status) return false;
      
      // Time range filter
      const now = Date.now();
      const timeRanges = {
        '1h': 60 * 60 * 1000,
        '6h': 6 * 60 * 60 * 1000,
        '24h': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        'all': Infinity
      };
      
      const timeRange = timeRanges[filters.timeRange as keyof typeof timeRanges];
      if (now - tx.timestamp > timeRange) return false;
      
      return true;
    });
  };

  const clearTransactionHistory = () => {
    if (window.confirm('Are you sure you want to clear all transaction history? This cannot be undone.')) {
      setMintTransactions([]);
      localStorage.removeItem('vntg-mint-transactions');
      
      window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
        detail: { message: '🗑️ Transaction history cleared' }
      }));
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'confirmed': return '✅';
      case 'pending': return '⏳';
      case 'failed': return '❌';
      default: return '❓';
    }
  };

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case 'gtd': return '🏆';
      case 'fcfs': return '⚡';
      case 'public': return '🌍';
      default: return '❓';
    }
  };

  const filteredTransactions = getFilteredTransactions();
  const stats = {
    total: filteredTransactions.length,
    confirmed: filteredTransactions.filter(tx => tx.status === 'confirmed').length,
    pending: filteredTransactions.filter(tx => tx.status === 'pending').length,
    failed: filteredTransactions.filter(tx => tx.status === 'failed').length,
    totalVolume: filteredTransactions.filter(tx => tx.status === 'confirmed').reduce((sum, tx) => sum + (tx.price * tx.amount), 0)
  };

  return (
    <div className="space-y-6">
      {/* Live Monitor Header */}
      <div className="bg-gray-700 rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-3">
            <div className="text-2xl">📊</div>
            <div>
              <h3 className="text-lg font-semibold text-white">Live Mint Monitor</h3>
              <p className="text-gray-400 text-sm">Real-time minting activity and transaction tracking</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className={`flex items-center space-x-2 px-3 py-2 rounded-lg ${
              isLiveMode ? 'bg-green-900/30 border border-green-700' : 'bg-gray-600'
            }`}>
              <div className={`w-2 h-2 rounded-full ${isLiveMode ? 'bg-green-400' : 'bg-gray-400'}`}></div>
              <span className={`text-sm ${isLiveMode ? 'text-green-300' : 'text-gray-300'}`}>
                {isLiveMode ? 'LIVE' : 'PAUSED'}
              </span>
            </div>
            <button
              onClick={() => setIsLiveMode(!isLiveMode)}
              className={`px-4 py-2 rounded-lg transition-colors ${
                isLiveMode 
                  ? 'bg-red-600 hover:bg-red-700 text-white' 
                  : 'bg-green-600 hover:bg-green-700 text-white'
              }`}
            >
              {isLiveMode ? '⏸️ Pause' : '▶️ Resume'}
            </button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">{stats.total}</div>
            <div className="text-gray-400 text-sm">Total TXs</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-400">{stats.confirmed}</div>
            <div className="text-gray-400 text-sm">Confirmed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-yellow-400">{stats.pending}</div>
            <div className="text-gray-400 text-sm">Pending</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-400">{stats.failed}</div>
            <div className="text-gray-400 text-sm">Failed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-400">{stats.totalVolume.toFixed(2)}</div>
            <div className="text-gray-400 text-sm">Volume (SOL)</div>
          </div>
        </div>
      </div>

      {/* Filters and Controls */}
      <div className="bg-gray-700 rounded-lg p-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-gray-300 text-sm font-medium mb-2">Collection</label>
            <select
              value={selectedCollection}
              onChange={(e) => setSelectedCollection(e.target.value)}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
            >
              <option value="all">All Collections</option>
              {COLLECTIONS.map(collection => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-gray-300 text-sm font-medium mb-2">Tier</label>
            <select
              value={filters.tier}
              onChange={(e) => setFilters({ ...filters, tier: e.target.value })}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
            >
              <option value="all">All Tiers</option>
              <option value="gtd">GTD</option>
              <option value="fcfs">FCFS</option>
              <option value="public">Public</option>
            </select>
          </div>
          <div>
            <label className="block text-gray-300 text-sm font-medium mb-2">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div>
            <label className="block text-gray-300 text-sm font-medium mb-2">Time Range</label>
            <select
              value={filters.timeRange}
              onChange={(e) => setFilters({ ...filters, timeRange: e.target.value })}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
            >
              <option value="1h">Last Hour</option>
              <option value="6h">Last 6 Hours</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="all">All Time</option>
            </select>
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            onClick={refreshMintData}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            🔄 Refresh
          </button>
          <button
            onClick={() => exportTransactions('csv')}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            📊 Export CSV
          </button>
          <button
            onClick={() => exportTransactions('json')}
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            📄 Export JSON
          </button>
          <button
            onClick={addMockTransaction}
            className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            🎯 Add Test TX
          </button>
          <button
            onClick={clearTransactionHistory}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors ml-auto"
          >
            🗑️ Clear History
          </button>
        </div>
      </div>

      {/* Transaction List */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h4 className="text-lg font-semibold text-white mb-4">
          📋 Recent Transactions ({filteredTransactions.length})
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-600">
                <th className="text-left text-gray-400 font-medium py-3">Status</th>
                <th className="text-left text-gray-400 font-medium py-3">TX Hash</th>
                <th className="text-left text-gray-400 font-medium py-3">Wallet</th>
                <th className="text-left text-gray-400 font-medium py-3">Collection</th>
                <th className="text-left text-gray-400 font-medium py-3">Tier</th>
                <th className="text-left text-gray-400 font-medium py-3">Amount</th>
                <th className="text-left text-gray-400 font-medium py-3">Price</th>
                <th className="text-left text-gray-400 font-medium py-3">Time</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.slice(0, 50).map((tx) => (
                <tr key={tx.id} className="border-b border-gray-600 hover:bg-gray-600/50">
                  <td className="py-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">{getStatusIcon(tx.status)}</span>
                      <span className={`text-xs font-medium px-2 py-1 rounded ${
                        tx.status === 'confirmed' ? 'bg-green-900 text-green-300' :
                        tx.status === 'pending' ? 'bg-yellow-900 text-yellow-300' :
                        'bg-red-900 text-red-300'
                      }`}>
                        {tx.status.toUpperCase()}
                      </span>
                    </div>
                  </td>
                  <td className="py-3">
                    <div className="font-mono text-sm text-blue-400 cursor-pointer hover:text-blue-300"
                         onClick={() => window.open(`https://explorer.solana.com/tx/${tx.txHash}?cluster=devnet`, '_blank')}>
                      {tx.txHash.slice(0, 8)}...{tx.txHash.slice(-8)}
                    </div>
                  </td>
                  <td className="py-3">
                    <div className="font-mono text-sm text-gray-300">
                      {tx.walletAddress.slice(0, 6)}...{tx.walletAddress.slice(-6)}
                    </div>
                  </td>
                  <td className="py-3">
                    <span className="text-white font-medium capitalize">{tx.collectionId}</span>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">{getTierIcon(tx.tier)}</span>
                      <span className={`text-xs font-medium px-2 py-1 rounded ${
                        tx.tier === 'gtd' ? 'bg-green-900 text-green-300' :
                        tx.tier === 'fcfs' ? 'bg-blue-900 text-blue-300' :
                        'bg-purple-900 text-purple-300'
                      }`}>
                        {tx.tier.toUpperCase()}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-white font-medium">{tx.amount}</td>
                  <td className="py-3 text-yellow-400 font-mono">{tx.price.toFixed(3)} SOL</td>
                  <td className="py-3 text-gray-400 text-sm">
                    {new Date(tx.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredTransactions.length === 0 && (
            <div className="text-center text-gray-400 py-8">
              No transactions found matching the current filters.
            </div>
          )}

          {filteredTransactions.length > 50 && (
            <div className="mt-4 text-center text-gray-400 text-sm">
              Showing 50 of {filteredTransactions.length} transactions. Export to see all.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};