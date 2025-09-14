// SECURE Authentication Service - PRODUCTION READY
// REPLACES: All localStorage dependencies with secure cookie-based authentication
import { apiClient } from './apiClient';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

export interface AuthState {
  isAuthenticated: boolean;
  sessionId: string | null;
  role: string | null;
  expiresAt: number | null;
  csrfToken: string | null;
}

class AuthService {
  private static instance: AuthService;
  private authState: AuthState = {
    isAuthenticated: false,
    sessionId: null,
    role: null,
    expiresAt: null,
    csrfToken: null
  };

  private constructor() {
    this.initializeSecureAuth();
  }

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  // SECURE INITIALIZATION: Replace localStorage loading with session verification
  private async initializeSecureAuth(): Promise<void> {
    try {
      console.log('🔐 Initializing secure admin authentication...');
      
      // Check if we have session cookies (server-side authentication)
      const sessionValid = await this.verifySecureSession();
      
      if (sessionValid) {
        console.log('✅ Secure session restored from cookies');
      } else {
        console.log('ℹ️ No valid session found');
        this.clearAuth();
      }
    } catch (error) {
      console.error('❌ Failed to initialize secure auth:', error);
      this.clearAuth();
    }
  }

  // SECURE SESSION VERIFICATION: Replace localStorage token validation
  private async verifySecureSession(): Promise<boolean> {
    try {
      // Call secure session verification endpoint (uses httpOnly cookies)
      const response = await fetch(`${API_BASE_URL}/admin-auth/verify`, {
        method: 'GET',
        credentials: 'include', // Include httpOnly cookies
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.data.valid) {
          // Update auth state with session info (no localStorage needed)
          this.authState = {
            isAuthenticated: true,
            sessionId: data.data.session.id,
            role: data.data.session.role,
            expiresAt: data.data.session.expiresAt,
            csrfToken: this.getCsrfTokenFromCookie()
          };
          
          // Set CSRF token for API calls
          if (this.authState.csrfToken) {
            apiClient.setCsrfToken(this.authState.csrfToken);
          }
          
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error('Session verification failed:', error);
      return false;
    }
  }

  // Get CSRF token from cookie (readable cookie, not httpOnly)
  private getCsrfTokenFromCookie(): string | null {
    const cookieValue = document.cookie
      .split('; ')
      .find(row => row.startsWith('csrf_token='));
    
    return cookieValue ? cookieValue.split('=')[1] || null : null;
  }

  // SECURE AUTH CLEARING: No localStorage to clear
  private clearAuth(): void {
    this.authState = {
      isAuthenticated: false,
      sessionId: null,
      role: null,
      expiresAt: null,
      csrfToken: null
    };
    
    // Clear API client CSRF token
    apiClient.removeCsrfToken();
    
    console.log('🧹 Authentication state cleared (secure mode)');
  }

  // SECURE LOGIN: Uses httpOnly cookies instead of localStorage tokens
  public async login(password: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('🔐 Attempting secure admin login...');
      
      // Call secure login endpoint
      const response = await fetch(`${API_BASE_URL}/admin-auth/login`, {
        method: 'POST',
        credentials: 'include', // Include cookies for session management
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password })
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        // Update auth state with session info (cookies set by server)
        this.authState = {
          isAuthenticated: true,
          sessionId: data.data.sessionId,
          role: data.data.role,
          expiresAt: data.data.expiresAt,
          csrfToken: data.data.csrfToken
        };
        
        // Set CSRF token for future API calls
        if (this.authState.csrfToken) {
          apiClient.setCsrfToken(this.authState.csrfToken);
        }
        
        console.log('✅ Secure admin login successful');
        return { success: true };
      } else {
        console.error('❌ Secure login failed:', data.error);
        return { 
          success: false, 
          error: data.error || 'Authentication failed' 
        };
      }
    } catch (error) {
      console.error('💥 Secure login error:', error);
      return { 
        success: false, 
        error: 'Network error or server unavailable' 
      };
    }
  }

  // SECURE LOGOUT: Clears server-side session and cookies
  public async logout(): Promise<void> {
    try {
      console.log('🚪 Secure admin logout...');
      
      // Call secure logout endpoint (clears server session)
      const response = await fetch(`${API_BASE_URL}/admin-auth/logout`, {
        method: 'POST',
        credentials: 'include', // Include session cookies
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'X-CSRF-Token': this.authState.csrfToken || ''
        }
      });
      
      if (response.ok) {
        console.log('✅ Server session cleared');
      } else {
        console.warn('⚠️ Server logout failed, clearing local state anyway');
      }
    } catch (error) {
      console.error('❌ Logout error:', error);
      // Continue with local cleanup even if server call fails
    } finally {
      // Always clear local auth state
      this.clearAuth();
      console.log('🚪 Secure logout completed');
    }
  }

  // SECURE AUTH CHECK: Uses session validation instead of localStorage expiry
  public isAuthenticated(): boolean {
    if (!this.authState.isAuthenticated || !this.authState.expiresAt) {
      return false;
    }
    
    // Check local expiry (backup check)
    if (Date.now() > this.authState.expiresAt) {
      this.clearAuth();
      return false;
    }
    
    return true;
  }

  // Get current auth state (no sensitive tokens exposed)
  public getAuthState(): AuthState {
    return { 
      isAuthenticated: this.authState.isAuthenticated,
      sessionId: this.authState.sessionId,
      role: this.authState.role,
      expiresAt: this.authState.expiresAt,
      csrfToken: null // Never expose CSRF token in state
    };
  }

  // SECURE SESSION VERIFICATION: Uses cookie-based session validation
  public async verifyToken(): Promise<boolean> {
    if (!this.authState.sessionId) return false;
    
    try {
      const response = await fetch(`${API_BASE_URL}/admin-auth/verify`, {
        method: 'GET',
        credentials: 'include', // Include httpOnly cookies
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const isValid = data.success && data.data?.valid === true;
        
        if (!isValid) {
          this.clearAuth();
        }
        
        return isValid;
      }
      
      this.clearAuth();
      return false;
    } catch (error) {
      console.error('Session verification failed:', error);
      this.clearAuth();
      return false;
    }
  }

  // ADDITIONAL SECURE METHODS

  // Get session status with detailed info
  public async getSessionStatus(): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/admin-auth/session-status`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        return await response.json();
      }
      
      return null;
    } catch (error) {
      console.error('Failed to get session status:', error);
      return null;
    }
  }

  // Refresh session if needed
  public async refreshSession(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/admin-auth/refresh-session`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'X-CSRF-Token': this.authState.csrfToken || ''
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success) {
          this.authState.expiresAt = data.data.expiresAt;
          console.log('✅ Session refreshed successfully');
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error('Session refresh failed:', error);
      return false;
    }
  }
}

export const authService = AuthService.getInstance();