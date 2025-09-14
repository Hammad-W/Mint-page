# Comprehensive Test Cases for VNTG NFT Minting Platform

## Test Plan Overview

This document outlines comprehensive test cases to verify all critical functionality of the VNTG NFT minting platform, including NFT minting, phase management, wallet integration, and admin controls.

## 1. Core NFT Minting Functionality Tests

### Test Case 1.1: Basic NFT Minting Flow
**Objective**: Verify users can successfully mint NFTs from deployed collections
**Prerequisites**: 
- Phantom/Solflare wallet with Devnet SOL
- Collection is in active minting phase
- User is whitelisted (for GTD/FCFS phases)

**Test Steps**:
1. Navigate to collection mint page (e.g., `/mint/common`)
2. Connect Solana wallet (Phantom/Solflare)
3. Verify wallet connection shows green status
4. Check whitelist status shows eligible
5. Select mint quantity (1-5 based on tier limits)
6. Click "Mint" button
7. Approve transaction in wallet
8. Verify success notification appears
9. Check transaction on Solana Explorer
10. Verify NFT appears in wallet

**Expected Results**:
- ✅ Successful transaction completion
- ✅ NFT appears in connected wallet
- ✅ Transaction visible on explorer
- ✅ Mint count updated in admin panel

### Test Case 1.2: Multi-Collection Minting
**Objective**: Test minting from all four collection tiers
**Test Steps**:
1. Test minting from Common collection (0.594 SOL)
2. Test minting from Rare collection (0.9 SOL)
3. Test minting from Epic collection (1.62 SOL)
4. Test minting from Legendary collection (2.7 SOL)

**Expected Results**:
- ✅ All collections mint successfully
- ✅ Correct pricing for each tier
- ✅ Proper max wallet limits enforced

### Test Case 1.3: Mint Quantity Limits
**Objective**: Verify per-wallet limits are enforced
**Test Steps**:
1. Mint maximum allowed NFTs for each collection tier
2. Attempt to mint one more NFT
3. Verify error message appears

**Expected Results**:
- ✅ Minting stops at max limit
- ✅ Clear error message displayed

## 2. Phase Management System Tests

### Test Case 2.1: Phase Transition Testing
**Objective**: Verify GTD → FCFS → PUBLIC phase transitions work correctly

**Test Steps**:
1. Access admin panel at `/admin`
2. Navigate to Phase Management Dashboard
3. Select a collection (e.g., Common)
4. Set phase to GTD
5. Verify GTD pricing and whitelist requirements
6. Transition to FCFS phase
7. Verify FCFS pricing and access rules
8. Transition to PUBLIC phase
9. Verify public access and pricing

**Expected Results**:
- ✅ Phase transitions execute successfully
- ✅ Pricing updates correctly for each phase
- ✅ Access rules enforced per phase
- ✅ Phase history recorded

### Test Case 2.2: Automated Phase Transitions
**Objective**: Test time-based automatic phase transitions
**Test Steps**:
1. Set GTD phase with end time in 2 minutes
2. Wait for automatic transition to FCFS
3. Verify phase change occurred automatically
4. Check phase history shows automated transition

**Expected Results**:
- ✅ Automatic transition occurs at scheduled time
- ✅ UI updates reflect new phase

### Test Case 2.3: Phase Pricing Verification
**Objective**: Ensure correct pricing displays for each phase
**Test Steps**:
1. Check pricing in GTD phase (10% discount)
2. Check pricing in FCFS phase (10% discount)
3. Check pricing in PUBLIC phase (base price)
4. Verify discount badges display correctly

**Expected Results**:
- ✅ GTD: 0.594 SOL (vs 0.66 base) for Common
- ✅ FCFS: 0.594 SOL for Common
- ✅ PUBLIC: 0.66 SOL for Common
- ✅ Discount badges show "10% OFF"

## 3. Wallet Integration Tests

### Test Case 3.1: Wallet Connection Flow
**Objective**: Test wallet connection with different wallet types
**Test Steps**:
1. Test Phantom wallet connection
2. Test Solflare wallet connection
3. Test wallet disconnection/reconnection
4. Test network switching (if applicable)

**Expected Results**:
- ✅ Both wallet types connect successfully
- ✅ Wallet address displays correctly
- ✅ Reconnection works seamlessly

### Test Case 3.2: Transaction Error Handling
**Objective**: Test error scenarios during minting
**Test Steps**:
1. Attempt minting with insufficient SOL balance
2. Attempt minting when collection is paused
3. Attempt minting beyond wallet limits
4. Test transaction rejection in wallet

**Expected Results**:
- ✅ Clear error messages for each scenario
- ✅ No partial transactions or stuck states
- ✅ User can retry after fixing issues

## 4. Admin Panel Functionality Tests

### Test Case 4.1: Admin Authentication
**Objective**: Verify admin access controls work correctly
**Test Steps**:
1. Access `/admin` without admin wallet
2. Connect non-admin wallet
3. Connect admin wallet (from ADMIN_WALLETS list)
4. Verify admin panel access

**Expected Results**:
- ✅ Non-admin wallets blocked from admin panel
- ✅ Admin wallets get full access
- ✅ Proper permission messages displayed

### Test Case 4.2: Collection Management
**Objective**: Test admin collection controls
**Test Steps**:
1. Navigate to admin dashboard
2. Test pause/resume functionality for each collection
3. Test emergency pause (all collections)
4. Test collection reset functionality
5. Verify real-time status updates

**Expected Results**:
- ✅ Pause/resume works immediately
- ✅ Emergency pause affects all collections
- ✅ Status updates reflect changes instantly

