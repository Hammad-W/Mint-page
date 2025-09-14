// frontend/src/services/whitelistService.ts
// Production-ready Whitelist API Service Layer
// Single source of truth for all whitelist API operations

import { apiClient } from './apiClient';

// Types for API responses
export interface WhitelistEntry {
  id: string;
  wallet_address: string;
  collection_id: string;
  phase_type: 'gtd' | 'fcfs' | 'public';
  max_mints: number;
  added_at: string;
  added_by: string;
  is_active: boolean;
  metadata?: {
    label?: string;
    uploaded_via?: string;
    upload_batch?: string;
    upload_timestamp?: string;
  };
}

export interface WhitelistStats {
  total_entries: number;
  by_collection: Record<string, number>;
  by_phase: Record<string, number>;
  by_collection_phase: Record<string, number>;
}

export interface CSVUploadResponse {
  success: boolean;
  message: string;
  data: {
    file_info: {
      name: string;
      size: number;
      stored: boolean;
    };
    processing_summary: {
      total_rows: number;
      valid_entries: number;
      invalid_entries: number;
      duplicate_entries: number;
      processed_entries: number;
    };
    results: {
      added: number;
      updated: number;
      failed: number;
      success_rate: string;
    };
    errors?: Array<{
      wallet: string;
      collection: string;
      phase: string;
      error: string;
    }>;
    validation_errors?: Array<{
      row: number;
      entry: any;
      error: string;
    }>;
  };
}

export interface WalletStatusResponse {
  success: boolean;
  data: {
    whitelist_entry: WhitelistEntry | null;
    is_whitelisted: boolean;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
  message?: string;
}

// Logging utility for debugging
const logApiCall = (method: string, endpoint: string, params?: any, response?: any, error?: any) => {
  const logData = {
    timestamp: new Date().toISOString(),
    method,
    endpoint,
    params: params || null,
    success: !error,
    response: error ? null : response,
    error: error?.message || null,
  };

  if (process.env.NODE_ENV === 'development') {
    console.group(`🔗 Whitelist API: ${method.toUpperCase()} ${endpoint}`);
    console.log('Request:', params || 'No parameters');
    if (error) {
      console.error('Error:', error);
    } else {
      console.log('Response:', response);
    }
    console.groupEnd();
  }

  // Store logs for debugging (last 50 calls)
  const logs = JSON.parse(localStorage.getItem('whitelist_api_logs') || '[]');
  logs.push(logData);
  if (logs.length > 50) logs.shift();
  localStorage.setItem('whitelist_api_logs', JSON.stringify(logs));
};

export class WhitelistService {
  
