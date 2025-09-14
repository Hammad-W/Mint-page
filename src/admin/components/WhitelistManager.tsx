// admin/components/WhitelistManager.tsx - Comprehensive Enterprise Whitelist Management
import React, { useState, useEffect, useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../../config/candy-machines';
import WhitelistService from '../../services/whitelistService';
import { apiClient } from '../../services/apiClient';

interface WhitelistEntry {
  id: string;
  address: string;
  tier: 'gtd' | 'fcfs' | 'public';
  collection: CollectionType;
  maxMints: number;
  addedAt: number;
  addedBy: string;
  isValid: boolean;
  notes?: string;
  // Enhanced features
  email?: string;
  discordId?: string;
  twitterHandle?: string;
  referralCode?: string;
  referredBy?: string;
  mintedCount: number;
  lastMintAt?: number;
  totalSpent: number;
  vipStatus: 'none' | 'bronze' | 'silver' | 'gold' | 'diamond';
  tags: string[];
  isBlacklisted: boolean;
  blacklistReason?: string;
  priority: number; // 1-10, higher = more priority
}

interface WhitelistStats {
  total: number;
  gtd: number;
  fcfs: number;
  public: number;
  invalid: number;
  // Enhanced stats
  vipMembers: number;
  blacklisted: number;
  totalRevenue: number;
  avgMintedPerUser: number;
  topSpenders: WhitelistEntry[];
  recentActivity: WhitelistEntry[];
}

interface PhaseConfig {
  name: string;
  startTime: Date | null;
  endTime: Date | null;
  maxMints: number;
  discount: number;
  isActive: boolean;
}

interface PhaseConfigUpdate {
  name?: string;
  startTime?: Date | null;
  endTime?: Date | null;
  maxMints?: number;
  discount?: number;
  isActive?: boolean;
}

interface WhitelistImportResult {
  success: number;
  failed: number;
  duplicates: number;
  errors: string[];
  imported: WhitelistEntry[];
}

interface WhitelistFilter {
  tier?: 'gtd' | 'fcfs' | 'public' | 'all';
  collection?: CollectionType | 'all';
  vipStatus?: 'none' | 'bronze' | 'silver' | 'gold' | 'diamond' | 'all';
  isBlacklisted?: boolean;
  hasEmail?: boolean;
  hasDiscord?: boolean;
  minMints?: number;
  maxMints?: number;
  minSpent?: number;
  maxSpent?: number;
  dateRange?: {
    start: Date;
    end: Date;
  };
  searchQuery?: string;
  tags?: string[];
}

export const WhitelistManager: React.FC = () => {
  const { adminWallet, checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [whitelistEntries, setWhitelistEntries] = useState<WhitelistEntry[]>([]);
  const [whitelistStats, setWhitelistStats] = useState<WhitelistStats>({
    total: 0, gtd: 0, fcfs: 0, public: 0, invalid: 0,
    vipMembers: 0, blacklisted: 0, totalRevenue: 0, avgMintedPerUser: 0,
    topSpenders: [], recentActivity: []
  });
  
  const [selectedCollection, setSelectedCollection] = useState<CollectionType>('common');
  const [selectedTier, setSelectedTier] = useState<'gtd' | 'fcfs' | 'public'>('gtd');
  const [maxMintsPerWallet, setMaxMintsPerWallet] = useState<number>(3);
  
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvContent, setCsvContent] = useState<string>('');
  const [csvPreview, setCsvPreview] = useState<string[]>([]);
  const [directInput, setDirectInput] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const [searchAddress, setSearchAddress] = useState<string>('');
  const [searchResults, setSearchResults] = useState<WhitelistEntry[]>([]);
  
  const [bulkAction, setBulkAction] = useState<'none' | 'delete' | 'update_tier' | 'update_mints' | 'update_vip' | 'blacklist'>('none');
  const [selectedEntries, setSelectedEntries] = useState<Set<string>>(new Set());
  
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState<boolean>(false);

  // Enhanced filtering and management
  const [activeFilter, setActiveFilter] = useState<WhitelistFilter>({});
  const [viewMode, setViewMode] = useState<'list' | 'analytics' | 'import' | 'export'>('list');
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WhitelistEntry | null>(null);
  const [importResult, setImportResult] = useState<WhitelistImportResult | null>(null);
  
  // VIP and referral system
  const [availableTags, setAvailableTags] = useState<string[]>([
    'early_supporter', 'discord_member', 'twitter_follower', 'influencer', 
    'high_value', 'loyalty_member', 'ambassador', 'beta_tester'
  ]);
  const [newTag, setNewTag] = useState<string>('');

  const [phases, setPhases] = useState<Record<string, PhaseConfig>>({
    gtd: {
      name: 'Guaranteed (GTD)',
      startTime: null,
      endTime: null,
      maxMints: 3,
      discount: 10,
      isActive: false
    },
    fcfs: {
      name: 'First Come First Serve',
      startTime: null,
      endTime: null,
      maxMints: 3,
      discount: 10,
      isActive: false
    },
    public: {
      name: 'Public Mint',
      startTime: null,
      endTime: null,
      maxMints: 3,
      discount: 0,
      isActive: false
    }
  });

  // Load whitelist data from API
  const loadWhitelistData = useCallback(async () => {
    setIsLoadingStats(true);
    setError(null);
    
    try {
      // Fetch whitelist statistics from backend API
      const statsResponse = await WhitelistService.getWhitelistStats();
      
      if (!statsResponse.success) {
        throw new Error(statsResponse.error || 'Failed to load whitelist statistics');
      }
      
      const apiStats = statsResponse.data!;
      
      // Transform API response to match existing UI interface
      const transformedStats: WhitelistStats = {
        total: apiStats.total_entries,
        gtd: apiStats.by_phase?.gtd || 0,
        fcfs: apiStats.by_phase?.fcfs || 0,
        public: apiStats.by_phase?.public || 0,
        invalid: 0, // Not provided by backend, would need separate call
        // Enhanced stats - these would need additional API endpoints to implement fully
        vipMembers: 0,
        blacklisted: 0,
        totalRevenue: 0,
        avgMintedPerUser: 0,
        topSpenders: [],
        recentActivity: []
      };
      
      setWhitelistStats(transformedStats);
      
      // Also load recent entries for the current collection/tier
      const entriesResponse = await WhitelistService.getWhitelistEntries(
        selectedCollection,
        selectedTier,
        50, // Load first 50 entries
        0,  // Start from beginning
        '' // No search filter
      );
      
      if (entriesResponse.success && entriesResponse.data) {
        const apiEntries = entriesResponse.data.entries.map(entry => ({
          id: entry.id || `${entry.wallet_address}_${entry.collection_id}_${entry.phase_type}`,
          address: entry.wallet_address,
          tier: entry.phase_type,
          collection: entry.collection_id as CollectionType,
          maxMints: entry.max_mints,
          addedAt: new Date(entry.added_at).getTime(),
          addedBy: entry.added_by,
          isValid: entry.is_active,
          notes: entry.metadata?.label || '',
          mintedCount: 0,
          totalSpent: 0,
          vipStatus: 'none' as const,
          tags: [],
          isBlacklisted: false,
          priority: 5
        }));
        
        setWhitelistEntries(apiEntries);
        console.log(`✅ Loaded ${apiEntries.length} whitelist entries from API`);
      }
      
      console.log('✅ Whitelist stats loaded from API:', transformedStats);
      
    } catch (error: any) {
      console.error('❌ Error loading whitelist data from API:', error);
      setError(`Failed to load whitelist data: ${error.message}`);
      
      // Fallback to show zero stats rather than breaking UI
      setWhitelistStats({
        total: 0, gtd: 0, fcfs: 0, public: 0, invalid: 0,
        vipMembers: 0, blacklisted: 0, totalRevenue: 0, avgMintedPerUser: 0,
        topSpenders: [], recentActivity: []
      });
      setWhitelistEntries([]);
    } finally {
      setIsLoadingStats(false);
    }
  }, [selectedCollection, selectedTier]);

  // Load phase configurations
  const loadPhaseConfig = useCallback(() => {
    try {
      const savedPhases = localStorage.getItem('vntg_phases');
      if (savedPhases) {
        const phaseData = JSON.parse(savedPhases);
        // Convert date strings back to Date objects
        Object.keys(phaseData).forEach(phase => {
          if (phaseData[phase].startTime) {
            phaseData[phase].startTime = new Date(phaseData[phase].startTime);
          }
          if (phaseData[phase].endTime) {
            phaseData[phase].endTime = new Date(phaseData[phase].endTime);
          }
        });
        setPhases(phaseData);
      }
    } catch (error) {
      console.error('Error loading phase config:', error);
    }
  }, []);

  // Data refresh helper - replaces localStorage saving
  const refreshWhitelistData = async () => {
    console.log('🔄 Refreshing whitelist data from API...');
    await loadWhitelistData();
  };

  // Add single wallet to whitelist using API
  const handleAddSingleWallet = async (walletAddress: string, tier: 'gtd' | 'fcfs' | 'public' = 'gtd', maxMints: number = 3, label: string = '') => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    if (!WhitelistService.isValidWalletAddress(walletAddress)) {
      setError('Invalid wallet address format');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const response = await WhitelistService.addToWhitelist(
        walletAddress,
        selectedCollection,
        tier,
        maxMints,
        label || 'Manual add'
      );

      if (!response.success) {
        throw new Error(response.error || 'Failed to add wallet to whitelist');
      }

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: { 
          action: 'whitelist_add_single', 
          address: walletAddress,
          collection: selectedCollection,
          tier,
          maxMints
        },
        severity: 'low'
      });

      setSuccess(`✅ Added ${walletAddress.slice(0, 8)}... to ${tier.toUpperCase()} whitelist`);

      // Refresh data from API
      await loadWhitelistData();

    } catch (error: any) {
      console.error('❌ Add Wallet Error:', error);
      setError(`Failed to add wallet: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Save phase configurations
  const savePhaseConfig = (phaseConfig: Record<string, PhaseConfig>) => {
    localStorage.setItem('vntg_phases', JSON.stringify(phaseConfig));
  };

  // Validate Solana address
  const isValidSolanaAddress = (address: string): boolean => {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  };

  // Parse CSV content
  const parseCsvContent = (csv: string): string[] => {
    const lines = csv.trim().split('\n');
    const addresses: string[] = [];
    
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed) {
        // Handle CSV with headers or multiple columns - extract wallet addresses
        const columns = trimmed.split(',').map(col => col.trim().replace(/"/g, ''));
        
        // Look for Solana address pattern in any column
        const solanaAddress = columns.find(col => {
          return col.length >= 32 && col.length <= 44 && /^[1-9A-HJ-NP-Za-km-z]+$/.test(col);
        });
        
        if (solanaAddress && isValidSolanaAddress(solanaAddress)) {
          addresses.push(solanaAddress);
        }
      }
    });
    
    return addresses;
  };

  // Handle CSV file selection and preview
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setCsvFile(null);
      setCsvContent('');
      setCsvPreview([]);
      return;
    }

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setError('Please select a CSV file (.csv extension required)');
      setCsvFile(null);
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setError('File too large. Maximum size: 10MB');
      setCsvFile(null);
      return;
    }

    setCsvFile(file);
    setError(null);

    try {
      // Read file content for preview
      const content = await readFileAsText(file);
      setCsvContent(content);

      // Generate preview
      const addresses = parseCsvContent(content);
      setCsvPreview(addresses.slice(0, 10)); // Show first 10 for preview
      setSuccess(`📁 File loaded: ${file.name} (${(file.size / 1024).toFixed(1)} KB) - Found ${addresses.length} addresses`);
    } catch (error: any) {
      setError(`Error reading file: ${error.message}`);
      setCsvFile(null);
      setCsvPreview([]);
    }
  };

  // Helper function to read file as text
  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  };

  // Upload CSV file directly to backend API
  const handleCsvUpload = async () => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    if (!csvFile) {
      setError('Please select a CSV file to upload');
      return;
    }

    if (csvPreview.length === 0) {
      setError('No valid addresses found in the selected file');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      console.log('🚀 Uploading CSV file to backend:', csvFile.name);

      // Upload file directly to backend API
      const response = await WhitelistService.uploadCSV(
        csvFile,
        selectedCollection,
        selectedTier,
        false // Don't overwrite existing by default
      );

      if (!response.success) {
        throw new Error(response.message || 'CSV upload failed');
      }

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'whitelist_csv_file_upload',
          fileName: csvFile.name,
          fileSize: csvFile.size,
          collection: selectedCollection,
          tier: selectedTier,
          ...response.data.results
        },
        severity: 'medium'
      });

      // Show detailed success message with backend response
      const { results, processing_summary } = response.data;
      setSuccess(
        `✅ CSV Upload Completed Successfully!\n` +
        `📊 Results: Added ${results.added}, Updated ${results.updated}, Failed ${results.failed}\n` +
        `📈 Success Rate: ${results.success_rate}\n` +
        `📋 Processed ${processing_summary.valid_entries} valid entries from ${processing_summary.total_rows} total rows`
      );

      // Display validation errors if any
      if (response.data.validation_errors && response.data.validation_errors.length > 0) {
        const errorSummary = response.data.validation_errors.slice(0, 3).map((err: any) => 
          `Row ${err.row}: ${err.error}`
        ).join('; ');
        setError(`⚠️ Some entries had validation errors: ${errorSummary}${response.data.validation_errors.length > 3 ? '...' : ''}`);
      }

      // Display processing errors if any
      if (response.data.errors && response.data.errors.length > 0) {
        const processingErrors = response.data.errors.slice(0, 3).map((err: any) => 
          `${err.wallet}: ${err.error}`
        ).join('; ');
        console.warn('Processing errors:', response.data.errors);
        if (!response.data.validation_errors || response.data.validation_errors.length === 0) {
          setError(`⚠️ Some entries failed to process: ${processingErrors}${response.data.errors.length > 3 ? '...' : ''}`);
        }
      }

      // Clear file input and preview
      clearFileInput();

      // Refresh data from API
      await loadWhitelistData();

    } catch (error: any) {
      console.error('❌ CSV Upload Error:', error);
      setError(`Upload failed: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Clear file input and reset state
  const clearFileInput = () => {
    setCsvFile(null);
    setCsvContent('');
    setCsvPreview([]);
    
    // Clear the file input element
    const fileInput = document.getElementById('csv-file-input') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  // Handle export functionality
  const handleExport = async (collection: CollectionType, phase: 'gtd' | 'fcfs' | 'public') => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist export');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      console.log('🚀 Exporting whitelist:', { collection, phase });

      // Call the export API
      const response = await WhitelistService.exportWhitelist(collection, phase);

      if (!response.success) {
        throw new Error(response.error || 'Export failed');
      }

      if (response.csvContent && response.filename) {
        // Trigger download
        WhitelistService.downloadCSVFile(response.csvContent, response.filename);
        
        // Log security event
        logSecurityEvent({
          type: 'admin_action',
          details: {
            action: 'whitelist_export',
            collection,
            phase,
            filename: response.filename,
            dataSize: response.csvContent.length
          },
          severity: 'low'
        });

        setSuccess(`✅ Successfully exported ${phase.toUpperCase()} whitelist for ${collection} collection!`);
      } else {
        throw new Error('Export response missing content or filename');
      }

    } catch (error: any) {
      console.error('❌ Export Error:', error);
      setError(`Export failed: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Enhanced template download with loading state and better error handling
  const handleTemplateDownload = async () => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for template download');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      console.log('🚀 Downloading whitelist template...');
      
      const response = await WhitelistService.downloadTemplate();
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to download template');
      }

      if (response.csvContent && response.filename) {
        // Trigger browser download
        WhitelistService.downloadCSVFile(response.csvContent, response.filename);
        
        // Log security event
        logSecurityEvent({
          type: 'admin_action',
          details: {
            action: 'whitelist_template_download',
            filename: response.filename,
            templateSize: response.csvContent.length
          },
          severity: 'low'
        });

        setSuccess(`✅ Template downloaded successfully: ${response.filename}`);
      } else {
        throw new Error('Template response missing content or filename');
      }

    } catch (error: any) {
      console.error('❌ Template Download Error:', error);
      setError(`Template download failed: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle direct paste input (1-50 wallets)
  const handleDirectAdd = async () => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    if (!directInput.trim()) {
      setError('Please enter wallet addresses');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Parse comma-separated or line-separated addresses
      const addresses = directInput
        .split(/[,\n\r]+/)
        .map(addr => addr.trim())
        .filter(addr => addr.length > 0);

      if (addresses.length === 0) {
        setError('No valid addresses found');
        setIsProcessing(false);
        return;
      }

      // Validate limit for direct paste
      if (addresses.length > 1000) {
        setError('Direct paste limited to 1000 addresses. Use CSV upload for bulk operations (1000+ addresses).');
        setIsProcessing(false);
        return;
      }

      // Validate each address
      const validAddresses: string[] = [];
      const invalidAddresses: string[] = [];

      addresses.forEach(addr => {
        if (WhitelistService.isValidWalletAddress(addr)) {
          validAddresses.push(addr);
        } else {
          invalidAddresses.push(addr);
        }
      });

      if (validAddresses.length === 0) {
        setError('No valid Solana wallet addresses found');
        setIsProcessing(false);
        return;
      }

      if (invalidAddresses.length > 0) {
        console.warn('Invalid addresses found:', invalidAddresses);
      }

      // Use the new addWallets batch method
      const response = await WhitelistService.addWallets(
        validAddresses,
        selectedCollection,
        selectedTier,
        maxMintsPerWallet
      );

      if (!response.success) {
        throw new Error(response.error || 'Failed to add addresses');
      }

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'whitelist_direct_add',
          collection: selectedCollection,
          tier: selectedTier,
          added: validAddresses.length,
          invalid: invalidAddresses.length
        },
        severity: 'low'
      });

      // Show success message
      setSuccess(
        `✅ Successfully added ${validAddresses.length} addresses to ${selectedTier.toUpperCase()} whitelist!` +
        (invalidAddresses.length > 0 ? ` (${invalidAddresses.length} invalid addresses skipped)` : '')
      );

      // Clear input and refresh data
      setDirectInput('');
      await loadWhitelistData();

    } catch (error: any) {
      console.error('❌ Direct Add Error:', error);
      setError(`Failed to add addresses: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Search whitelist using API
  const handleSearch = async () => {
    if (!searchAddress.trim()) {
      setSearchResults([]);
      return;
    }

    setIsLoadingStats(true);
    setError(null);

    try {
      // Check wallet status via API
      const response = await WhitelistService.checkWalletStatus(searchAddress, selectedCollection);

      if (response.success && response.data.whitelist_entry) {
        // Convert API response to UI format
        const entry = response.data.whitelist_entry;
        const uiEntry: WhitelistEntry = {
          id: entry.id,
          address: entry.wallet_address,
          tier: entry.phase_type,
          collection: entry.collection_id as CollectionType,
          maxMints: entry.max_mints,
          addedAt: new Date(entry.added_at).getTime(),
          addedBy: entry.added_by,
          isValid: entry.is_active,
          notes: entry.metadata?.label || '',
          mintedCount: 0, // Would need additional API call
          totalSpent: 0, // Would need additional API call
          vipStatus: 'none' as const,
          tags: [],
          isBlacklisted: false,
          priority: 5
        };

        setSearchResults([uiEntry]);
        setSuccess(`Found wallet in ${entry.phase_type.toUpperCase()} whitelist`);
      } else {
        setSearchResults([]);
        setSuccess(`Wallet ${searchAddress.slice(0, 8)}... not found in ${selectedCollection} whitelist`);
      }

    } catch (error: any) {
      console.error('❌ Search Error:', error);
      setError(`Search failed: ${error.message}`);
      setSearchResults([]);
    } finally {
      setIsLoadingStats(false);
    }
  };

  // Remove from whitelist using API
  const handleRemoveEntry = async (address: string) => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Remove from API
      const response = await WhitelistService.removeFromWhitelist(address, selectedCollection);

      if (!response.success) {
        throw new Error(response.error || 'Failed to remove wallet from whitelist');
      }

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'whitelist_remove_api', address, collection: selectedCollection },
        severity: 'low'
      });

      setSuccess(`✅ Removed ${address.slice(0, 8)}... from whitelist`);

      // Refresh data from API
      await loadWhitelistData();

    } catch (error: any) {
      console.error('❌ Remove Entry Error:', error);
      setError(`Failed to remove wallet: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Bulk actions using API
  const handleBulkAction = async () => {
    if (!checkPermission('manage', 'whitelist')) {
      setError('Insufficient permissions for whitelist management');
      return;
    }

    if (selectedEntries.size === 0) {
      setError('No entries selected');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const selectedAddresses = Array.from(selectedEntries);
      let successCount = 0;
      let failCount = 0;
      const errors: string[] = [];

      switch (bulkAction) {
        case 'delete':
          // Remove each selected wallet via API
          for (const address of selectedAddresses) {
            try {
              const response = await WhitelistService.removeFromWhitelist(address, selectedCollection);
              if (response.success) {
                successCount++;
              } else {
                failCount++;
                errors.push(`${address}: ${response.error || 'Unknown error'}`);
              }
            } catch (error: any) {
              failCount++;
              errors.push(`${address}: ${error.message}`);
            }
          }
          break;

        case 'update_tier':
        case 'update_mints':
          // For updates, we need to first remove then add entries with updated values
          for (const address of selectedAddresses) {
            try {
              // Remove old entry
              await WhitelistService.removeFromWhitelist(address, selectedCollection);
              
              // Add with new values
              const response = await WhitelistService.addToWhitelist(
                address,
                selectedCollection,
                bulkAction === 'update_tier' ? selectedTier : 
                  whitelistEntries.find(e => e.address === address)?.tier || 'gtd',
                bulkAction === 'update_mints' ? maxMintsPerWallet :
                  whitelistEntries.find(e => e.address === address)?.maxMints || 1,
                `Bulk ${bulkAction === 'update_tier' ? 'tier' : 'mints'} update`
              );
              
              if (response.success) {
                successCount++;
              } else {
                failCount++;
                errors.push(`${address}: ${response.error || 'Update failed'}`);
              }
            } catch (error: any) {
              failCount++;
              errors.push(`${address}: ${error.message}`);
            }
          }
          break;

        default:
          throw new Error(`Unsupported bulk action: ${bulkAction}`);
      }

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: { 
          action: `whitelist_bulk_${bulkAction}_api`, 
          count: selectedEntries.size,
          success: successCount,
          failed: failCount,
          collection: selectedCollection
        },
        severity: 'medium'
      });

      // Show results
      if (successCount > 0 && failCount === 0) {
        setSuccess(`✅ Bulk action completed successfully! ${successCount} entries processed.`);
      } else if (successCount > 0 && failCount > 0) {
        setSuccess(`⚠️ Bulk action partially completed. Success: ${successCount}, Failed: ${failCount}`);
        if (errors.length > 0) {
          setError(`Some operations failed: ${errors.slice(0, 3).join(', ')}${errors.length > 3 ? '...' : ''}`);
        }
      } else {
        throw new Error(`Bulk action failed. Errors: ${errors.join(', ')}`);
      }

      // Reset selections and refresh data
      setSelectedEntries(new Set());
      setBulkAction('none');
      await loadWhitelistData();

    } catch (error: any) {
      console.error('❌ Bulk Action Error:', error);
      setError(`Bulk action failed: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Update phase configuration
  const updatePhaseConfig = (phaseKey: string, updates: PhaseConfigUpdate) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for phase configuration');
      return;
    }

    const updatedPhases: Record<string, PhaseConfig> = {
      ...phases,
      [phaseKey]: { ...phases[phaseKey], ...updates } as PhaseConfig
    };

    setPhases(updatedPhases);
    savePhaseConfig(updatedPhases);

    logSecurityEvent({
      type: 'admin_action',
      details: { action: 'phase_config_update', phase: phaseKey, updates },
      severity: 'medium'
    });
  };

  // Initialize component
  useEffect(() => {
    // TEMPORARY: Set admin token for testing
    // In production, this should come from proper authentication
    apiClient.setTokenDirect('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYWRtaW4iLCJ0eXBlIjoiYWRtaW4iLCJpYXQiOjE3NTcwNzMzNjIsImV4cCI6MTc1NzY3ODE2Mn0.4PhfP0uvwvXTlkbApx-lXAseEv0p53Lvrib3ua8NDfc');
    
    loadWhitelistData();
    loadPhaseConfig();
  }, [loadWhitelistData]);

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

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Whitelist Management</h1>
          <p className="text-gray-400 mt-1">
            Manage GTD/FCFS whitelist and phase configurations
          </p>
        </div>
      </div>

      {/* Whitelist Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-gray-800 rounded-lg p-4 relative">
          <h3 className="text-gray-400 text-sm font-medium">Total Addresses</h3>
          {isLoadingStats ? (
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <p className="text-sm text-gray-400">Loading...</p>
            </div>
          ) : (
            <p className="text-2xl font-bold text-white">{whitelistStats.total.toLocaleString()}</p>
          )}
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">GTD Tier</h3>
          {isLoadingStats ? (
            <div className="animate-pulse h-8 bg-gray-600 rounded"></div>
          ) : (
            <p className="text-2xl font-bold text-green-400">{whitelistStats.gtd.toLocaleString()}</p>
          )}
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">FCFS Tier</h3>
          {isLoadingStats ? (
            <div className="animate-pulse h-8 bg-gray-600 rounded"></div>
          ) : (
            <p className="text-2xl font-bold text-blue-400">{whitelistStats.fcfs.toLocaleString()}</p>
          )}
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Public Tier</h3>
          {isLoadingStats ? (
            <div className="animate-pulse h-8 bg-gray-600 rounded"></div>
          ) : (
            <p className="text-2xl font-bold text-purple-400">{whitelistStats.public.toLocaleString()}</p>
          )}
        </div>
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-gray-400 text-sm font-medium">Invalid</h3>
          {isLoadingStats ? (
            <div className="animate-pulse h-8 bg-gray-600 rounded"></div>
          ) : (
            <p className="text-2xl font-bold text-red-400">{whitelistStats.invalid.toLocaleString()}</p>
          )}
        </div>
      </div>

      {/* Phase Configuration */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Phase Configuration</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Object.entries(phases).map(([phaseKey, phase]) => (
            <div key={phaseKey} className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white font-semibold">{phase.name}</h3>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={phase.isActive}
                    onChange={(e) => updatePhaseConfig(phaseKey, { isActive: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-300">Active</span>
                </label>
              </div>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Max Mints</label>
                  <input
                    type="number"
                    min="1"
                    value={phase.maxMints}
                    onChange={(e) => updatePhaseConfig(phaseKey, { maxMints: parseInt(e.target.value) })}
                    className="w-full px-2 py-1 bg-gray-600 border border-gray-500 rounded text-white text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={phase.discount}
                    onChange={(e) => updatePhaseConfig(phaseKey, { discount: parseInt(e.target.value) })}
                    className="w-full px-2 py-1 bg-gray-600 border border-gray-500 rounded text-white text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Start Time</label>
                  <input
                    type="datetime-local"
                    value={phase.startTime ? phase.startTime.toISOString().slice(0, -8) : ''}
                    onChange={(e) => updatePhaseConfig(phaseKey, { 
                      startTime: e.target.value ? new Date(e.target.value) : null 
                    })}
                    className="w-full px-2 py-1 bg-gray-600 border border-gray-500 rounded text-white text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-xs text-gray-400 mb-1">End Time</label>
                  <input
                    type="datetime-local"
                    value={phase.endTime ? phase.endTime.toISOString().slice(0, -8) : ''}
                    onChange={(e) => updatePhaseConfig(phaseKey, { 
                      endTime: e.target.value ? new Date(e.target.value) : null 
                    })}
                    className="w-full px-2 py-1 bg-gray-600 border border-gray-500 rounded text-white text-sm"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CSV Upload */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Bulk Whitelist Upload</h2>
          <div className="flex space-x-3">
            <div className="relative group">
              <button
                onClick={handleTemplateDownload}
                disabled={isProcessing}
                className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
              >
                {isProcessing ? (
                  <>
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2"></div>
                    Downloading...
                  </>
                ) : (
                  <>
                    <span className="mr-2">📥</span>
                    Download Template
                  </>
                )}
              </button>
              
              {/* Tooltip */}
              <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white text-xs rounded-lg p-3 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none w-80 z-10">
                <div className="font-semibold mb-2">📋 CSV Template Format:</div>
                <div className="space-y-1 text-left">
                  <div><strong>Headers:</strong> wallet_address, collection_id, phase_type, max_mints, label</div>
                  <div><strong>Example:</strong></div>
                  <div className="font-mono text-xs bg-gray-800 p-1 rounded mt-1">
                    7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU,common,gtd,3,VIP Member
                  </div>
                  <div className="mt-2">
                    <strong>Valid Values:</strong>
                    <ul className="list-disc list-inside text-xs mt-1">
                      <li><strong>collection_id:</strong> common, rare, epic, legendary</li>
                      <li><strong>phase_type:</strong> gtd, fcfs, public</li>
                      <li><strong>max_mints:</strong> 1-3 (number, default: 3)</li>
                      <li><strong>label:</strong> Optional description</li>
                    </ul>
                  </div>
                </div>
                <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Direct Paste Section (Left Side) */}
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4 border-l-4 border-blue-500">
              <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
                <span className="mr-2">📝</span>
                Quick Add (1-1000 wallets)
              </h3>
              <p className="text-sm text-gray-400 mb-3">
                Perfect for adding batches of wallets quickly. Paste addresses below, separated by commas or new lines.
              </p>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Wallet Addresses
                  </label>
                  <textarea
                    value={directInput}
                    onChange={(e) => setDirectInput(e.target.value)}
                    placeholder="Paste wallet addresses here...&#10;7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU,&#10;8rKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsV,&#10;9sKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsW"
                    rows={6}
                    className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded-md text-white font-mono text-sm resize-vertical"
                  />
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-xs text-gray-500">
                      {directInput ? `${directInput.split(/[,\n\r]+/).filter(a => a.trim()).length} addresses` : 'Max 1000 addresses'}
                    </span>
                    {directInput.split(/[,\n\r]+/).filter(a => a.trim()).length > 1000 && (
                      <span className="text-xs text-red-400">⚠️ Limit exceeded - use CSV upload</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Phase</label>
                    <select
                      value={selectedTier}
                      onChange={(e) => setSelectedTier(e.target.value as 'gtd' | 'fcfs' | 'public')}
                      className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded-md text-white text-sm"
                    >
                      <option value="gtd">GTD (Guaranteed)</option>
                      <option value="fcfs">FCFS</option>
                      <option value="public">Public</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Max Mints</label>
                    <input
                      type="number"
                      min="1"
                      max="3"
                      value={maxMintsPerWallet}
                      onChange={(e) => setMaxMintsPerWallet(parseInt(e.target.value) || 3)}
                      className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded-md text-white text-sm"
                    />
                  </div>
                </div>

                <button
                  onClick={handleDirectAdd}
                  disabled={isProcessing || !directInput.trim() || directInput.split(/[,\n\r]+/).filter(a => a.trim()).length > 1000}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center"
                >
                  {isProcessing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Adding...
                    </>
                  ) : (
                    <>
                      <span className="mr-2">➕</span>
                      Add Addresses
                    </>
                  )}
                </button>

                <div className="text-xs text-gray-500 bg-gray-800 p-2 rounded">
                  <strong>💡 Quick Add Tips:</strong>
                  <ul className="mt-1 space-y-1">
                    <li>• Separate addresses with commas or new lines</li>
                    <li>• Automatically validates Solana address format</li>
                    <li>• Invalid addresses are skipped with warning</li>
                    <li>• Use CSV upload for 1000+ addresses (<strong>download template</strong> above)</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* CSV Upload Section (Right Side) */}
          <div className="space-y-4">
            <div className="bg-gray-700 rounded-lg p-4 border-l-4 border-purple-500">
              <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
                <span className="mr-2">📁</span>
                Bulk Upload (1000+ wallets)
              </h3>
              <p className="text-sm text-gray-400 mb-3">
                For large whitelist imports. Upload a CSV file with your wallet addresses.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Select CSV File
                  </label>
                  <div className="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center bg-gray-800">
                    <input
                      id="csv-file-input"
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    
                    {csvFile ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-center space-x-2">
                          <span className="text-green-400">📄</span>
                          <span className="text-white font-medium">{csvFile.name}</span>
                          <span className="text-gray-400">({(csvFile.size / 1024).toFixed(1)} KB)</span>
                        </div>
                        <div className="text-sm text-gray-300">
                          {csvPreview.length > 0 ? `${csvPreview.length} addresses found` : 'Processing...'}
                        </div>
                        <button
                          onClick={() => document.getElementById('csv-file-input')?.click()}
                          className="text-blue-400 hover:text-blue-300 text-sm underline"
                        >
                          Choose Different File
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="text-gray-400 mb-2">
                          <span className="text-4xl">📎</span>
                        </div>
                        <button
                          onClick={() => document.getElementById('csv-file-input')?.click()}
                          className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-md transition-colors"
                        >
                          Select CSV File
                        </button>
                        <p className="text-xs text-gray-500">
                          Max 10MB • Supports: CSV with headers or simple address lists
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex space-x-3">
                  <button
                    onClick={clearFileInput}
                    disabled={!csvFile}
                    className="flex-1 bg-gray-600 hover:bg-gray-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-medium py-2 px-3 rounded-lg transition-colors text-sm"
                  >
                    Clear File
                  </button>
                  
                  <button
                    onClick={handleCsvUpload}
                    disabled={isProcessing || !csvFile || csvPreview.length === 0}
                    className="flex-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center"
                  >
                    {isProcessing ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Uploading...
                      </>
                    ) : csvFile ? (
                      <>
                        <span className="mr-2">🚀</span>
                        Upload {csvPreview.length} Addresses
                      </>
                    ) : (
                      <>
                        <span className="mr-2">📁</span>
                        Select File to Upload
                      </>
                    )}
                  </button>
                </div>

                <div className="text-xs text-gray-500 bg-gray-800 p-2 rounded">
                  <strong>📁 CSV Upload Tips:</strong>
                  <ul className="mt-1 space-y-1">
                    <li>• <strong>Use template above</strong> for proper CSV format with headers</li>
                    <li>• Upload files with 1000+ addresses for bulk operations</li>
                    <li>• Supports CSV headers or plain address lists</li>
                    <li>• Phase and collection settings apply to all addresses</li>
                    <li>• File size limit: 10MB (≈ 10,000+ addresses)</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Shared Collection and Settings Bar */}
        <div className="mt-6 bg-gray-800 rounded-lg p-4 border border-gray-600">
          <h4 className="text-sm font-medium text-gray-300 mb-3">Shared Settings (applies to both methods above)</h4>
          <div className="grid grid-cols-3 gap-4">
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
              <label className="block text-sm font-medium text-gray-300 mb-2">Default Phase</label>
              <select
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value as 'gtd' | 'fcfs' | 'public')}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
              >
                <option value="gtd">GTD (Guaranteed)</option>
                <option value="fcfs">FCFS (First Come First Serve)</option>
                <option value="public">Public</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Max Mints Per Wallet</label>
              <input
                type="number"
                min="1"
                max="3"
                value={maxMintsPerWallet}
                onChange={(e) => setMaxMintsPerWallet(parseInt(e.target.value) || 3)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
              />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            These settings apply to both Quick Add and CSV Upload operations
          </p>
        </div>
      </div>

      {/* Preview Section - Only show when there are items to preview */}
      {(csvPreview.length > 0 || directInput.trim()) && (
        <div className="bg-gray-800 rounded-lg p-6 mt-6">
          <h3 className="text-xl font-bold text-white mb-4">
            Preview 
            {csvPreview.length > 0 && ` - CSV (${csvPreview.length} addresses)`}
            {directInput.trim() && !csvPreview.length && ` - Direct Input (${directInput.split(/[,\n\r]+/).filter(a => a.trim()).length} addresses)`}
          </h3>
          
          <div className="bg-gray-700 rounded-md p-4 h-64 overflow-y-auto">
            {csvPreview.length > 0 ? (
              // CSV Preview
              csvPreview.map((address, index) => (
                <div key={index} className="text-gray-300 font-mono text-sm mb-1 flex items-center">
                  <span className="w-12 text-gray-500">{index + 1}.</span>
                  <span className="mr-2">📝</span>
                  <span>{address}</span>
                </div>
              ))
            ) : directInput.trim() ? (
              // Direct Input Preview
              directInput
                .split(/[,\n\r]+/)
                .map(addr => addr.trim())
                .filter(addr => addr.length > 0)
                .slice(0, 10) // Show first 10 for preview
                .map((address, index) => (
                  <div key={index} className="text-gray-300 font-mono text-sm mb-1 flex items-center">
                    <span className="w-12 text-gray-500">{index + 1}.</span>
                    <span className="mr-2">
                      {WhitelistService.isValidWalletAddress(address) ? '✅' : '❌'}
                    </span>
                    <span className={WhitelistService.isValidWalletAddress(address) ? 'text-green-400' : 'text-red-400'}>
                      {address}
                    </span>
                  </div>
                ))
            ) : (
              <p className="text-gray-500 text-sm">No addresses to preview</p>
            )}
            
            {directInput.split(/[,\n\r]+/).filter(a => a.trim()).length > 10 && !csvPreview.length && (
              <div className="text-gray-500 text-sm mt-2 italic">
                ... and {directInput.split(/[,\n\r]+/).filter(a => a.trim()).length - 10} more addresses
              </div>
            )}
          </div>
        </div>
      )}

      {/* Export Whitelist */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Export Whitelist</h2>
        <p className="text-gray-400 mb-4">
          Export whitelist entries as CSV files for backup or analysis. Select collection and phase to download.
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Export by Collection and Phase */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="mr-2">📊</span>
              Export by Collection & Phase
            </h3>
            
            <div className="grid grid-cols-2 gap-3">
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
                <label className="block text-sm font-medium text-gray-300 mb-2">Phase</label>
                <select
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value as 'gtd' | 'fcfs' | 'public')}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                >
                  <option value="gtd">GTD (Guaranteed)</option>
                  <option value="fcfs">FCFS (First Come First Serve)</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>

            <button
              onClick={() => handleExport(selectedCollection, selectedTier)}
              disabled={isProcessing}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Exporting...
                </>
              ) : (
                <>
                  <span className="mr-2">📥</span>
                  Export {selectedTier.toUpperCase()} - {selectedCollection.charAt(0).toUpperCase() + selectedCollection.slice(1)}
                </>
              )}
            </button>
          </div>

          {/* Quick Export Buttons */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="mr-2">⚡</span>
              Quick Export
            </h3>
            
            <div className="space-y-2">
              {/* GTD Phase */}
              <div className="bg-gray-700 rounded-lg p-3">
                <h4 className="text-sm font-medium text-gray-300 mb-2">GTD (Guaranteed) Phase</h4>
                <div className="grid grid-cols-4 gap-2">
                  {Object.keys(CANDY_MACHINE_CONFIGS).map((collection) => (
                    <button
                      key={`gtd-${collection}`}
                      onClick={() => handleExport(collection as CollectionType, 'gtd')}
                      disabled={isProcessing}
                      className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white text-xs px-2 py-1 rounded transition-colors"
                    >
                      {collection.charAt(0).toUpperCase() + collection.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* FCFS Phase */}
              <div className="bg-gray-700 rounded-lg p-3">
                <h4 className="text-sm font-medium text-gray-300 mb-2">FCFS Phase</h4>
                <div className="grid grid-cols-4 gap-2">
                  {Object.keys(CANDY_MACHINE_CONFIGS).map((collection) => (
                    <button
                      key={`fcfs-${collection}`}
                      onClick={() => handleExport(collection as CollectionType, 'fcfs')}
                      disabled={isProcessing}
                      className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white text-xs px-2 py-1 rounded transition-colors"
                    >
                      {collection.charAt(0).toUpperCase() + collection.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Public Phase */}
              <div className="bg-gray-700 rounded-lg p-3">
                <h4 className="text-sm font-medium text-gray-300 mb-2">Public Phase</h4>
                <div className="grid grid-cols-4 gap-2">
                  {Object.keys(CANDY_MACHINE_CONFIGS).map((collection) => (
                    <button
                      key={`public-${collection}`}
                      onClick={() => handleExport(collection as CollectionType, 'public')}
                      disabled={isProcessing}
                      className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white text-xs px-2 py-1 rounded transition-colors"
                    >
                      {collection.charAt(0).toUpperCase() + collection.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs text-gray-500 bg-gray-800 p-2 rounded">
              <strong>💡 Export Tips:</strong>
              <ul className="mt-1 space-y-1">
                <li>• CSV files contain wallet addresses, phase, and metadata</li>
                <li>• Files are named with collection, phase, and timestamp</li>
                <li>• Use for backup, analysis, or migration purposes</li>
                <li>• All exports are logged for security auditing</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Management */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Search & Manage</h2>
          <button
            onClick={loadWhitelistData}
            disabled={isLoadingStats}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
          >
            {isLoadingStats ? (
              <>
                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2"></div>
                Loading...
              </>
            ) : (
              <>
                <span className="mr-2">🔄</span>
                Refresh List
              </>
            )}
          </button>
        </div>
        
        <div className="flex space-x-4 mb-6">
          <input
            type="text"
            value={searchAddress}
            onChange={(e) => setSearchAddress(e.target.value)}
            placeholder="Search by wallet address"
            className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
          />
          <button
            onClick={handleSearch}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md"
          >
            Search
          </button>
        </div>

        {/* Bulk Actions */}
        <div className="flex items-center space-x-4 mb-4">
          <select
            value={bulkAction}
            onChange={(e) => setBulkAction(e.target.value as any)}
            className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
          >
            <option value="none">Bulk Actions</option>
            <option value="delete">Delete Selected</option>
            <option value="update_tier">Update Tier</option>
            <option value="update_mints">Update Max Mints</option>
          </select>
          
          {bulkAction === 'update_tier' && (
            <select
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value as any)}
              className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
            >
              <option value="gtd">GTD</option>
              <option value="fcfs">FCFS</option>
              <option value="public">Public</option>
            </select>
          )}
          
          {bulkAction === 'update_mints' && (
            <input
              type="number"
              min="1"
              max="3"
              value={maxMintsPerWallet}
              onChange={(e) => setMaxMintsPerWallet(parseInt(e.target.value) || 3)}
              className="w-20 px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
            />
          )}
          
          <button
            onClick={handleBulkAction}
            disabled={bulkAction === 'none' || selectedEntries.size === 0}
            className="bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-md"
          >
            Apply ({selectedEntries.size})
          </button>
        </div>

        {/* Results Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="pb-3 text-gray-400 font-medium">
                  <input
                    type="checkbox"
                    onChange={(e) => {
                      const displayEntries = searchResults.length > 0 ? searchResults : whitelistEntries.slice(0, 50);
                      if (e.target.checked) {
                        setSelectedEntries(new Set(displayEntries.map(e => e.address)));
                      } else {
                        setSelectedEntries(new Set());
                      }
                    }}
                  />
                </th>
                <th className="pb-3 text-gray-400 font-medium">Address</th>
                <th className="pb-3 text-gray-400 font-medium">Tier</th>
                <th className="pb-3 text-gray-400 font-medium">Collection</th>
                <th className="pb-3 text-gray-400 font-medium">Max Mints</th>
                <th className="pb-3 text-gray-400 font-medium">Added</th>
                <th className="pb-3 text-gray-400 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(searchResults.length > 0 ? searchResults : whitelistEntries.slice(0, 50)).map((entry) => (
                <tr key={entry.address} className="border-b border-gray-700">
                  <td className="py-3">
                    <input
                      type="checkbox"
                      checked={selectedEntries.has(entry.address)}
                      onChange={(e) => {
                        const newSelected = new Set(selectedEntries);
                        if (e.target.checked) {
                          newSelected.add(entry.address);
                        } else {
                          newSelected.delete(entry.address);
                        }
                        setSelectedEntries(newSelected);
                      }}
                    />
                  </td>
                  <td className="py-3 text-white font-mono text-sm">
                    {entry.address.slice(0, 8)}...{entry.address.slice(-8)}
                  </td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      entry.tier === 'gtd' ? 'bg-green-100 text-green-800' :
                      entry.tier === 'fcfs' ? 'bg-blue-100 text-blue-800' :
                      'bg-purple-100 text-purple-800'
                    }`}>
                      {entry.tier.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 text-gray-300">{entry.collection}</td>
                  <td className="py-3 text-gray-300">{entry.maxMints}</td>
                  <td className="py-3 text-gray-300 text-sm">
                    {formatTime(entry.addedAt)}
                  </td>
                  <td className="py-3">
                    <button
                      onClick={() => handleRemoveEntry(entry.address)}
                      className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {whitelistEntries.length > 50 && searchResults.length === 0 && (
          <p className="text-gray-400 text-sm mt-4">
            Showing first 50 entries. Use search to find specific addresses.
          </p>
        )}
        
        {whitelistEntries.length === 0 && searchResults.length === 0 && !isLoadingStats && (
          <div className="text-center py-8">
            <p className="text-gray-400 text-lg mb-2">No whitelist entries found</p>
            <p className="text-gray-500 text-sm mb-4">
              No entries found for {selectedCollection.charAt(0).toUpperCase() + selectedCollection.slice(1)} {selectedTier.toUpperCase()} phase.
            </p>
            <p className="text-gray-500 text-xs">
              Upload some addresses using the CSV upload or Quick Add sections above, then click "Refresh List" to see them here.
            </p>
          </div>
        )}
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