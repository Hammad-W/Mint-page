// Centralize API configuration
export const API_CONFIG = {
  BASE_URL: process.env.REACT_APP_API_URL || 'http://localhost:5001/api',
  ENDPOINTS: {
    // Whitelist endpoints (no /api prefix since BASE_URL already includes it)
    WHITELIST_ADD_BATCH: '/whitelist/add-batch',
    WHITELIST_UPLOAD_CSV: '/whitelist/upload-csv',
    WHITELIST_STATS: '/whitelist/stats',
    WHITELIST_EXPORT: '/whitelist/export',
    WHITELIST_TEMPLATE: '/whitelist/template',
    
    // Other endpoints
    HEALTH: '/health',
  }
};

// Helper function to build full URL
export const buildApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
};

// Admin token from environment variables
export const ADMIN_TOKEN = process.env.REACT_APP_ADMIN_TOKEN;