  /**
   * Upload CSV file with whitelist entries
   * Supports both File objects and FormData
   */
  static async uploadCSV(
    file: File,
    collection: string,
    phase: 'gtd' | 'fcfs' | 'public',
    overwriteExisting: boolean = false
  ): Promise<CSVUploadResponse> {
    const endpoint = '/whitelist/upload-csv';
    const params = { collection, phase, overwriteExisting, fileSize: file.size };

    try {
      // Validate inputs
      if (!file || !(file instanceof File)) {
        throw new Error('Invalid file provided');
      }

      if (!['common', 'rare', 'epic', 'legendary'].includes(collection)) {
        throw new Error('Invalid collection. Must be: common, rare, epic, or legendary');
      }

      if (!['gtd', 'fcfs', 'public'].includes(phase)) {
        throw new Error('Invalid phase. Must be: gtd, fcfs, or public');
      }

      // Create FormData for file upload
      const formData = new FormData();
      formData.append('csv_file', file);
      formData.append('overwrite_existing', overwriteExisting.toString());

      // Make request with secure cookies for file upload
      const response = await fetch(`/api${endpoint}`, {
        method: 'POST',
        credentials: 'include', // SECURE: Using httpOnly cookies
        headers: {
          // Don't set Content-Type for FormData - browser will set it with boundary
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const result: CSVUploadResponse = await response.json();
      
      logApiCall('POST', endpoint, params, result);
      
      return result;

    } catch (error: any) {
      const errorResponse: CSVUploadResponse = {
        success: false,
        message: error.message || 'CSV upload failed',
        data: {
          file_info: { name: file.name, size: file.size, stored: false },
          processing_summary: { total_rows: 0, valid_entries: 0, invalid_entries: 0, duplicate_entries: 0, processed_entries: 0 },
          results: { added: 0, updated: 0, failed: 0, success_rate: '0%' }
        }
      };

      logApiCall('POST', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Get whitelist entries with pagination
   */
  static async getWhitelistEntries(
    collection: string = 'common',
    phase: 'gtd' | 'fcfs' | 'public' = 'gtd',
    limit: number = 50,
    offset: number = 0,
    search: string = ''
  ): Promise<ApiResponse<{
    entries: WhitelistEntry[];
    pagination: {
      limit: number;
      offset: number;
      total: number;
      hasMore: boolean;
    };
    filters: {
      collection: string;
      phase: string;
      search: string;
    };
  }>> {
    const endpoint = '/whitelist/entries';
    const params = { collection, phase, limit, offset, search };

    try {
      // Validate inputs
      if (!['common', 'rare', 'epic', 'legendary'].includes(collection)) {
        throw new Error('Invalid collection. Must be: common, rare, epic, or legendary');
      }

      if (!['gtd', 'fcfs', 'public'].includes(phase)) {
        throw new Error('Invalid phase. Must be: gtd, fcfs, or public');
      }

      const queryParams = new URLSearchParams({
        collection,
        phase,
        limit: limit.toString(),
        offset: offset.toString(),
        search: search
      });

      const response = await apiClient.request<{
        entries: WhitelistEntry[];
        pagination: {
          limit: number;
          offset: number;
          total: number;
          hasMore: boolean;
        };
        filters: {
          collection: string;
          phase: string;
          search: string;
        };
      }>(`${endpoint}?${queryParams}`, {
        method: 'GET',
      });

      logApiCall('GET', endpoint, params, response);
      
      return response;

    } catch (error: any) {
      const errorResponse: ApiResponse<any> = {
        success: false,
        error: error.message || 'Failed to fetch whitelist entries',
        code: 'ENTRIES_FETCH_ERROR'
      };

      logApiCall('GET', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Get whitelist statistics
   */
  static async getWhitelistStats(): Promise<ApiResponse<WhitelistStats>> {
    const endpoint = '/whitelist/stats';

    try {
      const response = await apiClient.request<WhitelistStats>(endpoint, {
        method: 'GET',
      });

      logApiCall('GET', endpoint, null, response);
      
      return response;

    } catch (error: any) {
      const errorResponse: ApiResponse<WhitelistStats> = {
        success: false,
        error: error.message || 'Failed to fetch whitelist statistics',
        code: 'STATS_FETCH_ERROR'
      };

      logApiCall('GET', endpoint, null, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Export whitelist entries as CSV for specific collection and phase
   */
  static async exportWhitelist(
    collection: string,
    phase: 'gtd' | 'fcfs' | 'public'
  ): Promise<{ success: boolean; csvContent?: string; filename?: string; error?: string }> {
    const endpoint = `/whitelist/export/${collection}/${phase}`;
    const params = { collection, phase };

    try {
      // Validate inputs
      if (!['common', 'rare', 'epic', 'legendary'].includes(collection)) {
        throw new Error('Invalid collection. Must be: common, rare, epic, or legendary');
      }

      if (!['gtd', 'fcfs', 'public'].includes(phase)) {
        throw new Error('Invalid phase. Must be: gtd, fcfs, or public');
      }

      // Make direct fetch request with secure cookies to handle CSV response
      const response = await fetch(`/api${endpoint}`, {
        method: 'GET',
        credentials: 'include', // SECURE: Using httpOnly cookies
        headers: {
          'Accept': 'text/csv',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Export failed' }));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const csvContent = await response.text();
      const contentDisposition = response.headers.get('Content-Disposition') || '';
      const filenameMatch = contentDisposition.match(/filename="([^"]+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `vntg-whitelist-${collection}-${phase}-${Date.now()}.csv`;

      const result = { success: true, csvContent, filename: filename as string };
      
      logApiCall('GET', endpoint, params, { filename, contentLength: csvContent.length });
      
      return result;

    } catch (error: any) {
      const errorResponse = {
        success: false,
        error: error.message || 'Failed to export whitelist'
      };

      logApiCall('GET', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Download CSV template file
   */
  static async downloadTemplate(): Promise<{ success: boolean; csvContent?: string; filename?: string; error?: string }> {
    const endpoint = '/whitelist/template';

    try {
      // Make direct fetch request to handle CSV response
      const response = await fetch(`${apiClient['baseUrl']}${endpoint}`, {
        method: 'GET',
        headers: {
          'Accept': 'text/csv',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const csvContent = await response.text();
      const contentDisposition = response.headers.get('Content-Disposition') || '';
      const filenameMatch = contentDisposition.match(/filename="([^"]+)"/);
      const filename = filenameMatch ? filenameMatch[1] : 'vntg-whitelist-template.csv';

      const result = { success: true, csvContent, filename: filename as string };
      
      logApiCall('GET', endpoint, null, { filename, contentLength: csvContent.length });
      
      return result;

    } catch (error: any) {
      const errorResponse = {
        success: false,
        error: error.message || 'Failed to download template'
      };

      logApiCall('GET', endpoint, null, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Check whitelist status for a specific wallet and collection
   */
  static async checkWalletStatus(
    walletAddress: string,
    collection: string
  ): Promise<WalletStatusResponse> {
    const endpoint = `/users/${walletAddress}/whitelist-status/${collection}`;
    const params = { walletAddress, collection };

    try {
      // Validate inputs
      if (!walletAddress || typeof walletAddress !== 'string') {
        throw new Error('Valid wallet address is required');
      }

      if (!['common', 'rare', 'epic', 'legendary'].includes(collection)) {
        throw new Error('Invalid collection. Must be: common, rare, epic, or legendary');
      }

      const response = await apiClient.request<{
        whitelist_entry: WhitelistEntry | null;
        is_whitelisted: boolean;
      }>(endpoint, {
        method: 'GET',
      });

      if (!response.success) {
        throw new Error(response.error || 'Failed to check wallet status');
      }

      const result: WalletStatusResponse = {
        success: true,
        data: response.data!
      };

      logApiCall('GET', endpoint, params, result);
      
      return result;

    } catch (error: any) {
      const errorResponse: WalletStatusResponse = {
        success: false,
        data: {
          whitelist_entry: null,
          is_whitelisted: false
        }
      };

      logApiCall('GET', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Add single wallet to whitelist (admin only)
   */
  static async addToWhitelist(
    walletAddress: string,
    collection: string,
    phase: 'gtd' | 'fcfs' | 'public',
    maxMints: number = 3,
    label?: string
  ): Promise<ApiResponse> {
    const endpoint = '/users/whitelist/add';
    const params = { walletAddress, collection, phase, maxMints, label };

    try {
      const response = await apiClient.request(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          walletAddress,
          collectionId: collection,
          phaseType: phase,
          maxMints,
          metadata: { label: label || '' }
        }),
      });

      logApiCall('POST', endpoint, params, response);
      
      return response;

    } catch (error: any) {
      const errorResponse: ApiResponse = {
        success: false,
        error: error.message || 'Failed to add wallet to whitelist',
        code: 'ADD_WHITELIST_ERROR'
      };

      logApiCall('POST', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Add multiple wallets to whitelist (admin only)
   */
  static async addWallets(
    wallets: string[],
    collection: string,
    phase: 'gtd' | 'fcfs' | 'public',
    maxMints: number = 3
  ): Promise<ApiResponse> {
    const endpoint = '/whitelist/add-batch';
    const params = { wallets: wallets.length, collection, phase, maxMints };

    try {
      // Validate inputs
      if (!wallets || !Array.isArray(wallets) || wallets.length === 0) {
        throw new Error('Invalid wallets array');
      }

      if (wallets.length > 1000) {
        throw new Error('Maximum 1000 wallets allowed for direct input. Use CSV upload for bulk operations.');
      }

      if (!this.isValidCollection(collection)) {
        throw new Error('Invalid collection. Must be: common, rare, epic, or legendary');
      }

      if (!this.isValidPhase(phase)) {
        throw new Error('Invalid phase. Must be: gtd, fcfs, or public');
      }

      // Validate wallet addresses
      const validWallets = [];
      const invalidWallets = [];

      for (const wallet of wallets) {
        if (this.isValidWalletAddress(wallet.trim())) {
          validWallets.push(wallet.trim());
        } else {
          invalidWallets.push(wallet.trim());
        }
      }

      if (validWallets.length === 0) {
        throw new Error('No valid wallet addresses found');
      }

      const response = await apiClient.request(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          wallets: validWallets,
          collection,
          phase,
          maxMints
        }),
      });

      logApiCall('POST', endpoint, params, response);
      
      return response;

    } catch (error: any) {
      const errorResponse: ApiResponse = {
        success: false,
        error: error.message || 'Failed to add wallets to whitelist',
        code: 'ADD_BATCH_WHITELIST_ERROR'
      };

      logApiCall('POST', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Remove wallet from whitelist (admin only)
   */
  static async removeFromWhitelist(
    walletAddress: string,
    collection: string
  ): Promise<ApiResponse> {
    const endpoint = `/users/${walletAddress}/whitelist/${collection}`;
    const params = { walletAddress, collection };

    try {
      const response = await apiClient.request(endpoint, {
        method: 'DELETE',
      });

      logApiCall('DELETE', endpoint, params, response);
      
      return response;

    } catch (error: any) {
      const errorResponse: ApiResponse = {
        success: false,
        error: error.message || 'Failed to remove wallet from whitelist',
        code: 'REMOVE_WHITELIST_ERROR'
      };

      logApiCall('DELETE', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Bulk import whitelist from CSV data (admin only)
   */
  static async bulkImportWhitelist(
    entries: Array<{
      walletAddress: string;
      collection: string;
      phase: 'gtd' | 'fcfs' | 'public';
      maxMints: number;
      label?: string;
    }>
  ): Promise<ApiResponse> {
    const endpoint = '/users/whitelist/bulk-import';
    const params = { entriesCount: entries.length };

    try {
      const response = await apiClient.request(endpoint, {
        method: 'POST',
        body: JSON.stringify({ entries }),
      });

      logApiCall('POST', endpoint, params, response);
      
      return response;

    } catch (error: any) {
      const errorResponse: ApiResponse = {
        success: false,
        error: error.message || 'Failed to bulk import whitelist',
        code: 'BULK_IMPORT_ERROR'
      };

      logApiCall('POST', endpoint, params, null, error);
      
      return errorResponse;
    }
  }

  /**
   * Download CSV file from browser (utility method)
   */
  static downloadCSVFile(csvContent: string, filename: string): void {
    try {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      
      if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        // Fallback for older browsers
        const url = `data:text/csv;charset=utf-8,${encodeURIComponent(csvContent)}`;
        window.open(url);
      }

      logApiCall('DOWNLOAD', 'csv-file', { filename, size: csvContent.length }, { success: true });

    } catch (error: any) {
      console.error('Failed to download CSV file:', error);
      
      logApiCall('DOWNLOAD', 'csv-file', { filename }, null, error);
    }
  }

  /**
   * Get API call logs for debugging
   */
  static getApiLogs(): Array<any> {
    try {
      return JSON.parse(localStorage.getItem('whitelist_api_logs') || '[]');
    } catch {
      return [];
    }
  }

  /**
   * Clear API call logs
   */
  static clearApiLogs(): void {
    localStorage.removeItem('whitelist_api_logs');
  }

  /**
   * Validate collection ID
   */
  static isValidCollection(collection: string): boolean {
    return ['common', 'rare', 'epic', 'legendary'].includes(collection);
  }

  /**
   * Validate phase type
   */
  static isValidPhase(phase: string): boolean {
    return ['gtd', 'fcfs', 'public'].includes(phase);
  }

  /**
   * Validate Solana wallet address format
   */
  static isValidWalletAddress(address: string): boolean {
    if (!address || typeof address !== 'string') return false;
    if (address.length < 32 || address.length > 44) return false;
    
    // Check if it's base58 encoded
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]+$/;
    return base58Regex.test(address);
  }
}

export default WhitelistService;