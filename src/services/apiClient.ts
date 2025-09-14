import { supabase } from '../lib/supabase';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
  message?: string;
}

class ApiClient {
  private baseUrl: string;
  private csrfToken: string | null = null;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
    // No more token loading - using secure cookies instead
  }

  // SECURE CSRF TOKEN MANAGEMENT (replaces localStorage token storage)
  setCsrfToken(token: string): void {
    this.csrfToken = token;
    console.log('🔒 CSRF token set for secure API calls');
  }

  removeCsrfToken(): void {
    this.csrfToken = null;
    console.log('🧹 CSRF token cleared');
  }

  // Get CSRF token from cookie (backup method)
  private getCsrfTokenFromCookie(): string | null {
    const cookieValue = document.cookie
      .split('; ')
      .find(row => row.startsWith('csrf_token='));
    
    return cookieValue ? cookieValue.split('=')[1] || null : null;
  }

  // LEGACY METHODS (maintained for backward compatibility)
  setTokenDirect(token: string): void {
    console.warn('⚠️ setTokenDirect is deprecated - using secure cookie authentication');
    // Legacy method for backward compatibility - does nothing in secure mode
  }

  async setToken(token: string): Promise<void> {
    console.warn('⚠️ setToken is deprecated - using secure cookie authentication');
    // No longer storing tokens - cookies handle authentication
  }

  async removeToken(): Promise<void> {
    console.warn('⚠️ removeToken is deprecated - using secure logout endpoints');
    // No longer managing tokens - server handles session clearing
  }

  async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {}),
    };

    // SECURE AUTHENTICATION: Use cookies instead of Authorization header
    // Add CSRF protection for non-GET requests
    const method = options.method?.toUpperCase() || 'GET';
    if (method !== 'GET') {
      const csrfToken = this.csrfToken || this.getCsrfTokenFromCookie();
      if (csrfToken) {
        headers['X-CSRF-Token'] = csrfToken;
      }
    }

    // Simple retry logic - 3 attempts max
    let lastError: Error;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(url, {
          ...options,
          headers,
          credentials: 'include', // CRITICAL: Include httpOnly cookies for authentication
        });

        const data: ApiResponse<T> = await response.json();

        if (!response.ok) {
          // Handle authentication errors specifically
          if (response.status === 401) {
            console.error('🔐 Authentication failed - session may have expired');
            // Don't retry auth errors
            throw new Error(data.error || 'Authentication required');
          }
          
          throw new Error(data.error || 'API request failed');
        }

        return data;
      } catch (error) {
        lastError = error as Error;
        console.error(`API request failed (attempt ${attempt}/3): ${endpoint}`, error);
        
        // Don't retry authentication errors or on last attempt
        if (attempt === 3 || 
            !this.isRetryableError(error as Error) || 
            (error as Error).message.includes('Authentication')) {
          break;
        }
        
        // Simple delay between retries
        await new Promise(resolve => setTimeout(resolve, attempt * 1000));
      }
    }
    
    throw lastError!;
  }

  private isRetryableError(error: Error): boolean {
    // Only retry network errors, not authentication or validation errors
    return error.message.includes('fetch') || 
           error.message.includes('network') || 
           error.message.includes('timeout') ||
           error.message.includes('Failed to fetch');
  }

  // SECURE AUTH METHODS (deprecated - use authService instead)
  async login(password: string): Promise<ApiResponse<{ token: string; role: string }>> {
    console.warn('⚠️ ApiClient.login is deprecated - use authService.login instead');
    
    // Fallback to secure endpoint for backward compatibility
    try {
      const response = await fetch(`${this.baseUrl}/admin-auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ password })
      });
      
      const data = await response.json();
      
      if (response.ok && data.success) {
        // Set CSRF token if provided
        if (data.data?.csrfToken) {
          this.setCsrfToken(data.data.csrfToken);
        }
        
        return {
          success: true,
          data: {
            token: 'cookie-based', // No actual token returned
            role: data.data.role
          }
        };
      }
      
      return {
        success: false,
        error: data.error || 'Login failed'
      };
    } catch (error) {
      return {
        success: false,
        error: 'Network error'
      };
    }
  }

  async verifyToken(): Promise<ApiResponse<{ valid: boolean }>> {
    console.warn('⚠️ ApiClient.verifyToken is deprecated - use authService.verifyToken instead');
    return this.request<{ valid: boolean }>('/admin-auth/verify');
  }

  async logout(): Promise<void> {
    console.warn('⚠️ ApiClient.logout is deprecated - use authService.logout instead');
    
    // Call secure logout endpoint
    try {
      await fetch(`${this.baseUrl}/admin-auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': this.csrfToken || ''
        }
      });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      this.removeCsrfToken();
    }
  }

  // Collections methods
  async getCollections(): Promise<ApiResponse<any[]>> {
    return this.request('/collections');
  }

  async getCollection(id: string): Promise<ApiResponse<any>> {
    return this.request(`/collections/${id}`);
  }

  async updateCollection(id: string, updates: any): Promise<ApiResponse<any>> {
    return this.request(`/collections/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async pauseCollection(id: string, isPaused: boolean): Promise<ApiResponse<any>> {
    return this.request(`/collections/${id}/pause`, {
      method: 'PATCH',
      body: JSON.stringify({ is_paused: isPaused }),
    });
  }

  async updateMintCount(id: string, minted: number): Promise<ApiResponse<any>> {
    return this.request(`/collections/${id}/mint-count`, {
      method: 'PATCH',
      body: JSON.stringify({ minted }),
    });
  }

  async getCollectionStats(): Promise<ApiResponse<any>> {
    return this.request('/collections/stats/overview');
  }

  // Phases methods
  async getPhases(collectionId?: string): Promise<ApiResponse<any[]>> {
    const query = collectionId ? `?collection_id=${collectionId}` : '';
    return this.request(`/phases${query}`);
  }

  async getActivePhases(): Promise<ApiResponse<any[]>> {
    return this.request('/phases/active');
  }

  async getPhase(id: string): Promise<ApiResponse<any>> {
    return this.request(`/phases/${id}`);
  }

  async createPhase(phaseData: any): Promise<ApiResponse<any>> {
    return this.request('/phases', {
      method: 'POST',
      body: JSON.stringify(phaseData),
    });
  }

  async updatePhase(id: string, updates: any): Promise<ApiResponse<any>> {
    return this.request(`/phases/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async activatePhase(id: string, isActive: boolean): Promise<ApiResponse<any>> {
    return this.request(`/phases/${id}/activate`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
  }

  async extendPhase(id: string, extendMinutes: number): Promise<ApiResponse<any>> {
    return this.request(`/phases/${id}/extend`, {
      method: 'PATCH',
      body: JSON.stringify({ extend_minutes: extendMinutes }),
    });
  }

  async endPhaseNow(id: string): Promise<ApiResponse<any>> {
    // FIXED: Use the new progression endpoint instead of ending phases
    return this.request(`/phases/${id}/end-now`, {
      method: 'PATCH',
    });
  }

  // NEW: Progress phase to next in sequence
  async progressPhase(collection: string): Promise<ApiResponse<any>> {
    return this.request(`/phase-fix/progress-phase/${collection}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // NEW: Reset phase to GTD
  async resetPhase(collection: string): Promise<ApiResponse<any>> {
    return this.request(`/phase-fix/reset-phase/${collection}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async startNextPhase(
    currentPhaseId: string,
    nextPhaseType: string,
    durationMinutes: number
  ): Promise<ApiResponse<any>> {
    return this.request(`/phases/${currentPhaseId}/start-next`, {
      method: 'POST',
      body: JSON.stringify({
        next_phase_type: nextPhaseType,
        duration_minutes: durationMinutes,
      }),
    });
  }

  async getPhaseStats(): Promise<ApiResponse<any>> {
    return this.request('/phases/stats/overview');
  }

  // Admin methods
  async getAdminSettings(): Promise<ApiResponse<any>> {
    return this.request('/admin/settings');
  }

  async updateAdminSettings(settings: any): Promise<ApiResponse<any>> {
    return this.request('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  async emergencyStop(): Promise<ApiResponse<any>> {
    return this.request('/admin/emergency-stop', {
      method: 'POST',
    });
  }

  async resumeOperations(): Promise<ApiResponse<any>> {
    return this.request('/admin/resume-operations', {
      method: 'POST',
    });
  }

  async getDashboardData(): Promise<ApiResponse<any>> {
    return this.request('/admin/dashboard');
  }

  // Health check
  async healthCheck(): Promise<ApiResponse<any>> {
    return this.request('/health');
  }
}

export const apiClient = new ApiClient();
export default apiClient;