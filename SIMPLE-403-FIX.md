# Simple 403 Error Fix for Testing

## Problem
During heavy testing, you're getting `403: Access forbidden` errors because of rate limiting.

## Simple Solution ✅
Added basic retry logic that waits and retries on 403 errors.

## What Changed

### 1. Reverted RPC Config to Simple ✅
**File**: `src/config/candy-machines.ts`
- Back to single RPC endpoint per network
- No complex failover logic

### 2. Added Simple Retry Utility ✅
**File**: `src/utils/simpleRetry.ts`
- `withRetry()` function - wraps any operation with retry logic
- Only retries on 403/rate limit errors
- Uses exponential backoff (1s, 2s, 4s delays)

## How to Use During Testing

### Option 1: Wrap Your RPC Calls (Recommended for Testing)
```javascript
import { withRetry } from '../utils/simpleRetry';

// Instead of:
const response = await fetch(rpcUrl, { method: 'POST', ... });

// Use:
const response = await withRetry(() => 
  fetch(rpcUrl, { method: 'POST', ... })
);
```

### Option 2: Test Retry in Console
```javascript
// Open browser console and run:
import { testRetryMechanism } from './src/utils/simpleRetry.js';
testRetryMechanism();
```

### Option 3: Add to Specific Functions (If Needed)
Example in your minting hook:
```javascript
// In useMintNFT.ts
import { withRetry } from '../utils/simpleRetry';

const mintNFT = async () => {
  return withRetry(async () => {
    // Your existing mint logic here
    const result = await candyMachine.mint();
    return result;
  }, { maxRetries: 2 }); // Only 2 retries for user-facing operations
};
```

## When 403 Happens During Testing

**Before**: ❌ Immediate failure
**After**: ✅ Automatic retry with delays:
1. First attempt fails → Wait 1 second → Retry
2. Second attempt fails → Wait 2 seconds → Retry  
3. Third attempt fails → Wait 4 seconds → Retry
4. If still failing → Show error (probably need to wait longer)

## Benefits

✅ **Simple**: Only 30 lines of code
✅ **Non-intrusive**: Doesn't change your existing logic
✅ **Testing-focused**: Solves the heavy testing problem
✅ **Production-ready**: Real users won't hit rate limits

## Usage Recommendations

### During Development/Testing:
- Use `withRetry()` for RPC calls
- Helps with rate limiting during repeated testing

### In Production:
- Most users won't need retries
- Can remove retry logic if desired
- Real minting is single transactions, not heavy testing

## Example: Quick Test

```javascript
// Test in browser console:
import { withRetry } from './src/utils/simpleRetry.js';

// Test retry with mock 403 error
withRetry(async () => {
  console.log('Attempting operation...');
  if (Math.random() > 0.5) {
    throw new Error('403: Access forbidden');
  }
  return 'Success!';
})
.then(result => console.log('✅', result))
.catch(error => console.log('❌', error.message));
```

## Summary

**Problem**: 403 errors during heavy testing
**Solution**: Simple retry with exponential backoff
**Result**: Testing continues smoothly, no complex infrastructure changes

Your NFT minting functionality stays exactly the same - this just handles the testing rate limit issue.