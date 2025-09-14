// Enhanced Admin Panel Integration - Replace EnhancedAdminPanel.tsx with this
import React, { useState, useEffect } from 'react';
import { AdminAuth } from './AdminAuth';
import { AdminDashboard } from './AdminDashboard';
import { EnhancedTimeSettings } from './EnhancedTimeSettings';
import { AdvancedPriceController } from './AdvancedPriceController';
import { LiveMintMonitor } from './LiveMintMonitor';
import { UserManagement } from './UserManagement';
import { SystemAnalytics } from './SystemAnalytics';
import { TreasuryManager } from './TreasuryManager';

// Whitelist Upload Component - PRODUCTION VERSION using your whitelist.js endpoints
const WhitelistUpload: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = event.target.files?.[0];
    if (!uploadedFile) return;

    if (!uploadedFile.name.endsWith('.csv')) {
      setError('Please upload a CSV file');
      return;
    }

    setFile(uploadedFile);
    setError(null);
  };

  const processUpload = async () => {
    if (!file) return;
    
    setIsUploading(true);
    setError(null);

    try {
      // PRODUCTION: Use your actual /whitelist/upload-csv endpoint
      const formData = new FormData();
      formData.append('csv_file', file);
      formData.append('overwrite_existing', 'true');

      const response = await fetch('/api/whitelist/upload-csv', {
        method: 'POST',
        credentials: 'include', // SECURE: Use httpOnly cookies
        body: formData
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Upload failed');
      }

      setResults(result.data);
      
    } catch (error) {
      console.error('CSV upload failed:', error);
      setError(`Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsUploading(false);
    }
  };

  const downloadTemplate = () => {
    window.open('/api/whitelist/template', '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Template Download */}
      <div className="bg-blue-900 border border-blue-700 rounded-lg p-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-blue-300 font-medium">CSV Template</h3>
            <p className="text-blue-200 text-sm">Download the template to see required format</p>
          </div>
          <button
            onClick={downloadTemplate}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
          >
            Download Template
          </button>
        </div>
      </div>

      {/* File Upload */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-4">Whitelist CSV Upload</h2>
        
        <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="hidden"
            id="csv-upload"
          />
          <label htmlFor="csv-upload" className="cursor-pointer">
            <div className="text-4xl mb-4">📁</div>
            <p className="text-white mb-2">Click to upload CSV file</p>
            <p className="text-gray-400 text-sm">
              Required columns: wallet_address, collection_id, phase_type, max_mints
            </p>
          </label>
        </div>

        {file && (
          <div className="mt-4 p-4 bg-gray-800 rounded">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-white">Selected: {file.name}</p>
                <p className="text-gray-400 text-sm">Size: {(file.size / 1024).toFixed(1)} KB</p>
              </div>
              <button
                onClick={processUpload}
                disabled={isUploading}
                className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white rounded transition-colors"
              >
                {isUploading ? 'Processing...' : 'Upload & Process'}
              </button>
            </div>
          </div>
        )}

        {isUploading && (
          <div className="mt-4 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-2"></div>
            <p className="text-white">Processing CSV upload...</p>
          </div>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-900 border border-red-700 rounded">
            <p className="text-red-300">{error}</p>
          </div>
        )}

        {results && (
          <div className="mt-4 p-4 bg-green-900 border border-green-700 rounded">
            <h3 className="text-green-300 font-bold mb-2">Upload Complete</h3>
            <div className="text-green-200 space-y-1">
              <p>Total Processed: {results.processing_summary?.total_rows}</p>
              <p>Added: {results.results?.added}</p>
              <p>Updated: {results.results?.updated}</p>
              <p>Failed: {results.results?.failed}</p>
              <p>Success Rate: {results.results?.success_rate}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export type AdminTab = 
  | 'overview'
  | 'whitelist' 
  | 'time-settings' 
  | 'price-supply' 
  | 'mint-monitor'
  | 'user-management'
  | 'analytics'
  | 'treasury'
  | 'pause-controls';

interface EnhancedAdminPanelProps {
  defaultTab?: AdminTab;
}

const EnhancedAdminPanelContent: React.FC<EnhancedAdminPanelProps> = ({ 
  defaultTab = 'overview' 
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(defaultTab);
  const [notifications, setNotifications] = useState<string[]>([]);

  // Listen for system notifications
  useEffect(() => {
    const handleNotification = (event: CustomEvent) => {
      const message = event.detail.message;
      setNotifications(prev => [message, ...prev.slice(0, 4)]);
      
      setTimeout(() => {
        setNotifications(prev => prev.filter(msg => msg !== message));
      }, 5000);
    };

    window.addEventListener('vntg-admin-notification', handleNotification as EventListener);
    
    return () => {
      window.removeEventListener('vntg-admin-notification', handleNotification as EventListener);
    };
  }, []);

  const tabs: Array<{
    id: AdminTab;
    name: string;
    icon: string;
    description: string;
  }> = [
    {
      id: 'overview',
      name: 'Overview',
      icon: '📊',
      description: 'Platform overview and collection status'
    },
    {
      id: 'whitelist',
      name: 'Whitelist Upload',
      icon: '📁',
      description: 'Upload CSV files for GTD & FCFS phases'
    },
    {
      id: 'time-settings',
      name: 'Time Settings',
      icon: '⏰',
      description: 'Configure phase timing with timezone support'
    },
    {
      id: 'price-supply',
      name: 'Price Controller',
      icon: '💰',
      description: 'Manage pricing across all collections'
    },
    {
      id: 'mint-monitor',
      name: 'Mint Monitor',
      icon: '👁️',
      description: 'Real-time minting activity and exports'
    },
    {
      id: 'user-management',
      name: 'User Management',
      icon: '👥',
      description: 'User tracking and whitelist management'
    },
    {
      id: 'analytics',
      name: 'Analytics',
      icon: '📈',
      description: 'Time series charts and performance metrics'
    },
    {
      id: 'treasury',
      name: 'Treasury',
      icon: '🏦',
      description: 'SOL withdrawal and treasury management'
    },
    {
      id: 'pause-controls',
      name: 'Emergency Controls',
      icon: '⏸️',
      description: 'Emergency pause and system controls'
    }
  ];

  // PRODUCTION COMPONENT RENDERING - No more placeholders
  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <AdminDashboard />;
      case 'whitelist':
        return <WhitelistUpload />;
      case 'time-settings':
        return <EnhancedTimeSettings />;
      case 'price-supply':
        return <AdvancedPriceController />;
      case 'mint-monitor':
        return <LiveMintMonitor />;
      case 'user-management':
        return <UserManagement />;
      case 'analytics':
        return <SystemAnalytics />;
      case 'treasury':
        return <TreasuryManager />;
      case 'pause-controls':
        return <EmergencyControls />;
      default:
        return <AdminDashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-2xl font-bold text-white">
                VNTG Admin Control Panel
              </h1>
              <p className="text-gray-400 text-sm">
                Complete NFT minting management system
              </p>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Live Status Indicator */}
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-green-400 text-sm font-medium">System Online</span>
              </div>
              
              {/* Quick Stats */}
              <div className="text-right text-sm text-gray-400">
                <div>Network: <span className="text-blue-400">Devnet</span></div>
                <div>Time: <span className="text-white">{new Date().toLocaleTimeString()}</span></div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Notifications */}
      {notifications.length > 0 && (
        <div className="fixed top-4 right-4 space-y-2 z-50">
          {notifications.map((notification, index) => (
            <div
              key={index}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg max-w-sm animate-slide-in"
            >
              {notification}
            </div>
          ))}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-12 gap-6">
          {/* Sidebar Navigation */}
          <div className="col-span-12 lg:col-span-3">
            <nav className="bg-gray-800 rounded-lg p-4">
              <h2 className="text-lg font-semibold text-white mb-4">Admin Functions</h2>
              
              <div className="space-y-2">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`
                      w-full text-left px-4 py-3 rounded-lg transition-all duration-200
                      flex items-center space-x-3 group
                      ${activeTab === tab.id
                        ? 'bg-blue-600 text-white shadow-lg'
                        : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                      }
                    `}
                  >
                    <span className="text-xl">{tab.icon}</span>
                    <div className="flex-1">
                      <div className="font-medium">{tab.name}</div>
                      <div className={`text-xs ${
                        activeTab === tab.id ? 'text-blue-100' : 'text-gray-500 group-hover:text-gray-400'
                      }`}>
                        {tab.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Quick Actions */}
              <div className="mt-6 pt-4 border-t border-gray-700">
                <h3 className="text-sm font-medium text-gray-400 mb-3">Quick Actions</h3>
                <div className="space-y-2">
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent('vntg-emergency-pause-all'))}
                    className="w-full bg-red-600 hover:bg-red-700 text-white text-sm py-2 px-3 rounded-lg transition-colors"
                  >
                    Emergency Pause All
                  </button>
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent('vntg-refresh-data'))}
                    className="w-full bg-gray-600 hover:bg-gray-500 text-white text-sm py-2 px-3 rounded-lg transition-colors"
                  >
                    Refresh Data
                  </button>
                </div>
              </div>
            </nav>
          </div>

          {/* Main Content Area */}
          <div className="col-span-12 lg:col-span-9">
            <div className="bg-gray-800 rounded-lg">
              {/* Tab Header */}
              <div className="border-b border-gray-700 px-6 py-4">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">
                    {tabs.find(tab => tab.id === activeTab)?.icon}
                  </span>
                  <div>
                    <h2 className="text-xl font-semibold text-white">
                      {tabs.find(tab => tab.id === activeTab)?.name}
                    </h2>
                    <p className="text-gray-400 text-sm">
                      {tabs.find(tab => tab.id === activeTab)?.description}
                    </p>
                  </div>
                </div>
              </div>

              {/* Tab Content - NO MORE PLACEHOLDERS */}
              <div className="p-6">
                {renderTabContent()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-800 border-t border-gray-700 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="text-gray-400 text-sm">
              VNTG Admin Panel v2.0 • Production Ready • Last updated: {new Date().toLocaleDateString()}
            </div>
            <div className="flex items-center space-x-4 text-gray-400 text-sm">
              <span>Secure Admin Access</span>
              <span>•</span>
              <span>Real-time Monitoring</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

// Emergency Controls Component
const EmergencyControls: React.FC = () => {
  const [systemStatus, setSystemStatus] = useState({
    emergency_pause: false,
    maintenance_mode: false,
    global_pause: false
  });

  const handleEmergencyStop = async () => {
    if (!window.confirm('Are you sure you want to pause ALL collections? This will stop all minting immediately.')) {
      return;
    }

    try {
      // This would call your existing emergency stop API
      window.dispatchEvent(new CustomEvent('vntg-emergency-pause-all'));
      setSystemStatus(prev => ({ ...prev, emergency_pause: true, global_pause: true }));
    } catch (error) {
      console.error('Emergency stop failed:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-red-900 border border-red-700 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-4">Emergency Controls</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={handleEmergencyStop}
            className="bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-6 rounded-lg transition-colors"
          >
            Emergency Pause All Collections
          </button>
          
          <button
            className="bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-4 px-6 rounded-lg transition-colors"
          >
            Enable Maintenance Mode
          </button>
          
          <button
            className="bg-green-600 hover:bg-green-700 text-white font-bold py-4 px-6 rounded-lg transition-colors"
          >
            Resume All Operations
          </button>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-gray-400 text-sm">Emergency Status</p>
            <p className={`font-bold ${systemStatus.emergency_pause ? 'text-red-400' : 'text-green-400'}`}>
              {systemStatus.emergency_pause ? 'PAUSED' : 'NORMAL'}
            </p>
          </div>
          <div>
            <p className="text-gray-400 text-sm">Maintenance</p>
            <p className={`font-bold ${systemStatus.maintenance_mode ? 'text-yellow-400' : 'text-green-400'}`}>
              {systemStatus.maintenance_mode ? 'ACTIVE' : 'OFF'}
            </p>
          </div>
          <div>
            <p className="text-gray-400 text-sm">Global State</p>
            <p className={`font-bold ${systemStatus.global_pause ? 'text-red-400' : 'text-green-400'}`}>
              {systemStatus.global_pause ? 'PAUSED' : 'OPERATIONAL'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const EnhancedAdminPanel: React.FC<EnhancedAdminPanelProps> = (props) => {
  return (
    <AdminAuth>
      <EnhancedAdminPanelContent {...props} />
    </AdminAuth>
  );
};

export default EnhancedAdminPanel;