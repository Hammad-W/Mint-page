// admin/components/UserManager.tsx - User Management Interface
import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../../config/candy-machines';

interface UserProfile {
  address: string;
  totalMints: number;
  collections: {
    collection: CollectionType;
    mints: number;
    lastMint: number;
  }[];
  totalSpent: number;
  joinDate: number;
  lastActivity: number;
  whitelistTier: 'gtd' | 'fcfs' | 'public' | null;
  isBlacklisted: boolean;
  notes: string;
  discordId?: string | undefined;
  email?: string | undefined;
}

interface UserStats {
  totalUsers: number;
  activeUsers: number;
  whitelistUsers: number;
  blacklistedUsers: number;
  totalRevenue: number;
  averageSpendPerUser: number;
}

export const UserManager: React.FC = () => {
  const { checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [userStats, setUserStats] = useState<UserStats>({
    totalUsers: 0,
    activeUsers: 0,
    whitelistUsers: 0,
    blacklistedUsers: 0,
    totalRevenue: 0,
    averageSpendPerUser: 0
  });
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterBy, setFilterBy] = useState<'all' | 'whitelisted' | 'blacklisted' | 'active'>('all');
  const [sortBy, setSortBy] = useState<'mints' | 'spent' | 'activity' | 'joined'>('mints');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load user data (simulated - in production this would come from backend)
  const loadUserData = () => {
    try {
      const userData: UserProfile[] = [];
      const existingUsers = JSON.parse(localStorage.getItem('vntg_users') || '[]');
      
      // Generate sample users based on mint data
      Object.entries(CANDY_MACHINE_CONFIGS).forEach(([collectionId, config]) => {
        const id = collectionId as CollectionType;
        const minted = parseInt(localStorage.getItem(`${id}_minted`) || '0');
        
        // Create simulated users for mints
        for (let i = 0; i < Math.min(minted, 50); i++) { // Limit to 50 users for demo
          const existingUser = existingUsers.find((u: UserProfile) => 
            u.collections.some(c => c.collection === id)
          );
          
          if (existingUser) continue;
          
          const userAddress = `${Math.random().toString(36).substring(2, 10)}...${Math.random().toString(36).substring(2, 6)}`;
          const joinDate = Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000; // Within last 30 days
          const lastActivity = joinDate + Math.random() * (Date.now() - joinDate);
          const userMints = Math.floor(Math.random() * 3) + 1; // 1-3 mints per user
          const totalSpent = userMints * config.price;
          
          userData.push({
            address: userAddress,
            totalMints: userMints,
            collections: [{
              collection: id,
              mints: userMints,
              lastMint: lastActivity
            }],
            totalSpent,
            joinDate,
            lastActivity,
            whitelistTier: Math.random() > 0.5 ? 'gtd' : Math.random() > 0.5 ? 'fcfs' : null,
            isBlacklisted: Math.random() > 0.95, // 5% blacklisted
            notes: '',
            discordId: Math.random() > 0.7 ? `User#${Math.floor(Math.random() * 10000)}` : undefined,
            email: Math.random() > 0.6 ? `user${i}@example.com` : undefined
          });
        }
      });

      // Merge with existing users and remove duplicates
      const allUsers = [...existingUsers];
      userData.forEach(newUser => {
        if (!allUsers.some(u => u.address === newUser.address)) {
          allUsers.push(newUser);
        }
      });

      setUsers(allUsers);
      
      // Calculate stats
      const stats: UserStats = {
        totalUsers: allUsers.length,
        activeUsers: allUsers.filter(u => Date.now() - u.lastActivity < 7 * 24 * 60 * 60 * 1000).length,
        whitelistUsers: allUsers.filter(u => u.whitelistTier).length,
        blacklistedUsers: allUsers.filter(u => u.isBlacklisted).length,
        totalRevenue: allUsers.reduce((sum, u) => sum + u.totalSpent, 0),
        averageSpendPerUser: allUsers.length > 0 ? allUsers.reduce((sum, u) => sum + u.totalSpent, 0) / allUsers.length : 0
      };
      
      setUserStats(stats);
      
      // Save updated user data
      localStorage.setItem('vntg_users', JSON.stringify(allUsers));
    } catch (error) {
      console.error('Error loading user data:', error);
      setError('Failed to load user data');
    }
  };

  // Filter and search users
  const filterUsers = () => {
    let filtered = [...users];
    
    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(user => 
        user.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.discordId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    // Apply category filter
    switch (filterBy) {
      case 'whitelisted':
        filtered = filtered.filter(user => user.whitelistTier);
        break;
      case 'blacklisted':
        filtered = filtered.filter(user => user.isBlacklisted);
        break;
      case 'active':
        filtered = filtered.filter(user => Date.now() - user.lastActivity < 7 * 24 * 60 * 60 * 1000);
        break;
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'mints':
          comparison = a.totalMints - b.totalMints;
          break;
        case 'spent':
          comparison = a.totalSpent - b.totalSpent;
          break;
        case 'activity':
          comparison = a.lastActivity - b.lastActivity;
          break;
        case 'joined':
          comparison = a.joinDate - b.joinDate;
          break;
      }
      
      return sortOrder === 'desc' ? -comparison : comparison;
    });
    
    setFilteredUsers(filtered);
  };

  // Update user profile
  const updateUser = (address: string, updates: Partial<UserProfile>) => {
    if (!checkPermission('manage', 'users')) {
      setError('Insufficient permissions for user management');
      return;
    }

    const updatedUsers = users.map(user => 
      user.address === address ? { ...user, ...updates } : user
    );
    
    setUsers(updatedUsers);
    localStorage.setItem('vntg_users', JSON.stringify(updatedUsers));
    
    logSecurityEvent({
      type: 'admin_action',
      details: {
        action: 'user_update',
        user: address,
        updates
      },
      severity: 'medium'
    });
    
    setSuccess(`User ${address.slice(0, 8)}... updated successfully`);
    
    if (selectedUser && selectedUser.address === address) {
      setSelectedUser({ ...selectedUser, ...updates });
    }
  };

  // Blacklist/unblacklist user
  const toggleBlacklist = (address: string) => {
    const user = users.find(u => u.address === address);
    if (!user) return;
    
    updateUser(address, { isBlacklisted: !user.isBlacklisted });
    
    logSecurityEvent({
      type: 'admin_action',
      details: {
        action: user.isBlacklisted ? 'user_unblacklist' : 'user_blacklist',
        user: address
      },
      severity: 'high'
    });
  };

  // Update whitelist tier
  const updateWhitelistTier = (address: string, tier: 'gtd' | 'fcfs' | 'public' | null) => {
    updateUser(address, { whitelistTier: tier });
  };

  // Bulk actions
  const bulkBlacklist = (addresses: string[]) => {
    if (!checkPermission('manage', 'users')) {
      setError('Insufficient permissions for bulk user management');
      return;
    }

    addresses.forEach(address => {
      updateUser(address, { isBlacklisted: true });
    });

    logSecurityEvent({
      type: 'admin_action',
      details: {
        action: 'bulk_blacklist',
        count: addresses.length,
        addresses: addresses.slice(0, 10) // Log first 10 addresses
      },
      severity: 'high'
    });

    setSuccess(`${addresses.length} users blacklisted`);
  };

  // Export user data
  const exportUsers = () => {
    const csvContent = [
      'Address,Total Mints,Total Spent,Whitelist Tier,Blacklisted,Join Date,Last Activity',
      ...filteredUsers.map(user => [
        user.address,
        user.totalMints,
        user.totalSpent.toFixed(4),
        user.whitelistTier || 'none',
        user.isBlacklisted ? 'yes' : 'no',
        new Date(user.joinDate).toISOString(),
        new Date(user.lastActivity).toISOString()
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vntg-users-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    
    setSuccess('User data exported successfully');
  };

  // Initialize component
  useEffect(() => {
    const initialize = () => {
      setIsLoading(true);
      loadUserData();
      setIsLoading(false);
    };

    initialize();
    
    // EMERGENCY FIX: Disabled 60-second polling to prevent database overload
    // const interval = setInterval(loadUserData, 60000); // Update every minute
    // return () => clearInterval(interval);
  }, []);

  // Apply filters when dependencies change
  useEffect(() => {
    filterUsers();
  }, [users, searchTerm, filterBy, sortBy, sortOrder]);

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

  const formatSOL = (amount: number) => `${amount.toFixed(4)} SOL`;
  const formatTime = (timestamp: number) => new Date(timestamp).toLocaleString();
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!checkPermission('view', 'users')) {
    return (
      <div className="p-6">
        <div className="bg-red-900 border border-red-700 rounded-lg p-8 text-center">
          <h2 className="text-red-300 text-xl font-bold mb-2">Access Denied</h2>
          <p className="text-red-200">You don't have permission to view user data.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">User Management</h1>
          <p className="text-gray-400 mt-1">
            Manage user accounts, whitelist status, and support
          </p>
        </div>
        
        <div className="flex space-x-4">
          <button
            onClick={exportUsers}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* User Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Total Users</h3>
          <p className="text-2xl font-bold text-white">{userStats.totalUsers.toLocaleString()}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Active Users</h3>
          <p className="text-2xl font-bold text-green-400">{userStats.activeUsers.toLocaleString()}</p>
          <p className="text-xs text-gray-500">Last 7 days</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Whitelisted</h3>
          <p className="text-2xl font-bold text-blue-400">{userStats.whitelistUsers.toLocaleString()}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Blacklisted</h3>
          <p className="text-2xl font-bold text-red-400">{userStats.blacklistedUsers.toLocaleString()}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Total Revenue</h3>
          <p className="text-2xl font-bold text-purple-400">{formatSOL(userStats.totalRevenue)}</p>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Avg. Spend</h3>
          <p className="text-2xl font-bold text-yellow-400">{formatSOL(userStats.averageSpendPerUser)}</p>
          <p className="text-xs text-gray-500">Per user</p>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex flex-wrap items-center space-x-4 space-y-4 md:space-y-0">
          <div className="flex-1 min-w-64">
            <input
              type="text"
              placeholder="Search by address, Discord, or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
            />
          </div>
          
          <select
            value={filterBy}
            onChange={(e) => setFilterBy(e.target.value as any)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            <option value="all">All Users</option>
            <option value="active">Active Users</option>
            <option value="whitelisted">Whitelisted</option>
            <option value="blacklisted">Blacklisted</option>
          </select>
          
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            <option value="mints">Sort by Mints</option>
            <option value="spent">Sort by Spent</option>
            <option value="activity">Sort by Activity</option>
            <option value="joined">Sort by Join Date</option>
          </select>
          
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>
        
        <p className="text-gray-400 text-sm mt-4">
          Showing {filteredUsers.length} of {users.length} users
        </p>
      </div>

      {/* Users Table */}
      <div className="bg-gray-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-700">
              <tr>
                <th className="px-6 py-3 text-gray-300 font-medium">User</th>
                <th className="px-6 py-3 text-gray-300 font-medium">Mints</th>
                <th className="px-6 py-3 text-gray-300 font-medium">Spent</th>
                <th className="px-6 py-3 text-gray-300 font-medium">Whitelist</th>
                <th className="px-6 py-3 text-gray-300 font-medium">Status</th>
                <th className="px-6 py-3 text-gray-300 font-medium">Last Activity</th>
                <th className="px-6 py-3 text-gray-300 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {filteredUsers.slice(0, 50).map((user) => (
                <tr key={user.address} className="hover:bg-gray-700">
                  <td className="px-6 py-4">
                    <div>
                      <p className="text-white font-medium">{user.address}</p>
                      {user.discordId && (
                        <p className="text-gray-400 text-xs">{user.discordId}</p>
                      )}
                      {user.email && (
                        <p className="text-gray-400 text-xs">{user.email}</p>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="text-white font-semibold">{user.totalMints}</div>
                    <div className="text-gray-400 text-xs">
                      {user.collections.map(c => `${c.collection}: ${c.mints}`).join(', ')}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="text-green-400 font-semibold">{formatSOL(user.totalSpent)}</div>
                  </td>
                  
                  <td className="px-6 py-4">
                    {user.whitelistTier ? (
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        user.whitelistTier === 'gtd' ? 'bg-green-100 text-green-800' :
                        user.whitelistTier === 'fcfs' ? 'bg-blue-100 text-blue-800' :
                        'bg-purple-100 text-purple-800'
                      }`}>
                        {user.whitelistTier.toUpperCase()}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-sm">None</span>
                    )}
                  </td>
                  
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      user.isBlacklisted ? 'bg-red-100 text-red-800' :
                      Date.now() - user.lastActivity < 7 * 24 * 60 * 60 * 1000 ? 'bg-green-100 text-green-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {user.isBlacklisted ? 'Blacklisted' :
                       Date.now() - user.lastActivity < 7 * 24 * 60 * 60 * 1000 ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  
                  <td className="px-6 py-4 text-gray-300 text-sm">
                    {formatTime(user.lastActivity)}
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => setSelectedUser(user)}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs"
                      >
                        View
                      </button>
                      
                      <button
                        onClick={() => toggleBlacklist(user.address)}
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          user.isBlacklisted 
                            ? 'bg-green-600 hover:bg-green-700 text-white'
                            : 'bg-red-600 hover:bg-red-700 text-white'
                        }`}
                      >
                        {user.isBlacklisted ? 'Unblock' : 'Block'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {filteredUsers.length > 50 && (
          <div className="px-6 py-4 bg-gray-700 text-center">
            <p className="text-gray-400 text-sm">
              Showing first 50 users. Use search to find specific users.
            </p>
          </div>
        )}
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white">User Details</h2>
              <button
                onClick={() => setSelectedUser(null)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Profile Information</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm text-gray-400">Wallet Address</label>
                    <p className="text-white font-mono">{selectedUser.address}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm text-gray-400">Total Mints</label>
                    <p className="text-white">{selectedUser.totalMints}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm text-gray-400">Total Spent</label>
                    <p className="text-green-400">{formatSOL(selectedUser.totalSpent)}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm text-gray-400">Join Date</label>
                    <p className="text-white">{formatTime(selectedUser.joinDate)}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm text-gray-400">Last Activity</label>
                    <p className="text-white">{formatTime(selectedUser.lastActivity)}</p>
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Admin Controls</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Whitelist Tier</label>
                    <select
                      value={selectedUser.whitelistTier || ''}
                      onChange={(e) => updateWhitelistTier(selectedUser.address, e.target.value as any || null)}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                    >
                      <option value="">No Whitelist</option>
                      <option value="gtd">GTD (Guaranteed)</option>
                      <option value="fcfs">FCFS (First Come First Serve)</option>
                      <option value="public">Public</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Admin Notes</label>
                    <textarea
                      value={selectedUser.notes}
                      onChange={(e) => updateUser(selectedUser.address, { notes: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                      rows={3}
                      placeholder="Add admin notes about this user..."
                    />
                  </div>
                  
                  <div className="flex space-x-4">
                    <button
                      onClick={() => toggleBlacklist(selectedUser.address)}
                      className={`flex-1 py-2 px-4 rounded font-medium ${
                        selectedUser.isBlacklisted 
                          ? 'bg-green-600 hover:bg-green-700 text-white'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      {selectedUser.isBlacklisted ? 'Unblacklist User' : 'Blacklist User'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Collection Details */}
            <div className="mt-6">
              <h3 className="text-lg font-semibold text-white mb-4">Collection Activity</h3>
              <div className="space-y-2">
                {selectedUser.collections.map((collection) => (
                  <div key={collection.collection} className="flex justify-between items-center bg-gray-700 rounded p-3">
                    <div>
                      <p className="text-white font-medium">
                        {CANDY_MACHINE_CONFIGS[collection.collection]?.name}
                      </p>
                      <p className="text-gray-400 text-sm">
                        Last mint: {formatTime(collection.lastMint)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-white">{collection.mints} mints</p>
                      <p className="text-green-400 text-sm">
                        {formatSOL(collection.mints * CANDY_MACHINE_CONFIGS[collection.collection].price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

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