// Simple Retry Utility for RPC Calls
// Handles 403 errors during testing with basic retry logic

/**
 * Simple retry wrapper for RPC calls during testing
 * Retries on 403 errors with exponential backoff
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: {
    maxRetries?: number;
    baseDelay?: number;
    maxDelay?: number;
  } = {}
): Promise<T> {
  const { maxRetries = 3, baseDelay = 1000, maxDelay = 5000 } = options;
  
  let lastError: any;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      
      // Only retry on specific errors
      const shouldRetry = 
        attempt < maxRetries && 
        (error.message?.includes('403') || 
         error.message?.includes('rate limit') ||
         error.message?.includes('Too Many Requests'));
      
      if (!shouldRetry) {
        throw error;
      }
      
      // Calculate delay with exponential backoff
      const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      
      console.log(`⏳ Retry ${attempt + 1}/${maxRetries} after 403 error, waiting ${delay}ms...`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

/**
 * Simple fetch wrapper with retry for RPC calls
 */
export async function fetchWithRetry(url: string, options: RequestInit = {}) {
  return withRetry(
    () => fetch(url, options),
    { maxRetries: 2, baseDelay: 1000 }
  );
}

/**
 * Console helper to test retry functionality
 */
export function testRetryMechanism() {
  console.log('🧪 Testing retry mechanism...');
  
  // Test with a failing operation
  const failingOperation = async () => {
    if (Math.random() > 0.3) {
      throw new Error('403: Access forbidden');
    }
    return 'Success!';
  };
  
  withRetry(failingOperation, { maxRetries: 3 })
    .then(result => console.log('✅ Retry test passed:', result))
    .catch(error => console.log('❌ Retry test failed:', error.message));
}