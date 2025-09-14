// frontend/src/components/TreasuryManagement.tsx
import React, { useState, useEffect } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { COLLECTIONS } from '../data/collections';

interface TreasuryBalance {
  collectionId: string;
  collectionName: string;
  candyMachine: string;
  balance: number; // in SOL
  totalRevenue: number; // calculated from mints
  lastUpdated: Date;
}

interface WithdrawalHistory {
  id: string;
  timestamp: Date;
  amount: number;
  signature: string;
  collection: string;
  status: 'pending' | 'confirmed' | 'failed';
}

export const TreasuryManagement: React.FC = () => {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [treasuryBalances, setTreasuryBalances] = useState<TreasuryBalance[]>([]);
  const [withdrawalHistory, setWithdrawalHistory] = useState<WithdrawalHistory[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [withdrawalAmount, setWithdrawalAmount] = useState<string>('');
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Load treasury balances
  useEffect(() => {
    loadTreasuryBalances();
    loadWithdrawalHistory();
    
    // Refresh every 30 seconds
    const interval = setInterval(loadTreasuryBalances, 30000);
    return () => clearInterval(interval);
  }, [connection]);

  const loadTreasuryBalances = async () => {
    const balances: TreasuryBalance[] = [];
    
    for (const collection of COLLECTIONS) {
      if (collection.candyMachine) {
        try {
          // Get candy machine balance
          const candyMachineAddress = new PublicKey(collection.candyMachine);
          const balance = await connection.getBalance(candyMachineAddress);
          
          // Calculate expected revenue from mints
          const mintedCount = parseInt(localStorage.getItem(`${collection.id}_minted`) || '0');
          const expectedRevenue = mintedCount * 0.05; // 0.05 SOL per mint
          
          balances.push({
            collectionId: collection.id,
            collectionName: collection.name,
            candyMachine: collection.candyMachine,
            balance: balance / LAMPORTS_PER_SOL,
            totalRevenue: expectedRevenue,
            lastUpdated: new Date()
          });
        } catch (error) {
          console.error(`Error loading balance for ${collection.id}:`, error);
        }
      }
    }
    
    setTreasuryBalances(balances);
  };

  const loadWithdrawalHistory = () => {
    // Load from localStorage (in production, this would be from database)
    const history = localStorage.getItem('withdrawal_history');
    if (history) {
      setWithdrawalHistory(JSON.parse(history));
    }
  };

  const handleWithdrawal = async () => {
    if (!publicKey || !signTransaction || !withdrawalAmount || selectedCollection === 'all') {
      return;
    }

    setIsWithdrawing(true);
    
    try {
      const amount = parseFloat(withdrawalAmount);
      const selectedBalance = treasuryBalances.find(b => b.collectionId === selectedCollection);
      
      if (!selectedBalance || amount > selectedBalance.balance) {
        throw new Error('Insufficient balance or invalid amount');
      }

      // Create withdrawal transaction
      const candyMachineAddress = new PublicKey(selectedBalance.candyMachine);
      const lamports = amount * LAMPORTS_PER_SOL;
      
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: candyMachineAddress,
          toPubkey: publicKey,
          lamports: lamports,
        })
      );

      // Get recent blockhash
      const { blockhash } = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = publicKey;

      // Sign and send transaction
      const signedTransaction = await signTransaction(transaction);
      const signature = await connection.sendRawTransaction(signedTransaction.serialize());
      
      // Wait for confirmation
      await connection.confirmTransaction(signature, 'confirmed');

      // Record withdrawal
      const withdrawal: WithdrawalHistory = {
        id: signature,
        timestamp: new Date(),
        amount: amount,
        signature: signature,
        collection: selectedBalance.collectionName,
        status: 'confirmed'
      };

      const updatedHistory = [withdrawal, ...withdrawalHistory];
      setWithdrawalHistory(updatedHistory);
      localStorage.setItem('withdrawal_history', JSON.stringify(updatedHistory));

      // Reset form
      setWithdrawalAmount('');
      setSelectedCollection('all');
      setShowConfirmDialog(false);
      
      // Refresh balances
      loadTreasuryBalances();
      
      alert(`✅ Successfully withdrew ${amount} SOL!\nTransaction: ${signature}`);

    } catch (error: any) {
      console.error('Withdrawal error:', error);
      alert(`❌ Withdrawal failed: ${error.message}`);
    } finally {
      setIsWithdrawing(false);
    }
  };

  const getTotalBalance = () => {
    return treasuryBalances.reduce((total, balance) => total + balance.balance, 0);
  };

  const getTotalRevenue = () => {
    return treasuryBalances.reduce((total, balance) => total + balance.totalRevenue, 0);
  };

  return (
    <div className="space-y-6">
      {/* Treasury Overview */}
      <div className="bg-white/10 backdrop-blur-lg rounded-lg p-6">
        <h2 className="text-2xl font-bold text-white mb-6">Treasury Management</h2>
        
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white/5 rounded-lg p-4">
            <div className="text-green-400 text-2xl font-bold">{getTotalBalance().toFixed(4)} SOL</div>
            <div className="text-gray-400 text-sm">Total Available Balance</div>
            <div className="text-gray-500 text-xs">≈ ₹{(getTotalBalance() * 16500).toLocaleString()}</div>
          </div>
          
          <div className="bg-white/5 rounded-lg p-4">
            <div className="text-blue-400 text-2xl font-bold">{getTotalRevenue().toFixed(4)} SOL</div>
            <div className="text-gray-400 text-sm">Total Revenue Earned</div>
            <div className="text-gray-500 text-xs">≈ ₹{(getTotalRevenue() * 16500).toLocaleString()}</div>
          </div>
          
          <div className="bg-white/5 rounded-lg p-4">
            <div className="text-purple-400 text-2xl font-bold">{withdrawalHistory.length}</div>
            <div className="text-gray-400 text-sm">Total Withdrawals</div>
            <div className="text-gray-500 text-xs">Historical count</div>
          </div>
        </div>

        {/* Collection Balances */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/20">
                <th className="text-gray-400 font-medium py-3 px-4">Collection</th>
                <th className="text-gray-400 font-medium py-3 px-4">Available Balance</th>
                <th className="text-gray-400 font-medium py-3 px-4">Total Revenue</th>
                <th className="text-gray-400 font-medium py-3 px-4">Last Updated</th>
                <th className="text-gray-400 font-medium py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {treasuryBalances.map((balance) => (
                <tr key={balance.collectionId} className="border-b border-white/10 hover:bg-white/5">
                  <td className="py-4 px-4">
                    <div>
                      <div className="text-white font-medium">{balance.collectionName}</div>
                      <div className="text-gray-400 text-sm">{balance.collectionId.toUpperCase()}</div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div>
                      <div className="text-green-400 font-medium">{balance.balance.toFixed(4)} SOL</div>
                      <div className="text-gray-500 text-xs">₹{(balance.balance * 16500).toLocaleString()}</div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div>
                      <div className="text-blue-400">{balance.totalRevenue.toFixed(4)} SOL</div>
                      <div className="text-gray-500 text-xs">From mints</div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="text-gray-400 text-sm">
                      {balance.lastUpdated.toLocaleTimeString()}
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <button
                      onClick={() => {
                        setSelectedCollection(balance.collectionId);
                        setWithdrawalAmount(balance.balance.toString());
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs transition-colors"
                      disabled={balance.balance === 0}
                    >
                      💰 Withdraw
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Withdrawal Interface */}
      <div className="bg-white/10 backdrop-blur-lg rounded-lg p-6">
        <h3 className="text-xl font-bold text-white mb-4">Withdraw Funds</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-gray-400 text-sm mb-2">Collection</label>
            <select
              value={selectedCollection}
              onChange={(e) => setSelectedCollection(e.target.value)}
              className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
            >
              <option value="all">Select Collection</option>
              {treasuryBalances.map((balance) => (
                <option key={balance.collectionId} value={balance.collectionId}>
                  {balance.collectionName} ({balance.balance.toFixed(4)} SOL)
                </option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-gray-400 text-sm mb-2">Amount (SOL)</label>
            <input
              type="number"
              step="0.0001"
              value={withdrawalAmount}
              onChange={(e) => setWithdrawalAmount(e.target.value)}
              placeholder="0.0000"
              className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-gray-500"
            />
          </div>
          
          <div className="flex items-end">
            <button
              onClick={() => setShowConfirmDialog(true)}
              disabled={!selectedCollection || selectedCollection === 'all' || !withdrawalAmount || isWithdrawing}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white py-2 px-4 rounded-lg transition-colors"
            >
              {isWithdrawing ? '⏳ Processing...' : '💰 Withdraw SOL'}
            </button>
          </div>
        </div>

        {parseFloat(withdrawalAmount) > 0 && (
          <div className="mt-4 p-3 bg-yellow-500/20 border border-yellow-500/50 rounded-lg">
            <div className="text-yellow-400 text-sm">
              ⚠️ You are about to withdraw {withdrawalAmount} SOL (≈₹{(parseFloat(withdrawalAmount) * 16500).toLocaleString()}) 
              to your connected wallet.
            </div>
          </div>
        )}
      </div>

      {/* Withdrawal History */}
      <div className="bg-white/10 backdrop-blur-lg rounded-lg p-6">
        <h3 className="text-xl font-bold text-white mb-4">Withdrawal History</h3>
        
        {withdrawalHistory.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-gray-400">No withdrawals yet</div>
          </div>
        ) : (
          <div className="space-y-3">
            {withdrawalHistory.slice(0, 10).map((withdrawal) => (
              <div key={withdrawal.id} className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                <div>
                  <div className="text-white font-medium">{withdrawal.amount} SOL withdrawn</div>
                  <div className="text-gray-400 text-sm">
                    From {withdrawal.collection} • {withdrawal.timestamp.toLocaleDateString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm px-2 py-1 rounded ${
                    withdrawal.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                    withdrawal.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {withdrawal.status.toUpperCase()}
                  </div>
                  <button
                    onClick={() => window.open(`https://explorer.solana.com/tx/${withdrawal.signature}?cluster=devnet`, '_blank')}
                    className="text-blue-400 hover:text-blue-300 text-xs mt-1"
                  >
                    View Transaction
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-gray-900 rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-white mb-4">Confirm Withdrawal</h3>
            <div className="space-y-3 mb-6">
              <div className="flex justify-between">
                <span className="text-gray-400">Amount:</span>
                <span className="text-white">{withdrawalAmount} SOL</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Value:</span>
                <span className="text-white">≈₹{(parseFloat(withdrawalAmount) * 16500).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Collection:</span>
                <span className="text-white">
                  {treasuryBalances.find(b => b.collectionId === selectedCollection)?.collectionName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">To Wallet:</span>
                <span className="text-white text-sm">
                  {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-8)}
                </span>
              </div>
            </div>
            
            <div className="flex space-x-3">
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 px-4 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleWithdrawal}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded-lg transition-colors"
                disabled={isWithdrawing}
              >
                {isWithdrawing ? 'Processing...' : 'Confirm Withdrawal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};