### Test Case 4.3: Whitelist Management
**Objective**: Test whitelist admin controls
**Test Steps**:
1. Access Whitelist Manager in admin panel
2. Add test wallet addresses to GTD tier
3. Add test addresses to FCFS tier
4. Verify whitelist status from user perspective
5. Test bulk whitelist operations

**Expected Results**:
- ✅ Whitelist additions work correctly
- ✅ Users see updated whitelist status
- ✅ Tier-specific access enforced

## 5. Performance and Reliability Tests

### Test Case 5.1: Concurrent Minting Load Test
**Objective**: Test platform under simultaneous minting load
**Test Steps**:
1. Simulate multiple users minting simultaneously
2. Monitor transaction success rates
3. Check for any blockchain state conflicts
4. Verify all successful transactions recorded

**Expected Results**:
- ✅ High success rate (>95%) under normal load
- ✅ No duplicate NFT issues
- ✅ Accurate mint counting

### Test Case 5.2: Network Interruption Recovery
**Objective**: Test platform behavior during network issues
**Test Steps**:
1. Start minting transaction
2. Simulate network interruption
3. Restore network connection
4. Verify transaction status and recovery

**Expected Results**:
- ✅ Graceful handling of network issues
- ✅ Clear status messages during interruptions
- ✅ Proper transaction state recovery

## 6. Security and Edge Case Tests

### Test Case 6.1: Unauthorized Access Prevention
**Objective**: Verify security measures prevent unauthorized actions
**Test Steps**:
1. Attempt direct API calls to mint functions
2. Test localStorage manipulation attempts
3. Verify wallet signature requirements
4. Test admin function access without proper auth

**Expected Results**:
- ✅ All unauthorized attempts blocked
- ✅ Proper error messages for security violations
- ✅ No system state corruption from failed attempts

### Test Case 6.2: Data Integrity Tests
**Objective**: Ensure data consistency across platform
**Test Steps**:
1. Verify mint counts match blockchain state
2. Check phase status consistency
3. Validate whitelist data integrity
4. Test localStorage/blockchain sync

**Expected Results**:
- ✅ All data sources show consistent information
- ✅ No discrepancies between UI and blockchain
- ✅ Proper error handling for sync issues

## 7. User Experience Tests

### Test Case 7.1: Mobile Responsiveness
**Objective**: Test platform functionality on mobile devices
**Test Steps**:
1. Access platform on mobile browser
2. Test wallet connection (mobile wallet apps)
3. Test minting flow on mobile
4. Verify UI elements display correctly

**Expected Results**:
- ✅ Responsive design works on mobile
- ✅ Mobile wallet integration functional
- ✅ Touch interactions work properly

### Test Case 7.2: Error Message Clarity
**Objective**: Verify all error messages are user-friendly
**Test Steps**:
1. Trigger various error conditions
2. Evaluate error message clarity
3. Test error recovery paths
4. Verify help text availability

**Expected Results**:
- ✅ All errors have clear, actionable messages
- ✅ Users understand how to resolve issues
- ✅ Help documentation accessible

## 8. Integration Tests

### Test Case 8.1: Solana Explorer Integration
**Objective**: Test transaction visibility on Solana Explorer
**Test Steps**:
1. Complete successful mint transaction
2. Click "View Transaction" link
3. Verify transaction details on explorer
4. Check NFT metadata appears correctly

**Expected Results**:
- ✅ Explorer links work correctly
- ✅ Transaction details accurate
- ✅ NFT metadata properly displayed

### Test Case 8.2: Candy Machine Integration
**Objective**: Verify candy machine interactions work correctly
**Test Steps**:
1. Check candy machine state loading
2. Verify live/pause status detection
3. Test mint counting accuracy
4. Validate supply tracking

**Expected Results**:
- ✅ Candy machine state loads correctly
- ✅ Status changes reflected immediately
- ✅ Accurate supply counting

## Test Execution Checklist

### Pre-Test Setup
- [ ] Ensure dev server running (`npm start`)
- [ ] Verify wallet has sufficient Devnet SOL
- [ ] Clear browser localStorage
- [ ] Check candy machine deployments active

### Critical Path Tests (Must Pass)
- [ ] Test Case 1.1: Basic NFT Minting Flow
- [ ] Test Case 2.1: Phase Transition Testing
- [ ] Test Case 3.1: Wallet Connection Flow
- [ ] Test Case 4.1: Admin Authentication
- [ ] Test Case 6.1: Unauthorized Access Prevention

### Extended Tests (Should Pass)
- [ ] All remaining test cases
- [ ] Performance under load
- [ ] Mobile responsiveness
- [ ] Error handling scenarios

### Post-Test Verification
- [ ] No console errors
- [ ] All transactions visible on explorer
- [ ] Admin panel shows accurate data
- [ ] LocalStorage state consistent

## Success Criteria

The platform is considered fully functional when:
1. **100% of Critical Path Tests pass**
2. **>90% of Extended Tests pass**
3. **No security vulnerabilities detected**
4. **Performance meets acceptable thresholds**
5. **User experience is smooth and intuitive**

## Test Environment Requirements

- **Network**: Solana Devnet
- **Wallets**: Phantom, Solflare (with test SOL)
- **Browser**: Chrome/Firefox (latest versions)
- **Admin Access**: Wallet in ADMIN_WALLETS configuration
- **Collections**: All four tiers deployed and active

## Automated Testing Commands

```bash
# Start development server
cd frontend && npm start

# Run unit tests
cd frontend && npm test

# Build production version
cd frontend && npm run build

# Type checking
cd frontend && npx tsc --noEmit
```

This comprehensive test plan ensures all critical functionality of the VNTG NFT minting platform works correctly before production deployment.