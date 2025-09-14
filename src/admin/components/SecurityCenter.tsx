// admin/components/SecurityCenter.tsx - Security Monitoring and Audit Center
import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { SecurityEvent, RATE_LIMITS } from '../config/security';

interface SecurityAlert {
  id: string;
  timestamp: number;
  type: 'login_failure' | 'suspicious_activity' | 'rate_limit' | 'emergency' | 'unauthorized_access' | 'admin_action';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  wallet?: string | undefined;
  resolved: boolean;
  resolvedBy?: string | undefined;
  resolvedAt?: number | undefined;
  notes?: string | undefined;
}

interface SecurityMetrics {
  totalEvents: number;
  criticalAlerts: number;
  loginAttempts: number;
  failedLogins: number;
  emergencyActions: number;
  suspiciousActivity: number;
  lastIncident: number | null;
}

interface AuditLogEntry {
  id: string;
  timestamp: number;
  admin: string;
  action: string;
  resource: string;
  details: any;
  ipAddress?: string;
  userAgent?: string;
}

export const SecurityCenter: React.FC = () => {
  const { adminWallet, checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [securityAlerts, setSecurityAlerts] = useState<SecurityAlert[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [metrics, setMetrics] = useState<SecurityMetrics>({
    totalEvents: 0,
    criticalAlerts: 0,
    loginAttempts: 0,
    failedLogins: 0,
    emergencyActions: 0,
    suspiciousActivity: 0,
    lastIncident: null
  });
  
  const [selectedTimeRange, setSelectedTimeRange] = useState<'1h' | '24h' | '7d' | '30d'>('24h');
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const [showOnlyUnresolved, setShowOnlyUnresolved] = useState(true);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load security data
  const loadSecurityData = () => {
    try {
      // Load security events
      const savedEvents = JSON.parse(localStorage.getItem('vntg_security_events') || '[]');
      setSecurityEvents(savedEvents);

      // Load security alerts
      const savedAlerts = JSON.parse(localStorage.getItem('vntg_security_alerts') || '[]');
      setSecurityAlerts(savedAlerts);

      // Generate audit logs from security events
      const auditEntries: AuditLogEntry[] = savedEvents.map((event: SecurityEvent) => ({
        id: event.id,
        timestamp: event.timestamp,
        admin: event.wallet,
        action: event.type,
        resource: 'admin_panel',
        details: event.details,
        ipAddress: 'client-side',
        userAgent: navigator.userAgent.substring(0, 50) + '...'
      }));
      
      setAuditLogs(auditEntries);

      // Calculate metrics
      const now = Date.now();
      const timeRangeMs = getTimeRangeMs(selectedTimeRange);
      const recentEvents = savedEvents.filter((e: SecurityEvent) => now - e.timestamp <= timeRangeMs);
      
      const calculatedMetrics: SecurityMetrics = {
        totalEvents: recentEvents.length,
        criticalAlerts: recentEvents.filter((e: SecurityEvent) => e.severity === 'critical').length,
        loginAttempts: recentEvents.filter((e: SecurityEvent) => e.type === 'login' || e.type === 'failed_auth').length,
        failedLogins: recentEvents.filter((e: SecurityEvent) => e.type === 'failed_auth').length,
        emergencyActions: recentEvents.filter((e: SecurityEvent) => e.type === 'emergency').length,
        suspiciousActivity: recentEvents.filter((e: SecurityEvent) => e.severity === 'high' || e.severity === 'critical').length,
        lastIncident: recentEvents.length > 0 ? Math.max(...recentEvents.map((e: SecurityEvent) => e.timestamp)) : null
      };
      
      setMetrics(calculatedMetrics);

      // Generate alerts for suspicious activity
      generateSecurityAlerts(recentEvents);

    } catch (error) {
      console.error('Error loading security data:', error);
      setError('Failed to load security data');
    }
  };

  // Generate security alerts based on events
  const generateSecurityAlerts = (events: SecurityEvent[]) => {
    const alerts: SecurityAlert[] = [];
    const existing = JSON.parse(localStorage.getItem('vntg_security_alerts') || '[]');
    
    // Check for multiple failed login attempts
    const failedLogins = events.filter(e => e.type === 'failed_auth');
    const groupedByWallet = failedLogins.reduce((acc, event) => {
      acc[event.wallet] = (acc[event.wallet] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(groupedByWallet).forEach(([wallet, count]) => {
      if (count >= 3) {
        const alertId = `failed_login_${wallet}_${Date.now()}`;
        if (!existing.some((a: SecurityAlert) => a.id === alertId)) {
          alerts.push({
            id: alertId,
            timestamp: Date.now(),
            type: 'login_failure',
            severity: 'high',
            description: `Multiple failed login attempts detected for wallet ${wallet} (${count} attempts)`,
            wallet,
            resolved: false
          });
        }
      }
    });

    // Check for emergency actions
    const emergencyEvents = events.filter(e => e.type === 'emergency');
    emergencyEvents.forEach(event => {
      const alertId = `emergency_${event.id}`;
      if (!existing.some((a: SecurityAlert) => a.id === alertId)) {
        alerts.push({
          id: alertId,
          timestamp: event.timestamp,
          type: 'emergency',
          severity: 'critical',
          description: `Emergency action taken: ${JSON.stringify(event.details)}`,
          wallet: event.wallet,
          resolved: false
        });
      }
    });

    // Check for rate limiting violations
    const rateLimitViolations = events.filter(e => 
      e.details && typeof e.details === 'object' && 'rateLimitExceeded' in e.details
    );
    
    rateLimitViolations.forEach(event => {
      const alertId = `rate_limit_${event.id}`;
      if (!existing.some((a: SecurityAlert) => a.id === alertId)) {
        alerts.push({
          id: alertId,
          timestamp: event.timestamp,
          type: 'rate_limit',
          severity: 'medium',
          description: `Rate limit exceeded by ${event.wallet}`,
          wallet: event.wallet,
          resolved: false
        });
      }
    });

    if (alerts.length > 0) {
      const updatedAlerts = [...existing, ...alerts];
      setSecurityAlerts(updatedAlerts);
      localStorage.setItem('vntg_security_alerts', JSON.stringify(updatedAlerts));
    }
  };

  // Resolve security alert
  const resolveAlert = (alertId: string, notes?: string) => {
    if (!checkPermission('view', 'security')) {
      setError('Insufficient permissions');
      return;
    }

    const updatedAlerts = securityAlerts.map(alert => 
      alert.id === alertId 
        ? { 
            ...alert, 
            resolved: true, 
            resolvedBy: adminWallet?.address || 'unknown',
            resolvedAt: Date.now(),
            notes 
          }
        : alert
    );
    
    setSecurityAlerts(updatedAlerts);
    localStorage.setItem('vntg_security_alerts', JSON.stringify(updatedAlerts));
    
    logSecurityEvent({
      type: 'admin_action',
      details: { action: 'alert_resolved', alertId, notes },
      severity: 'low'
    });
    
    setSuccess(`Alert ${alertId} resolved`);
  };

  // Bulk resolve alerts
  const bulkResolveAlerts = (alertIds: string[]) => {
    alertIds.forEach(id => resolveAlert(id, 'Bulk resolved'));
    setSuccess(`${alertIds.length} alerts resolved`);
  };

  // Export security logs
  const exportSecurityLogs = () => {
    const filteredEvents = getFilteredEvents();
    const csvContent = [
      'Timestamp,Type,Severity,Wallet,Details',
      ...filteredEvents.map(event => [
        new Date(event.timestamp).toISOString(),
        event.type,
        event.severity,
        event.wallet,
        JSON.stringify(event.details).replace(/,/g, ';')
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vntg-security-logs-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    
    setSuccess('Security logs exported successfully');
  };

  // Get time range in milliseconds
  const getTimeRangeMs = (range: string): number => {
    switch (range) {
      case '1h': return 60 * 60 * 1000;
      case '24h': return 24 * 60 * 60 * 1000;
      case '7d': return 7 * 24 * 60 * 60 * 1000;
      case '30d': return 30 * 24 * 60 * 60 * 1000;
      default: return 24 * 60 * 60 * 1000;
    }
  };

  // Filter events based on current filters
  const getFilteredEvents = (): SecurityEvent[] => {
    const now = Date.now();
    const timeRangeMs = getTimeRangeMs(selectedTimeRange);
    
    return securityEvents.filter(event => {
      // Time filter
      if (now - event.timestamp > timeRangeMs) return false;
      
      // Severity filter
      if (filterSeverity !== 'all' && event.severity !== filterSeverity) return false;
      
      return true;
    });
  };

  // Filter alerts
  const getFilteredAlerts = (): SecurityAlert[] => {
    return securityAlerts.filter(alert => {
      if (showOnlyUnresolved && alert.resolved) return false;
      if (filterSeverity !== 'all' && alert.severity !== filterSeverity) return false;
      return true;
    });
  };

  // Initialize component
  useEffect(() => {
    const initialize = () => {
      setIsLoading(true);
      loadSecurityData();
      setIsLoading(false);
    };

    initialize();
    
    // Set up periodic updates
    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(loadSecurityData, 30000); // Update every 30 seconds
    return () => {
      // clearInterval(interval); // Commented out since interval is not defined
    };
  }, [selectedTimeRange]);

  // Clear messages after delay
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [success, error]);

  const formatTime = (timestamp: number) => new Date(timestamp).toLocaleString();
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-red-400 bg-red-900';
      case 'high': return 'text-orange-400 bg-orange-900';
      case 'medium': return 'text-yellow-400 bg-yellow-900';
      case 'low': return 'text-blue-400 bg-blue-900';
      default: return 'text-gray-400 bg-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!checkPermission('view', 'security')) {
    return (
      <div className="p-6">
        <div className="bg-red-900 border border-red-700 rounded-lg p-8 text-center">
          <h2 className="text-red-300 text-xl font-bold mb-2">Access Denied</h2>
          <p className="text-red-200">You don't have permission to view security data.</p>
        </div>
      </div>
    );
  }

  const filteredEvents = getFilteredEvents();
  const filteredAlerts = getFilteredAlerts();

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Security Center</h1>
          <p className="text-gray-400 mt-1">
            Monitor security events, alerts, and audit logs
          </p>
        </div>
        
        <div className="flex space-x-4">
          <select
            value={selectedTimeRange}
            onChange={(e) => setSelectedTimeRange(e.target.value as any)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            <option value="1h">Last Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          
          <button
            onClick={exportSecurityLogs}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
          >
            Export Logs
          </button>
        </div>
      </div>

      {/* Security Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Total Events</h3>
          <p className="text-2xl font-bold text-white">{metrics.totalEvents}</p>
          <p className="text-xs text-gray-500">{selectedTimeRange}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Critical Alerts</h3>
          <p className="text-2xl font-bold text-red-400">{metrics.criticalAlerts}</p>
          <p className="text-xs text-gray-500">Unresolved</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Login Attempts</h3>
          <p className="text-2xl font-bold text-blue-400">{metrics.loginAttempts}</p>
          <p className="text-xs text-red-400">{metrics.failedLogins} failed</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Emergency Actions</h3>
          <p className="text-2xl font-bold text-orange-400">{metrics.emergencyActions}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Suspicious Activity</h3>
          <p className="text-2xl font-bold text-yellow-400">{metrics.suspiciousActivity}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Last Incident</h3>
          <p className="text-lg font-bold text-purple-400">
            {metrics.lastIncident ? formatTime(metrics.lastIncident).split(' ')[1] : 'None'}
          </p>
          <p className="text-xs text-gray-500">
            {metrics.lastIncident ? formatTime(metrics.lastIncident).split(' ')[0] : 'No incidents'}
          </p>
        </div>
      </div>

      {/* Security Alerts */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Security Alerts</h2>
          
          <div className="flex items-center space-x-4">
            <label className="flex items-center text-gray-300">
              <input
                type="checkbox"
                checked={showOnlyUnresolved}
                onChange={(e) => setShowOnlyUnresolved(e.target.checked)}
                className="mr-2"
              />
              Show only unresolved
            </label>
            
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value as any)}
              className="px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {filteredAlerts.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-400">No security alerts found</p>
            </div>
          ) : (
            filteredAlerts.slice(0, 20).map((alert) => (
              <div key={alert.id} className={`border-l-4 p-4 rounded-r-lg ${
                alert.severity === 'critical' ? 'border-red-500 bg-red-900 bg-opacity-20' :
                alert.severity === 'high' ? 'border-orange-500 bg-orange-900 bg-opacity-20' :
                alert.severity === 'medium' ? 'border-yellow-500 bg-yellow-900 bg-opacity-20' :
                'border-blue-500 bg-blue-900 bg-opacity-20'
              }`}>
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(alert.severity)}`}>
                        {alert.severity.toUpperCase()}
                      </span>
                      <span className="text-gray-400 text-sm">{formatTime(alert.timestamp)}</span>
                      {alert.wallet && (
                        <span className="text-gray-400 text-sm">{alert.wallet.slice(0, 8)}...</span>
                      )}
                    </div>
                    
                    <p className="text-white mb-2">{alert.description}</p>
                    
                    {alert.resolved && (
                      <div className="text-green-400 text-sm">
                        ✅ Resolved by {alert.resolvedBy?.slice(0, 8)}... at {formatTime(alert.resolvedAt!)}
                        {alert.notes && <p className="text-gray-400 mt-1">Notes: {alert.notes}</p>}
                      </div>
                    )}
                  </div>
                  
                  {!alert.resolved && (
                    <button
                      onClick={() => {
                        const notes = prompt('Add resolution notes (optional):');
                        resolveAlert(alert.id, notes || undefined);
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        
        {filteredAlerts.length > 20 && (
          <div className="text-center mt-4">
            <p className="text-gray-400 text-sm">Showing first 20 alerts</p>
          </div>
        )}
      </div>

      {/* Security Events Log */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Security Events</h2>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="pb-3 text-gray-400 font-medium">Timestamp</th>
                <th className="pb-3 text-gray-400 font-medium">Type</th>
                <th className="pb-3 text-gray-400 font-medium">Severity</th>
                <th className="pb-3 text-gray-400 font-medium">Wallet</th>
                <th className="pb-3 text-gray-400 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.slice(0, 50).map((event) => (
                <tr key={event.id} className="border-b border-gray-700">
                  <td className="py-3 text-gray-300 text-sm">
                    {formatTime(event.timestamp)}
                  </td>
                  <td className="py-3">
                    <span className="px-2 py-1 bg-gray-700 text-gray-300 rounded text-xs">
                      {event.type}
                    </span>
                  </td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getSeverityColor(event.severity)}`}>
                      {event.severity}
                    </span>
                  </td>
                  <td className="py-3 text-gray-300 font-mono text-sm">
                    {event.wallet.slice(0, 8)}...{event.wallet.slice(-4)}
                  </td>
                  <td className="py-3 text-gray-300 text-sm">
                    {typeof event.details === 'object' ? JSON.stringify(event.details) : event.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {filteredEvents.length > 50 && (
          <div className="text-center mt-4">
            <p className="text-gray-400 text-sm">Showing first 50 events</p>
          </div>
        )}
        
        {filteredEvents.length === 0 && (
          <div className="text-center py-8">
            <p className="text-gray-400">No security events found for the selected time range</p>
          </div>
        )}
      </div>

      {/* Rate Limiting Status */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Rate Limiting Status</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(RATE_LIMITS).map(([action, limits]) => (
            <div key={action} className="bg-gray-700 rounded-lg p-4">
              <h3 className="text-white font-medium mb-2 capitalize">
                {action.replace('_', ' ')}
              </h3>
              <div className="text-sm text-gray-300">
                <p>Max: {limits.max} per {Math.floor(limits.window / 60000)}min</p>
                <p className="text-green-400">Status: Normal</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-900 border border-green-700 rounded-lg p-4">
          <p className="text-green-300">✅ {success}</p>
        </div>
      )}

      {error && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <p className="text-red-300">❌ {error}</p>
        </div>
      )}
    </div>
  );
};