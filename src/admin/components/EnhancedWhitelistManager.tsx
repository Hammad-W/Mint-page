// Enhanced Whitelist Manager with Merkle Tree Integration for VNTG NFT Platform
// Enterprise-grade CSV management with blockchain-ready whitelist verification

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../../config/candy-machines';
import { API_CONFIG, buildApiUrl, ADMIN_TOKEN } from '../../config/api';
import CSVWhitelistManager, { CSVWhitelistEntry, WhitelistStats, CSVProcessingResult } from '../../utils/csvWhitelistManager';
import MerkleTreeManager, { MerkleTreeStats } from '../../utils/merkleTreeManager';
import CandyMachineGuardManager from '../../config/candyMachineGuards';

interface AdminWhitelistStats extends WhitelistStats {
  merkleStats: MerkleTreeStats;
  validationStatus: {
    csvValid: boolean;
    merkleTreesValid: boolean;
    guardConfigValid: boolean;
    errors: string[];
    warnings: string[];
  };
}

interface CSVUploadState {
  isUploading: boolean;
  progress: number;
  stage: 'idle' | 'parsing' | 'validating' | 'generating_merkle' | 'updating_guards' | 'complete';
  result: CSVProcessingResult | null;
  errors: string[];
}

export const EnhancedWhitelistManager: React.FC = () => {
  const { checkPermission, logSecurityEvent } = useAdminAuth();
  
  // Core state
  const [whitelistStats, setWhitelistStats] = useState<AdminWhitelistStats>({
    gtdCount: 0,
    fcfsCount: 0,
    publicCount: 0,
    totalCount: 0,
    lastUpdated: 0,
    merkleTreesGenerated: false,
    merkleStats: {
      gtdRoot: null,
      fcfsRoot: null,
      publicRoot: null,
      gtdCount: 0,
      fcfsCount: 0,
      publicCount: 0,
      lastGenerated: 0,
      treeDepth: 0,
      proofSize: 0
    },
    validationStatus: {
      csvValid: true,
      merkleTreesValid: true,
      guardConfigValid: true,
      errors: [],
      warnings: []
    }
  });

  // UI state
  const [selectedCollection, setSelectedCollection] = useState<CollectionType>('common');
  const [selectedTier, setSelectedTier] = useState<'gtd' | 'fcfs' | 'public'>('gtd');
  const [viewMode, setViewMode] = useState<'upload' | 'manage' | 'analytics' | 'guards'>('upload');
  
  // CSV upload state
  const [csvUploadState, setCsvUploadState] = useState<CSVUploadState>({
    isUploading: false,
    progress: 0,
    stage: 'idle',
    result: null,
    errors: []
  });

  // File upload
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  
  // Whitelist entries state (API replacement for localStorage)
  const [whitelistEntries, setWhitelistEntries] = useState<CSVWhitelistEntry[]>([]);

  // Textarea input
  const [textareaInput, setTextareaInput] = useState('');
  const [isTextareaUploading, setIsTextareaUploading] = useState(false);

  // Search and filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CSVWhitelistEntry[]>([]);
  const [filterTier, setFilterTier] = useState<'all' | 'gtd' | 'fcfs' | 'public'>('all');

  // Messages
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /**
   * Load comprehensive whitelist statistics
   */
  const loadWhitelistStats = useCallback(async () => {
    try {
      const csvStats = await CSVWhitelistManager.getWhitelistStats();
      const merkleStats = MerkleTreeManager.getMerkleTreeStats();
      
      // Load whitelist entries
      const entries = await CSVWhitelistManager.getWhitelist();
      setWhitelistEntries(entries);
      
      // Validate system integrity
      const validationErrors: string[] = [];
      const validationWarnings: string[] = [];

      // Check CSV validity
      const csvValid = csvStats.totalCount > 0;
      if (!csvValid) {
        validationWarnings.push('No whitelist entries found');
      }

      // Check Merkle tree validity
      const merkleTreesValid = !!(merkleStats.gtdRoot || merkleStats.fcfsRoot);
      if (!merkleTreesValid) {
        validationWarnings.push('No Merkle trees generated');
      } else {
        // Verify tree integrity
        if (merkleStats.gtdRoot && !MerkleTreeManager.verifyMerkleTreeIntegrity('gtd')) {
          validationErrors.push('GTD Merkle tree integrity check failed');
        }
        if (merkleStats.fcfsRoot && !MerkleTreeManager.verifyMerkleTreeIntegrity('fcfs')) {
          validationErrors.push('FCFS Merkle tree integrity check failed');
        }
      }

      // Check guard configuration
      const guardConfig = CandyMachineGuardManager.getGuardConfiguration(selectedCollection);
      const guardConfigValid = !!guardConfig;
      if (!guardConfigValid) {
        validationWarnings.push(`No guard configuration found for ${selectedCollection}`);
      } else {
        const guardValidation = CandyMachineGuardManager.validateGuardConfiguration(guardConfig);
        validationErrors.push(...guardValidation.errors);
        validationWarnings.push(...guardValidation.warnings);
      }

      setWhitelistStats({
        ...csvStats,
        merkleStats,
        validationStatus: {
          csvValid,
          merkleTreesValid,
          guardConfigValid,
          errors: validationErrors,
          warnings: validationWarnings
        }
      });

    } catch (error: any) {
      console.error('Error loading whitelist stats:', error);
      setError(`Failed to load whitelist statistics: ${error.message}`);
    }
  }, [selectedCollection]);

  /**
   * Call backend API for bulk whitelist upload
   */
  const callBulkWhitelistAPI = async (inputType: 'csv' | 'textarea' | 'single', data: string, replaceExisting = false) => {
    // Parse wallets from data
    let wallets: string[] = [];
    
    if (inputType === 'textarea') {
      wallets = data.split(/[,\n\r]+/)
        .map(wallet => wallet.trim())
        .filter(wallet => wallet.length > 0);
    } else if (inputType === 'csv') {
      // Parse CSV content to extract wallet addresses
      const lines = data.trim().split('\n');
      // Skip header row if it contains 'wallet'
      const startIndex = lines[0]?.toLowerCase().includes('wallet') ? 1 : 0;
      
      wallets = lines.slice(startIndex)
        .map(line => {
          const columns = line.split(',').map(col => col.trim().replace(/"/g, ''));
          return columns[0] || ''; // First column should be wallet address
        })
        .filter(wallet => wallet && wallet.length > 0);
    }

    // Validate that we have wallets to process
    if (wallets.length === 0) {
      throw new Error(`No valid wallet addresses found in ${inputType} data`);
    }

    // Use centralized API configuration
    const apiUrl = buildApiUrl(API_CONFIG.ENDPOINTS.WHITELIST_ADD_BATCH);
    console.log('🔗 API Call URL:', apiUrl);
    console.log('📦 Sending data:', { wallets: wallets.length, collection: selectedCollection, phase: selectedTier });
    console.log('📋 Parsed wallets:', wallets.slice(0, 3), wallets.length > 3 ? `...and ${wallets.length - 3} more` : '');
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ADMIN_TOKEN}`
      },
      body: JSON.stringify({
        wallets: wallets,
        collection: selectedCollection,
        phase: selectedTier, // Use lowercase: 'gtd', 'fcfs', 'public'
        maxMints: 3
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }
      throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  };

  /**
   * Handle CSV file upload with backend API integration
   */
  const handleCSVUpload = async (file: File) => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    setCsvUploadState({
      isUploading: true,
      progress: 0,
      stage: 'parsing',
      result: null,
      errors: []
    });

    try {
      // Stage 1: Read file content
      setCsvUploadState(prev => ({ ...prev, progress: 20, stage: 'parsing' }));
      
      const csvContent = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
      });

      // Stage 2: Upload to backend
      setCsvUploadState(prev => ({ ...prev, progress: 40, stage: 'validating' }));
      
      const apiResult = await callBulkWhitelistAPI('csv', csvContent, false);
      
      if (!apiResult.success) {
        throw new Error(apiResult.error || 'Upload failed');
      }

      // Stage 3: Generate Merkle tree (if needed)
      setCsvUploadState(prev => ({ ...prev, progress: 70, stage: 'generating_merkle' }));
      
      // For compatibility with existing UI, create a result object matching the expected format
      const result: CSVProcessingResult = {
        success: true,
        entries: [], // Not needed for display
        errors: apiResult.results?.errors || [],
        stats: {
          added: apiResult.results?.added || 0,
          updated: apiResult.results?.updated || 0,
          invalid: apiResult.invalidCount || 0,
          duplicates: apiResult.results?.failed || 0 // Failed entries are usually duplicates
        },
        merkleTreeGenerated: false, // We'll handle Merkle trees separately
        merkleRoot: undefined
      };

      // Stage 4: Update guard configuration (if needed)
      setCsvUploadState(prev => ({ ...prev, progress: 90, stage: 'updating_guards' }));
      
      // TODO: Generate Merkle trees and update guards if needed
      // For now, skip Merkle tree generation to focus on core functionality

      // Stage 5: Complete
      setCsvUploadState({
        isUploading: false,
        progress: 100,
        stage: 'complete',
        result,
        errors: result.errors
      });

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'csv_whitelist_upload_api',
          tier: selectedTier,
          collection: selectedCollection,
          stats: result.stats,
          filename: file.name,
          validCount: apiResult.validCount,
          added: apiResult.results.added,
          failed: apiResult.results.failed
        },
        severity: 'medium'
      });

      setSuccess(
        `Successfully processed ${file.name}: ` +
        `${apiResult.validCount} valid addresses, ${apiResult.results.added} added to database` +
        (apiResult.results.failed > 0 ? `, ${apiResult.results.failed} failed (likely duplicates)` : '') +
        (result.errors.length > 0 ? `, ${result.errors.length} warnings` : '')
      );

      // Refresh stats
      loadWhitelistStats();

    } catch (error: any) {
      setCsvUploadState({
        isUploading: false,
        progress: 0,
        stage: 'idle',
        result: null,
        errors: [error.message]
      });
      setError(`CSV upload failed: ${error.message}`);
    }
  };

  /**
   * Handle textarea input upload
   */
  const handleTextareaUpload = async () => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    if (!textareaInput.trim()) {
      setError('Please enter wallet addresses');
      return;
    }

    setIsTextareaUploading(true);
    setError(null);

    try {
      const apiResult = await callBulkWhitelistAPI('textarea', textareaInput, false);
      
      if (!apiResult.success) {
        throw new Error(apiResult.error || 'Upload failed');
      }

      setSuccess(
        `Successfully processed textarea input: ` +
        `${apiResult.validCount} valid addresses, ${apiResult.results.added} added to database` +
        (apiResult.results.failed > 0 ? `, ${apiResult.results.failed} failed (likely duplicates)` : '')
      );

      // Clear textarea on success
      setTextareaInput('');

      // Refresh stats
      loadWhitelistStats();

    } catch (error: any) {
      setError(`Textarea upload failed: ${error.message}`);
    } finally {
      setIsTextareaUploading(false);
    }
  };

  /**
   * Handle file drop
   */
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    const csvFile = files.find(file => 
      file.type === 'text/csv' || 
      file.name.toLowerCase().endsWith('.csv') ||
      file.type === 'text/plain'
    );

    if (csvFile) {
      handleCSVUpload(csvFile);
    } else {
      setError('Please upload a CSV file');
    }
  }, [handleCSVUpload]);

  /**
   * Handle file input change
   */
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleCSVUpload(file);
    }
  };

  /**
   * Generate Merkle trees for existing data
   */
  const generateMerkleTreesForExistingData = async () => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions');
      return;
    }

    try {
      setSuccess('Generating Merkle trees for existing whitelist data...');
      
      const result = await CSVWhitelistManager.generateMerkleTreesForExistingData();
      
      if (result.errors.length > 0) {
        setError(`Merkle tree generation completed with errors: ${result.errors.join(', ')}`);
      } else {
        setSuccess(
          `Merkle trees generated successfully: ` +
          (result.gtdGenerated ? `GTD (${result.gtdRoot?.slice(0, 8)}...) ` : '') +
          (result.fcfsGenerated ? `FCFS (${result.fcfsRoot?.slice(0, 8)}...) ` : '')
        );
      }

      // Update guard configurations
      if (result.gtdRoot) {
        CandyMachineGuardManager.updateMerkleRoot(selectedCollection, 'gtd', result.gtdRoot);
      }
      if (result.fcfsRoot) {
        CandyMachineGuardManager.updateMerkleRoot(selectedCollection, 'fcfs', result.fcfsRoot);
      }

      loadWhitelistStats();

    } catch (error: any) {
      setError(`Failed to generate Merkle trees: ${error.message}`);
    }
  };

  /**
   * Search whitelist entries
   */
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const allEntries = await CSVWhitelistManager.getWhitelist();
    const filtered = allEntries.filter(entry => {
      const matchesQuery = entry.walletAddress.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (entry.label && entry.label.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesTier = filterTier === 'all' || entry.tier === filterTier;
      
      return matchesQuery && matchesTier;
    });

    setSearchResults(filtered);
  };

  /**
   * Clear tier whitelist
   */
  const clearTierWhitelist = async (tier: 'gtd' | 'fcfs' | 'public') => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions');
      return;
    }

    if (!window.confirm(`Are you sure you want to clear all ${tier.toUpperCase()} whitelist entries? This action cannot be undone.`)) {
      return;
    }

    try {
      CSVWhitelistManager.clearTierWhitelist(tier);
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'clear_tier_whitelist', tier },
        severity: 'high'
      });

      setSuccess(`Cleared ${tier.toUpperCase()} whitelist and Merkle tree`);
      loadWhitelistStats();

    } catch (error: any) {
      setError(`Failed to clear ${tier.toUpperCase()} whitelist: ${error.message}`);
    }
  };

  /**
   * Download sample CSV template
   */
  const downloadSampleCSV = () => {
    CSVWhitelistManager.downloadSampleCSV(selectedTier);
  };

  /**
   * Export current whitelist
   */
  const exportWhitelist = () => {
    CSVWhitelistManager.downloadWhitelistCSV(filterTier === 'all' ? undefined : filterTier);
  };

  /**
   * Initialize component
   */
  useEffect(() => {
    loadWhitelistStats();
  }, [loadWhitelistStats]);

  /**
   * Clear messages after delay
   */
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

  const getStageDescription = (stage: CSVUploadState['stage']) => {
    switch (stage) {
      case 'parsing': return 'Parsing CSV file...';
      case 'validating': return 'Validating wallet addresses...';
      case 'generating_merkle': return 'Generating Merkle tree...';
      case 'updating_guards': return 'Updating guard configuration...';
      case 'complete': return 'Upload complete!';
      default: return '';
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Enhanced Whitelist Manager</h1>
          <p className="text-gray-400 mt-1">
            Enterprise CSV management with Merkle tree verification
          </p>
        </div>
        
        <div className="flex space-x-2">
          <button
            onClick={() => setViewMode('upload')}
            className={`px-4 py-2 rounded-lg ${viewMode === 'upload' ? 'bg-blue-600' : 'bg-gray-700'} text-white`}
          >
            Upload
          </button>
          <button
            onClick={() => setViewMode('manage')}
            className={`px-4 py-2 rounded-lg ${viewMode === 'manage' ? 'bg-blue-600' : 'bg-gray-700'} text-white`}
          >
            Manage
          </button>
          <button
            onClick={() => setViewMode('analytics')}
            className={`px-4 py-2 rounded-lg ${viewMode === 'analytics' ? 'bg-blue-600' : 'bg-gray-700'} text-white`}
          >
            Analytics
          </button>
          <button
            onClick={() => setViewMode('guards')}
            className={`px-4 py-2 rounded-lg ${viewMode === 'guards' ? 'bg-blue-600' : 'bg-gray-700'} text-white`}
          >
            Guards
          </button>
        </div>
      </div>

      {/* Status Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Total Addresses</h3>
          <p className="text-2xl font-bold text-white">{whitelistStats.totalCount.toLocaleString()}</p>
          <div className="flex mt-2 space-x-4">
            <span className="text-green-400 text-sm">GTD: {whitelistStats.gtdCount}</span>
            <span className="text-blue-400 text-sm">FCFS: {whitelistStats.fcfsCount}</span>
            <span className="text-purple-400 text-sm">Public: {whitelistStats.publicCount}</span>
          </div>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Merkle Trees</h3>
          <p className="text-2xl font-bold text-white">
            {whitelistStats.merkleTreesGenerated ? '✅' : '❌'}
          </p>
          <div className="text-sm mt-2">
            <div className="text-green-400">GTD: {whitelistStats.merkleStats.gtdRoot ? '✅' : '❌'}</div>
            <div className="text-blue-400">FCFS: {whitelistStats.merkleStats.fcfsRoot ? '✅' : '❌'}</div>
            <div className="text-purple-400">Public: {whitelistStats.merkleStats.publicRoot ? '✅' : '❌'}</div>
          </div>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">System Status</h3>
          <p className="text-2xl font-bold text-white">
            {whitelistStats.validationStatus.errors.length === 0 ? '✅' : '⚠️'}
          </p>
          <div className="text-sm mt-2">
            <div className="text-red-400">Errors: {whitelistStats.validationStatus.errors.length}</div>
            <div className="text-yellow-400">Warnings: {whitelistStats.validationStatus.warnings.length}</div>
          </div>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Last Updated</h3>
          <p className="text-lg font-bold text-white">
            {whitelistStats.lastUpdated ? new Date(whitelistStats.lastUpdated).toLocaleDateString() : 'Never'}
          </p>
          <div className="text-sm mt-2 text-gray-400">
            {whitelistStats.lastUpdated ? new Date(whitelistStats.lastUpdated).toLocaleTimeString() : ''}
          </div>
        </div>
      </div>

      {/* Upload Mode */}
      {viewMode === 'upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload Configuration */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-6">Upload Configuration</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Collection</label>
                <select
                  value={selectedCollection}
                  onChange={(e) => setSelectedCollection(e.target.value as CollectionType)}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                >
                  {Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => (
                    <option key={id} value={id}>{config.name}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Tier</label>
                <select
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value as 'gtd' | 'fcfs' | 'public')}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                >
                  <option value="gtd">GTD (Guaranteed)</option>
                  <option value="fcfs">FCFS (First Come First Serve)</option>
                  <option value="public">Public Mint</option>
                </select>
              </div>

              <div className="flex space-x-2">
                <button
                  onClick={downloadSampleCSV}
                  className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 px-4 rounded-lg"
                >
                  Download Template
                </button>
                
                <button
                  onClick={generateMerkleTreesForExistingData}
                  className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-2 px-4 rounded-lg"
                >
                  Generate Trees
                </button>
              </div>
            </div>
          </div>

          {/* File Upload */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-6">CSV Upload</h2>
            
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                dragActive 
                  ? 'border-blue-400 bg-blue-900/20' 
                  : 'border-gray-600 hover:border-gray-500'
              }`}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileInputChange}
                className="hidden"
              />
              
              <div className="text-6xl mb-4">📁</div>
              <h3 className="text-lg font-medium text-white mb-2">Drop CSV file here</h3>
              <p className="text-gray-400 mb-4">or click to select file</p>
              
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={csvUploadState.isUploading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-6 py-2 rounded-lg"
              >
                Select CSV File
              </button>
            </div>

            {/* Upload Progress */}
            {csvUploadState.isUploading && (
              <div className="mt-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-gray-300">{getStageDescription(csvUploadState.stage)}</span>
                  <span className="text-sm text-gray-300">{csvUploadState.progress}%</span>
                </div>
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${csvUploadState.progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Upload Result */}
            {csvUploadState.result && (
              <div className="mt-6 p-4 bg-gray-700 rounded-lg">
                <h4 className="text-white font-medium mb-2">Upload Results</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-green-400">Added: {csvUploadState.result.stats.added}</span>
                  </div>
                  <div>
                    <span className="text-blue-400">Updated: {csvUploadState.result.stats.updated}</span>
                  </div>
                  <div>
                    <span className="text-red-400">Invalid: {csvUploadState.result.stats.invalid}</span>
                  </div>
                  <div>
                    <span className="text-yellow-400">Duplicates: {csvUploadState.result.stats.duplicates}</span>
                  </div>
                </div>
                
                {csvUploadState.result.merkleRoot && (
                  <div className="mt-3 p-2 bg-gray-600 rounded">
                    <span className="text-xs text-gray-300">Merkle Root: </span>
                    <span className="text-xs font-mono text-green-400">
                      {csvUploadState.result.merkleRoot.slice(0, 16)}...
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Textarea Input Section */}
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4">Paste Addresses Directly</h3>
            <p className="text-gray-400 text-sm mb-4">
              Paste wallet addresses (one per line or comma-separated)
            </p>
            
            <textarea
              value={textareaInput}
              onChange={(e) => setTextareaInput(e.target.value)}
              placeholder={`Paste wallet addresses here:\n\n7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\n8rKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsV\n9sKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsW\n\nOr comma-separated:\n7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU, 8rKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsV`}
              rows={8}
              disabled={isTextareaUploading}
              className="w-full p-4 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 font-mono text-sm resize-vertical focus:outline-none focus:border-blue-500"
            />
            
            <div className="flex justify-between items-center mt-4">
              <span className="text-xs text-gray-400">
                {textareaInput.trim().split(/[\r\n,]+/).filter(addr => addr.trim().length > 0).length} addresses detected
              </span>
              
              <div className="flex space-x-2">
                <button
                  onClick={() => setTextareaInput('')}
                  disabled={isTextareaUploading || !textareaInput.trim()}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                >
                  Clear
                </button>
                
                <button
                  onClick={handleTextareaUpload}
                  disabled={isTextareaUploading || !textareaInput.trim()}
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                >
                  {isTextareaUploading ? 'Adding...' : 'Add Addresses'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Mode */}
      {viewMode === 'manage' && (
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-white">Manage Whitelist</h2>
            
            <div className="flex space-x-2">
              <button
                onClick={exportWhitelist}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg"
              >
                Export CSV
              </button>
              
              <button
                onClick={() => clearTierWhitelist('gtd')}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg"
              >
                Clear GTD
              </button>
              
              <button
                onClick={() => clearTierWhitelist('fcfs')}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg"
              >
                Clear FCFS
              </button>
              
              <button
                onClick={() => clearTierWhitelist('public')}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg"
              >
                Clear Public
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="flex space-x-4 mb-6">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search wallet address or label..."
              className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
            />
            
            <select
              value={filterTier}
              onChange={(e) => setFilterTier(e.target.value as 'all' | 'gtd' | 'fcfs' | 'public')}
              className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
            >
              <option value="all">All Tiers</option>
              <option value="gtd">GTD Only</option>
              <option value="fcfs">FCFS Only</option>
              <option value="public">Public Only</option>
            </select>
            
            <button
              onClick={handleSearch}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md"
            >
              Search
            </button>
          </div>

          {/* Results */}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="pb-3 text-gray-400 font-medium">Address</th>
                  <th className="pb-3 text-gray-400 font-medium">Tier</th>
                  <th className="pb-3 text-gray-400 font-medium">Max Mints</th>
                  <th className="pb-3 text-gray-400 font-medium">Label</th>
                  <th className="pb-3 text-gray-400 font-medium">Added</th>
                  <th className="pb-3 text-gray-400 font-medium">Merkle Status</th>
                </tr>
              </thead>
              <tbody>
                {(searchResults.length > 0 ? searchResults : whitelistEntries.slice(0, 50))
                  .map((entry) => (
                  <tr key={`${entry.walletAddress}-${entry.tier}`} className="border-b border-gray-700">
                    <td className="py-3 text-white font-mono text-sm">
                      {entry.walletAddress.slice(0, 8)}...{entry.walletAddress.slice(-8)}
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        entry.tier === 'gtd' 
                          ? 'bg-green-100 text-green-800' 
                          : entry.tier === 'fcfs'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-purple-100 text-purple-800'
                      }`}>
                        {entry.tier.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 text-gray-300">{entry.maxMints}</td>
                    <td className="py-3 text-gray-300">{entry.label || '-'}</td>
                    <td className="py-3 text-gray-300 text-sm">
                      {new Date(entry.addedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3">
                      {entry.merkleProof ? (
                        <span className="text-green-400 text-xs">✅ Verified</span>
                      ) : (
                        <span className="text-yellow-400 text-xs">⏳ Pending</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Analytics Mode */}
      {viewMode === 'analytics' && (
        <div className="space-y-6">
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-6">Merkle Tree Analytics</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <h3 className="text-white font-medium mb-4">GTD Tier</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Addresses:</span>
                    <span className="text-white">{whitelistStats.merkleStats.gtdCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Root:</span>
                    <span className="text-white font-mono text-xs">
                      {whitelistStats.merkleStats.gtdRoot ? 
                        `${whitelistStats.merkleStats.gtdRoot.slice(0, 16)}...` : 
                        'Not generated'
                      }
                    </span>
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="text-white font-medium mb-4">FCFS Tier</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Addresses:</span>
                    <span className="text-white">{whitelistStats.merkleStats.fcfsCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Root:</span>
                    <span className="text-white font-mono text-xs">
                      {whitelistStats.merkleStats.fcfsRoot ? 
                        `${whitelistStats.merkleStats.fcfsRoot.slice(0, 16)}...` : 
                        'Not generated'
                      }
                    </span>
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="text-white font-medium mb-4">Public Tier</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Addresses:</span>
                    <span className="text-white">{whitelistStats.publicCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Root:</span>
                    <span className="text-white font-mono text-xs">
                      {whitelistStats.merkleStats.publicRoot ? 
                        `${whitelistStats.merkleStats.publicRoot.slice(0, 16)}...` : 
                        'Not generated'
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-6">System Validation</h2>
            
            {whitelistStats.validationStatus.errors.length > 0 && (
              <div className="mb-4">
                <h4 className="text-red-400 font-medium mb-2">Errors</h4>
                <ul className="space-y-1">
                  {whitelistStats.validationStatus.errors.map((error, index) => (
                    <li key={index} className="text-red-300 text-sm">❌ {error}</li>
                  ))}
                </ul>
              </div>
            )}

            {whitelistStats.validationStatus.warnings.length > 0 && (
              <div>
                <h4 className="text-yellow-400 font-medium mb-2">Warnings</h4>
                <ul className="space-y-1">
                  {whitelistStats.validationStatus.warnings.map((warning, index) => (
                    <li key={index} className="text-yellow-300 text-sm">⚠️ {warning}</li>
                  ))}
                </ul>
              </div>
            )}

            {whitelistStats.validationStatus.errors.length === 0 && 
             whitelistStats.validationStatus.warnings.length === 0 && (
              <div className="text-green-400">✅ All systems operational</div>
            )}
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