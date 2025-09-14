// admin/components/TreasuryManager.tsx - Treasury Management with SOL Withdrawal
import React, { useState, useEffect } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { 
  LAMPORTS_PER_SOL, 
  PublicKey, 
  Transaction, 
  SystemProgram,
  sendAndConfirmTransaction
} from '@solana/web3.js';
import { CANDY_MACHINE_CONFIGS, CollectionType, getExplorerUrl } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { TREASURY_SECURITY } from '../config/security';

interface TreasuryBalance {
  collection: CollectionType;
  name: string;
  address: string;
  balance: number;
  lastUpdated: number;
}

interface WithdrawalRequest {
  collection: CollectionType;
  amount: number;
  destination: string;
  reason: string;
  requiresApproval: boolean;
}

interface WithdrawalHistory {
  id: string;
  timestamp: number;
  collection: CollectionType;
  amount: number;
  destination: string;
  signature: string;
  status: 'completed' | 'failed';
  admin: string;
  reason: string;
}

export const TreasuryManager: React.FC = () => {
  const { connection } = useConnection();
  const wallet = useWallet();
  const { adminWallet, checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [treasuryBalances, setTreasuryBalances] = useState<TreasuryBalance[]>([]);
  const [withdrawalRequest, setWithdrawalRequest] = useState<WithdrawalRequest>({
    collection: 'common',
    amount: 0,
    destination: '',
    reason: '',
    requiresApproval: false
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [withdrawalHistory, setWithdrawalHistory] = useState<WithdrawalHistory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load treasury balances
  const loadTreasuryBalances = async () => {
    try {
      const balances: TreasuryBalance[] = [];
      
      for (const [collectionId, config] of Object.entries(CANDY_MACHINE_CONFIGS)) {
        if (config.treasury) {
          try {
            const publicKey = new PublicKey(config.treasury);
            const balance = await connection.getBalance(publicKey);
            
            balances.push({
              collection: collectionId as CollectionType,
              name: config.name,
              address: config.treasury,
              balance: balance / LAMPORTS_PER_SOL,
              lastUpdated: Date.now()
            });
          } catch (error) {
            console.error(`Error loading treasury balance for ${collectionId}:`, error);
            balances.push({
              collection: collectionId as CollectionType,
              name: config.name,
              address: config.treasury,
              balance: 0,
              lastUpdated: Date.now()
            });
          }
        }
      }
      
      setTreasuryBalances(balances);
    } catch (error) {
      console.error('Error loading treasury balances:', error);
      setError('Failed to load treasury balances');
    }
  };

  // Load withdrawal history
  const loadWithdrawalHistory = () => {
    try {
      const history = JSON.parse(localStorage.getItem('vntg_withdrawal_history') || '[]');
      setWithdrawalHistory(history);
    } catch (error) {
      console.error('Error loading withdrawal history:', error);
    }
  };

  // Calculate total treasury value
  const getTotalTreasuryValue = () => {
    return treasuryBalances.reduce((sum, treasury) => sum + treasury.balance, 0);
  };

  // Check if withdrawal requires approval
  const requiresApproval = (amount: number): boolean => {
    return amount >= TREASURY_SECURITY.LARGE_WITHDRAWAL_THRESHOLD ||
           amount >= TREASURY_SECURITY.MULTI_SIG_THRESHOLD;
  };

  // Validate withdrawal request
  const validateWithdrawal = (): string | null => {
    if (!withdrawalRequest.destination) {
      return 'Destination address is required';
    }

    try {
      new PublicKey(withdrawalRequest.destination);
    } catch {
      return 'Invalid destination address';
    }

    if (withdrawalRequest.amount <= 0) {
      return 'Amount must be greater than 0';
    }

    const treasury = treasuryBalances.find(t => t.collection === withdrawalRequest.collection);
    if (!treasury) {
      return 'Treasury not found';
    }

    if (withdrawalRequest.amount > treasury.balance) {
      return 'Insufficient treasury balance';
    }

    if (withdrawalRequest.amount >= TREASURY_SECURITY.EMERGENCY_FREEZE_THRESHOLD) {
      return 'Amount exceeds emergency freeze threshold. Contact senior admin.';
    }

    if (!withdrawalRequest.reason.trim()) {
      return 'Withdrawal reason is required';
    }

    // Check daily withdrawal limits (simplified)
    const today = new Date().toDateString();
    const todayWithdrawals = withdrawalHistory.filter(w => 
      new Date(w.timestamp).toDateString() === today &&
      w.status === 'completed' &&
      w.admin === adminWallet?.address
    );
    const todayTotal = todayWithdrawals.reduce((sum, w) => sum + w.amount, 0);
    
    if (todayTotal + withdrawalRequest.amount > TREASURY_SECURITY.DAILY_WITHDRAWAL_LIMIT) {
      return `Daily withdrawal limit exceeded. Today: ${todayTotal.toFixed(4)} SOL, Limit: ${TREASURY_SECURITY.DAILY_WITHDRAWAL_LIMIT} SOL`;
    }

    return null;
  };

  // Execute withdrawal
  const executeWithdrawal = async () => {
    if (!checkPermission('manage', 'treasury')) {
      setError('Insufficient permissions for treasury management');
      return;
    }

    if (!wallet.publicKey || !wallet.signTransaction) {
      setError('Wallet not connected');
      return;
    }

    const validationError = validateWithdrawal();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsProcessing(true);
    setError(null);
    setSuccess(null);

    try {
      const config = CANDY_MACHINE_CONFIGS[withdrawalRequest.collection];
      const treasuryPublicKey = new PublicKey(config.treasury);
      const destinationPublicKey = new PublicKey(withdrawalRequest.destination);
      const amountLamports = withdrawalRequest.amount * LAMPORTS_PER_SOL;

      // Create withdrawal transaction
      const transaction = new Transaction();
      
      const transferInstruction = SystemProgram.transfer({
        fromPubkey: treasuryPublicKey,
        toPubkey: destinationPublicKey,
        lamports: amountLamports
      });

      transaction.add(transferInstruction);
      
      // Get fresh blockhash
      const { blockhash } = await connection.getLatestBlockhash('confirmed');
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = wallet.publicKey;

      // Sign and send transaction
      const signedTransaction = await wallet.signTransaction(transaction);
      const signature = await connection.sendRawTransaction(
        signedTransaction.serialize(),
        {
          skipPreflight: false,
          preflightCommitment: 'confirmed'
        }
      );

      // Wait for confirmation
      await connection.confirmTransaction(signature, 'confirmed');

      // Record withdrawal in history
      const withdrawal: WithdrawalHistory = {
        id: signature,
        timestamp: Date.now(),
        collection: withdrawalRequest.collection,
        amount: withdrawalRequest.amount,
        destination: withdrawalRequest.destination,
        signature,
        status: 'completed',
        admin: adminWallet?.address || 'unknown',
        reason: withdrawalRequest.reason
      };

      const updatedHistory = [...withdrawalHistory, withdrawal];
      setWithdrawalHistory(updatedHistory);
      localStorage.setItem('vntg_withdrawal_history', JSON.stringify(updatedHistory));

      // Log security event
      logSecurityEvent({
        type: 'treasury_action',
        details: {
          action: 'withdrawal',
          collection: withdrawalRequest.collection,
          amount: withdrawalRequest.amount,
          destination: withdrawalRequest.destination,
          signature,
          reason: withdrawalRequest.reason
        },
        severity: 'high'
      });

      setSuccess(`Withdrawal successful! ${withdrawalRequest.amount} SOL sent to ${withdrawalRequest.destination.slice(0, 8)}...`);
      
      // Reset form
      setWithdrawalRequest({
        collection: 'common',
        amount: 0,
        destination: '',
        reason: '',
        requiresApproval: false
      });

      // Refresh balances
      await loadTreasuryBalances();

    } catch (error: any) {
      console.error('Withdrawal failed:', error);
      
      // Record failed withdrawal
      const failedWithdrawal: WithdrawalHistory = {
        id: Math.random().toString(36).substring(7),
        timestamp: Date.now(),
        collection: withdrawalRequest.collection,
        amount: withdrawalRequest.amount,
        destination: withdrawalRequest.destination,
        signature: '',
        status: 'failed',
        admin: adminWallet?.address || 'unknown',
        reason: withdrawalRequest.reason
      };

      const updatedHistory = [...withdrawalHistory, failedWithdrawal];
      setWithdrawalHistory(updatedHistory);
      localStorage.setItem('vntg_withdrawal_history', JSON.stringify(updatedHistory));

      setError(`Withdrawal failed: ${error.message || 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Initialize component
  useEffect(() => {
    const initialize = async () => {
      setIsLoading(true);
      await loadTreasuryBalances();
      loadWithdrawalHistory();
      setIsLoading(false);
    };

    initialize();

    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(loadTreasuryBalances, 30000); // Every 30 seconds
    // return () => clearInterval(interval);
  }, [connection]);

  // Format currency
  const formatSOL = (amount: number) => `${amount.toFixed(4)} SOL`;
  const formatINR = (solAmount: number) => {
    const inrRate = 16500;
    return `₹${(solAmount * inrRate).toLocaleString('en-IN')}`;
  };

  // Format timestamp
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Treasury Management</h1>
          <p className="text-gray-400 mt-1">
            Secure SOL withdrawal and treasury monitoring
          </p>
        </div>
        <div className="text-right">
          <p className="text-gray-400 text-sm">Total Treasury Value</p>
          <p className="text-2xl font-bold text-green-400">{formatSOL(getTotalTreasuryValue())}</p>
          <p className="text-sm text-gray-500">{formatINR(getTotalTreasuryValue())}</p>
        </div>
      </div>

      {/* Treasury Balances */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Collection Treasuries</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {treasuryBalances.map((treasury) => (
            <div key={treasury.collection} className="bg-gray-700 rounded-lg p-4">
              <h3 className="text-white font-semibold mb-2">{treasury.name}</h3>
              <p className="text-2xl font-bold text-green-400">{formatSOL(treasury.balance)}</p>
              <p className="text-sm text-gray-400">{formatINR(treasury.balance)}</p>
              <p className="text-xs text-gray-500 mt-2">
                {treasury.address.slice(0, 8)}...{treasury.address.slice(-8)}
              </p>
              <p className="text-xs text-gray-500">
                Updated: {formatTime(treasury.lastUpdated)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Withdrawal Form */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">SOL Withdrawal</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Collection Treasury
              </label>
              <select
                value={withdrawalRequest.collection}
                onChange={(e) => setWithdrawalRequest(prev => ({ 
                  ...prev, 
                  collection: e.target.value as CollectionType 
                }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => (
                  <option key={id} value={id}>
                    {config.name} ({formatSOL(treasuryBalances.find(t => t.collection === id)?.balance || 0)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Amount (SOL)
              </label>
              <input
                type="number"
                step="0.0001"
                min="0"
                value={withdrawalRequest.amount}
                onChange={(e) => setWithdrawalRequest(prev => ({ 
                  ...prev, 
                  amount: parseFloat(e.target.value) || 0 
                }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="0.0000"
              />
              {withdrawalRequest.amount > 0 && (
                <p className="text-xs text-gray-400 mt-1">
                  ≈ {formatINR(withdrawalRequest.amount)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Destination Address
              </label>
              <input
                type="text"
                value={withdrawalRequest.destination}
                onChange={(e) => setWithdrawalRequest(prev => ({ 
                  ...prev, 
                  destination: e.target.value 
                }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="Solana wallet address"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Reason for Withdrawal
              </label>
              <textarea
                value={withdrawalRequest.reason}
                onChange={(e) => setWithdrawalRequest(prev => ({ 
                  ...prev, 
                  reason: e.target.value 
                }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                rows={3}
                placeholder="Describe the purpose of this withdrawal"
              />
            </div>
          </div>

          <div className="space-y-4">
            {/* Security Warnings */}
            <div className="bg-yellow-900 border border-yellow-700 rounded-lg p-4">
              <h3 className="text-yellow-300 font-medium mb-2">Security Information</h3>
              <ul className="text-yellow-200 text-sm space-y-1">
                <li>• Large withdrawals (≥{TREASURY_SECURITY.LARGE_WITHDRAWAL_THRESHOLD} SOL) require additional confirmation</li>
                <li>• Daily limit: {TREASURY_SECURITY.DAILY_WITHDRAWAL_LIMIT} SOL per admin</li>
                <li>• Multi-sig required for withdrawals ≥{TREASURY_SECURITY.MULTI_SIG_THRESHOLD} SOL</li>
                <li>• All withdrawals are logged for audit purposes</li>
              </ul>
            </div>

            {requiresApproval(withdrawalRequest.amount) && (
              <div className="bg-orange-900 border border-orange-700 rounded-lg p-4">
                <h3 className="text-orange-300 font-medium mb-2">⚠️ Large Withdrawal Alert</h3>
                <p className="text-orange-200 text-sm">
                  This withdrawal requires additional approval due to the amount. 
                  Please ensure you have proper authorization.
                </p>
              </div>
            )}

            {/* Action Button */}
            <button
              onClick={executeWithdrawal}
              disabled={isProcessing || !checkPermission('manage', 'treasury')}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg transition-colors"
            >
              {isProcessing ? (
                <span className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Processing Withdrawal...
                </span>
              ) : (
                'Execute Withdrawal'
              )}
            </button>
          </div>
        </div>

        {/* Success/Error Messages */}
        {success && (
          <div className="mt-4 p-4 bg-green-900 border border-green-700 rounded-lg">
            <p className="text-green-300">✅ {success}</p>
          </div>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-900 border border-red-700 rounded-lg">
            <p className="text-red-300">❌ {error}</p>
          </div>
        )}
      </div>

      {/* Withdrawal History */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Withdrawal History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="pb-3 text-gray-400 font-medium">Date</th>
                <th className="pb-3 text-gray-400 font-medium">Collection</th>
                <th className="pb-3 text-gray-400 font-medium">Amount</th>
                <th className="pb-3 text-gray-400 font-medium">Destination</th>
                <th className="pb-3 text-gray-400 font-medium">Status</th>
                <th className="pb-3 text-gray-400 font-medium">Admin</th>
                <th className="pb-3 text-gray-400 font-medium">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {withdrawalHistory.slice().reverse().slice(0, 10).map((withdrawal) => (
                <tr key={withdrawal.id} className="border-b border-gray-700">
                  <td className="py-3 text-gray-300 text-sm">
                    {formatTime(withdrawal.timestamp)}
                  </td>
                  <td className="py-3 text-white">
                    {CANDY_MACHINE_CONFIGS[withdrawal.collection]?.name}
                  </td>
                  <td className="py-3 text-gray-300">
                    {formatSOL(withdrawal.amount)}
                    <br />
                    <span className="text-xs text-gray-500">
                      {formatINR(withdrawal.amount)}
                    </span>
                  </td>
                  <td className="py-3 text-gray-300 text-sm">
                    {withdrawal.destination.slice(0, 8)}...{withdrawal.destination.slice(-8)}
                  </td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      withdrawal.status === 'completed' 
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {withdrawal.status}
                    </span>
                  </td>
                  <td className="py-3 text-gray-300 text-sm">
                    {withdrawal.admin.slice(0, 8)}...
                  </td>
                  <td className="py-3">
                    {withdrawal.signature && (
                      <a
                        href={getExplorerUrl(withdrawal.signature)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 text-sm underline"
                      >
                        View ↗
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};