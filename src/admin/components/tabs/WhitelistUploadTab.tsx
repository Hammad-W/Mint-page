// frontend/src/admin/components/WhitelistUploadTab.tsx
// Complete CSV whitelist upload system with drag-drop, progress tracking, and database integration

import React, { useState, useRef, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { PublicKey } from '@solana/web3.js';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

interface UploadResult {
  success: boolean;
  message: string;
  data?: {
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

interface WhitelistStats {
  total_entries: number;
  by_collection: Record<string, number>;
  by_phase: Record<string, number>;
  by_collection_phase: Record<string, number>;
}

export const WhitelistUploadTab: React.FC = () => {
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [whitelistStats, setWhitelistStats] = useState<WhitelistStats | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<string[][]>([]);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [csvValidationErrors, setCsvValidationErrors] = useState<string[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load whitelist statistics - SECURE: Using httpOnly cookies
  const loadWhitelistStats = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/whitelist/stats`, {
        method: 'GET',
        credentials: 'include', // Use secure httpOnly cookies
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setWhitelistStats(data.data);
        }
      }
    } catch (error) {
      console.error('Failed to load whitelist stats:', error);
    }
  }, []);

  // Load stats on component mount
  React.useEffect(() => {
    loadWhitelistStats();
  }, [loadWhitelistStats]);

  // Validate Solana wallet address
  const isValidSolanaAddress = (address: string): boolean => {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  };

  // Preview CSV file content
  const previewCSV = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const csvContent = e.target?.result as string;
        const lines = csvContent.split('\n').slice(0, 6); // Show first 5 rows + header
        const parsed = lines.map(line => {
          const columns = line.split(',').map(col => col.trim().replace(/"/g, ''));
          return columns;
        });
        
        setPreviewData(parsed.filter(row => row.some(col => col.length > 0)));
        
        // Basic client-side validation
        const errors: string[] = [];
        const dataRows = parsed.slice(1); // Skip header
        
        dataRows.forEach((row, index) => {
          if (row.length < 3) {
            errors.push(`Row ${index + 2}: Insufficient columns`);
          } else {
            const [wallet, collection, phase] = row;
            if (wallet && !isValidSolanaAddress(wallet)) {
              errors.push(`Row ${index + 2}: Invalid wallet address format`);
            }
            if (collection && !['common', 'rare', 'epic', 'legendary'].includes(collection)) {
              errors.push(`Row ${index + 2}: Invalid collection '${collection}'`);
            }
            if (phase && !['gtd', 'fcfs', 'public'].includes(phase)) {
              errors.push(`Row ${index + 2}: Invalid phase '${phase}'`);
            }
          }
        });
        
        setCsvValidationErrors(errors.slice(0, 10)); // Show first 10 errors
      } catch (error) {
        console.error('CSV preview error:', error);
        setCsvValidationErrors(['Failed to parse CSV file']);
      }
    };
    reader.readAsText(file);
  };

  // Handle file selection
  const handleFileSelect = (files: File[]) => {
    const file = files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert('Please select a CSV file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      alert('File size too large. Maximum size: 10MB');
      return;
    }

    setSelectedFile(file);
    previewCSV(file);
    setUploadResult(null);
    setCsvValidationErrors([]);
  };

  // Configure drag-drop
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileSelect,
    accept: {
      'text/csv': ['.csv']
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024
  });

  // Upload CSV file
  const handleUpload = async () => {
    if (!selectedFile) {
      alert('Please select a CSV file first');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadResult(null);

    try {
      // SECURE: Authentication handled by httpOnly cookies
      // Create form data
      const formData = new FormData();
      formData.append('csv_file', selectedFile);
      formData.append('overwrite_existing', overwriteExisting.toString());

      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch(`${API_BASE_URL}/whitelist/upload-csv`, {
        method: 'POST',
        credentials: 'include', // Use secure httpOnly cookies
        body: formData
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      const result = await response.json();
      setUploadResult(result);

      if (result.success) {
        // Refresh stats after successful upload
        await loadWhitelistStats();
        
        // Clear file selection
        setSelectedFile(null);
        setPreviewData([]);
        setCsvValidationErrors([]);
        
        // Reset file input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }

    } catch (error) {
      console.error('Upload error:', error);
      setUploadResult({
        success: false,
        message: error instanceof Error ? error.message : 'Upload failed'
      });
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadProgress(0), 2000);
    }
  };

  // Download template
  const downloadTemplate = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/whitelist/template`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vntg-whitelist-template.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Template download failed:', error);
      alert('Failed to download template');
    }
  };

  // Export existing whitelist
  const exportWhitelist = async (collection: string, phase: string) => {
    try {
      // SECURE: Authentication handled by httpOnly cookies
      const response = await fetch(`${API_BASE_URL}/whitelist/export/${collection}/${phase}`, {
        method: 'GET',
        credentials: 'include', // Use secure httpOnly cookies
        headers: {
          'Accept': 'text/csv,application/json'
        }
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vntg-whitelist-${collection}-${phase}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } else {
        alert(`No entries found for ${collection} ${phase} phase`);
      }
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export whitelist');
    }
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">CSV Whitelist Upload</h2>
          <p className="text-gray-400 mt-1">Upload wallet addresses for GTD and FCFS phases</p>
        </div>
        
        {/* Statistics */}
        <div className="text-right">
          <p className="text-white font-semibold">Total Entries: {whitelistStats?.total_entries || 0}</p>
          <p className="text-gray-400 text-sm">Max capacity: 5,000 wallets</p>
        </div>
      </div>

      {/* Upload Area */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* File Upload */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Upload CSV File</h3>
            
            {/* Drag & Drop Zone */}
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                isDragActive
                  ? 'border-purple-400 bg-purple-900/20'
                  : selectedFile
                  ? 'border-green-400 bg-green-900/20'
                  : 'border-gray-600 hover:border-gray-500 bg-gray-700'
              }`}
            >
              <input {...getInputProps()} ref={fileInputRef} />
              
              {selectedFile ? (
                <div>
                  <div className="text-green-400 text-4xl mb-2">✓</div>
                  <p className="text-white font-semibold">{selectedFile.name}</p>
                  <p className="text-gray-400 text-sm">{formatFileSize(selectedFile.size)}</p>
                </div>
              ) : (
                <div>
                  <div className="text-gray-400 text-4xl mb-2">📁</div>
                  <p className="text-white font-semibold">
                    {isDragActive ? 'Drop CSV file here...' : 'Drop CSV file or click to browse'}
                  </p>
                  <p className="text-gray-400 text-sm mt-2">Maximum size: 10MB • Up to 5,000 entries</p>
                </div>
              )}
            </div>

            {/* Upload Options */}
            <div className="mt-4 space-y-3">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  className="rounded"
                />
                <span className="text-gray-300">Overwrite existing entries</span>
              </label>

              {/* Upload Button */}
              <button
                onClick={handleUpload}
                disabled={!selectedFile || isUploading}
                className={`w-full py-3 px-6 rounded-lg font-semibold transition-colors ${
                  !selectedFile || isUploading
                    ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    : csvValidationErrors.length > 0
                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                    : 'bg-purple-600 hover:bg-purple-700 text-white'
                }`}
              >
                {isUploading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                    <span>Processing... {uploadProgress}%</span>
                  </div>
                ) : (
                  'Upload Whitelist'
                )}
              </button>

              {/* Progress Bar */}
              {isUploading && (
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div 
                    className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Quick Actions</h3>
            
            <div className="space-y-3">
              {/* Download Template */}
              <button
                onClick={downloadTemplate}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-6 rounded-lg font-semibold transition-colors"
              >
                📄 Download CSV Template
              </button>

              {/* Export Existing */}
              <div className="grid grid-cols-2 gap-2">
                {['common', 'rare', 'epic', 'legendary'].map(collection => (
                  <div key={collection} className="space-y-2">
                    <p className="text-gray-400 text-sm capitalize font-medium">{collection}</p>
                    {['gtd', 'fcfs'].map(phase => (
                      <button
                        key={`${collection}-${phase}`}
                        onClick={() => exportWhitelist(collection, phase)}
                        className="w-full bg-gray-700 hover:bg-gray-600 text-white py-2 px-3 rounded text-sm transition-colors"
                      >
                        Export {phase.toUpperCase()}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* File Preview */}
      {previewData.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-white">File Preview</h3>
            {csvValidationErrors.length > 0 && (
              <span className="text-orange-400 text-sm">
                {csvValidationErrors.length} validation warnings
              </span>
            )}
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  {previewData[0]?.map((header, index) => (
                    <th key={index} className="text-left text-gray-400 font-medium py-2 px-3">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewData.slice(1).map((row, rowIndex) => (
                  <tr key={rowIndex} className="border-b border-gray-700">
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className="text-gray-300 py-2 px-3 font-mono text-xs">
                        {cellIndex === 0 && cell ? `${cell.slice(0, 8)}...${cell.slice(-6)}` : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Validation Errors */}
          {csvValidationErrors.length > 0 && (
            <div className="mt-4 p-4 bg-orange-900/20 border border-orange-700 rounded-lg">
              <h4 className="text-orange-300 font-semibold mb-2">Validation Warnings</h4>
              <div className="space-y-1">
                {csvValidationErrors.map((error, index) => (
                  <p key={index} className="text-orange-200 text-sm">• {error}</p>
                ))}
              </div>
              {csvValidationErrors.length >= 10 && (
                <p className="text-orange-400 text-sm mt-2">... and more. Upload to see full validation results.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upload Results */}
      {uploadResult && (
        <div className={`rounded-lg p-6 ${
          uploadResult.success ? 'bg-green-900/20 border border-green-700' : 'bg-red-900/20 border border-red-700'
        }`}>
          <h3 className={`font-semibold text-lg mb-4 ${
            uploadResult.success ? 'text-green-300' : 'text-red-300'
          }`}>
            {uploadResult.success ? '✅ Upload Successful' : '❌ Upload Failed'}
          </h3>

          {uploadResult.success && uploadResult.data ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Processing Summary */}
              <div className="space-y-3">
                <h4 className="text-green-200 font-medium">Processing Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-300">Total rows processed:</span>
                    <span className="text-white">{uploadResult.data.processing_summary.total_rows}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Valid entries:</span>
                    <span className="text-green-400">{uploadResult.data.processing_summary.valid_entries}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Invalid entries:</span>
                    <span className="text-red-400">{uploadResult.data.processing_summary.invalid_entries}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Duplicate entries:</span>
                    <span className="text-yellow-400">{uploadResult.data.processing_summary.duplicate_entries}</span>
                  </div>
                </div>
              </div>

              {/* Results Summary */}
              <div className="space-y-3">
                <h4 className="text-green-200 font-medium">Results Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-300">Added to whitelist:</span>
                    <span className="text-green-400">{uploadResult.data.results.added}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Updated existing:</span>
                    <span className="text-blue-400">{uploadResult.data.results.updated}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Failed to process:</span>
                    <span className="text-red-400">{uploadResult.data.results.failed}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">Success rate:</span>
                    <span className="text-green-400 font-semibold">{uploadResult.data.results.success_rate}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-red-200">{uploadResult.message}</p>
          )}

          {/* Error Details */}
          {uploadResult.data?.errors && uploadResult.data.errors.length > 0 && (
            <div className="mt-4 p-4 bg-red-900/30 rounded-lg">
              <h4 className="text-red-300 font-medium mb-2">Processing Errors</h4>
              <div className="space-y-1 text-sm max-h-32 overflow-y-auto">
                {uploadResult.data.errors.map((error, index) => (
                  <p key={index} className="text-red-200">
                    {error.wallet.slice(0, 8)}...{error.wallet.slice(-6)} ({error.collection} {error.phase}): {error.error}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Validation Error Details */}
          {uploadResult.data?.validation_errors && uploadResult.data.validation_errors.length > 0 && (
            <div className="mt-4 p-4 bg-orange-900/30 rounded-lg">
              <h4 className="text-orange-300 font-medium mb-2">Validation Errors</h4>
              <div className="space-y-1 text-sm max-h-32 overflow-y-auto">
                {uploadResult.data.validation_errors.map((error, index) => (
                  <p key={index} className="text-orange-200">
                    Row {error.row}: {error.error}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Current Whitelist Statistics */}
      {whitelistStats && (
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Current Whitelist Statistics</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* By Collection */}
            <div className="space-y-2">
              <h4 className="text-gray-400 font-medium text-sm">By Collection</h4>
              {['common', 'rare', 'epic', 'legendary'].map(collection => (
                <div key={collection} className="flex justify-between text-sm">
                  <span className="text-gray-300 capitalize">{collection}:</span>
                  <span className="text-white">{whitelistStats.by_collection[collection] || 0}</span>
                </div>
              ))}
            </div>

            {/* By Phase */}
            <div className="space-y-2">
              <h4 className="text-gray-400 font-medium text-sm">By Phase</h4>
              {['gtd', 'fcfs', 'public'].map(phase => (
                <div key={phase} className="flex justify-between text-sm">
                  <span className="text-gray-300 uppercase">{phase}:</span>
                  <span className="text-white">{whitelistStats.by_phase[phase] || 0}</span>
                </div>
              ))}
            </div>

            {/* GTD Phase Breakdown */}
            <div className="space-y-2">
              <h4 className="text-gray-400 font-medium text-sm">GTD Phase</h4>
              {['common', 'rare', 'epic', 'legendary'].map(collection => (
                <div key={collection} className="flex justify-between text-sm">
                  <span className="text-gray-300 capitalize">{collection}:</span>
                  <span className="text-green-400">{whitelistStats.by_collection_phase[`${collection}_gtd`] || 0}</span>
                </div>
              ))}
            </div>

            {/* FCFS Phase Breakdown */}
            <div className="space-y-2">
              <h4 className="text-gray-400 font-medium text-sm">FCFS Phase</h4>
              {['common', 'rare', 'epic', 'legendary'].map(collection => (
                <div key={collection} className="flex justify-between text-sm">
                  <span className="text-gray-300 capitalize">{collection}:</span>
                  <span className="text-blue-400">{whitelistStats.by_collection_phase[`${collection}_fcfs`] || 0}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CSV Format Instructions */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">CSV Format Requirements</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Format Example */}
          <div>
            <h4 className="text-white font-medium mb-3">Required Format</h4>
            <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm">
              <div className="text-gray-400 mb-2">wallet_address,collection_id,phase_type,max_mints,label</div>
              <div className="text-green-400 mb-1">7xKXtg...AsU,common,gtd,3,VIP Member</div>
              <div className="text-blue-400 mb-1">8rKXtg...AsV,rare,fcfs,3,Early Supporter</div>
              <div className="text-purple-400">9sKXtg...AsW,epic,gtd,3,Legendary Holder</div>
            </div>
          </div>

          {/* Field Descriptions */}
          <div>
            <h4 className="text-white font-medium mb-3">Field Descriptions</h4>
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-gray-400 font-medium">wallet_address:</span>
                <span className="text-white ml-2">Valid Solana wallet address (required)</span>
              </div>
              <div>
                <span className="text-gray-400 font-medium">collection_id:</span>
                <span className="text-white ml-2">common, rare, epic, or legendary (required)</span>
              </div>
              <div>
                <span className="text-gray-400 font-medium">phase_type:</span>
                <span className="text-white ml-2">gtd, fcfs, or public (required)</span>
              </div>
              <div>
                <span className="text-gray-400 font-medium">max_mints:</span>
                <span className="text-white ml-2">1-3 (optional, default: 3)</span>
              </div>
              <div>
                <span className="text-gray-400 font-medium">label:</span>
                <span className="text-white ml-2">Description or category (optional)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Important Notes */}
        <div className="mt-6 p-4 bg-blue-900/20 border border-blue-700 rounded-lg">
          <h4 className="text-blue-300 font-medium mb-2">Important Notes</h4>
          <ul className="text-blue-200 text-sm space-y-1">
            <li>• Headers are required in the first row</li>
            <li>• GTD and FCFS phases receive 10% discount automatically</li>
            <li>• Each wallet can be whitelisted for multiple collections and phases</li>
            <li>• Duplicate entries within the same file will be flagged</li>
            <li>• Maximum file size: 10MB (approximately 5,000 entries)</li>
            <li>• All wallet addresses are validated for correct Solana format</li>
          </ul>
        </div>
      </div>
    </div>
  );
};