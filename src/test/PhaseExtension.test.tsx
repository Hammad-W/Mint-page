/**
 * FRONTEND PHASE EXTENSION TEST SUITE
 * Tests for PhaseManager component phase extension functionality
 * Validates: UI interactions, real-time updates, input validation, error handling
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { PhaseManager } from '../admin/components/PhaseManager';
import { useAdminAuth } from '../admin/hooks/useAdminAuth';

// Mock dependencies
jest.mock('../admin/hooks/useAdminAuth');
jest.mock('../services/apiClient');

// Mock fetch API
global.fetch = jest.fn();

const mockUseAdminAuth = {
  adminWallet: 'test-admin-wallet',
  checkPermission: jest.fn().mockReturnValue(true),
  logSecurityEvent: jest.fn()
};

beforeEach(() => {
  (useAdminAuth as jest.Mock).mockReturnValue(mockUseAdminAuth);
  (global.fetch as jest.Mock).mockClear();
});

describe('PhaseManager Extension UI Tests', () => {

  const mockSuccessResponse = {
    success: true,
    data: {
      action: 'phase_extended',
      collection: 'common',
      phase: 'GTD',
      extension_minutes: 60,
      old_start_time: '2025-01-13T10:00:00Z',
      new_start_time: '2025-01-13T09:00:00Z',
      new_effective_end_time: '2025-01-15T09:00:00Z',
      message: 'GTD phase extended by 60 minutes'
    }
  };

  describe('✅ UI INTERACTION TESTS', () => {

    test('Should display extension dropdown when Extend button is clicked', async () => {
      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      await waitFor(() => {
        expect(screen.getByText('Extend Phase Duration')).toBeInTheDocument();
        expect(screen.getByText('+30 minutes')).toBeInTheDocument();
        expect(screen.getByText('+1 hour')).toBeInTheDocument();
        expect(screen.getByText('+2 hours')).toBeInTheDocument();
        expect(screen.getByText('+6 hours')).toBeInTheDocument();
        expect(screen.getByText('+12 hours')).toBeInTheDocument();
        expect(screen.getByText('Custom Extend')).toBeInTheDocument();
      });
    });

    test('Should hide extension dropdown when clicked outside', async () => {
      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      await waitFor(() => {
        expect(screen.getByText('Extend Phase Duration')).toBeInTheDocument();
      });
      
      // Click outside
      fireEvent.click(document.body);
      
      await waitFor(() => {
        expect(screen.queryByText('Extend Phase Duration')).not.toBeInTheDocument();
      });
    });

    test('Should call API with correct parameters when preset button clicked', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const oneHourButton = await screen.findByText('+1 hour');
      fireEvent.click(oneHourButton);
      
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/admin/extend-phase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            collection: expect.any(String),
            extension_minutes: 60
          })
        });
      });
    });

    test('Should handle custom extension input correctly', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const customInput = await screen.findByPlaceholderText('Custom minutes');
      await userEvent.type(customInput, '150');
      
      const customExtendButton = screen.getByText('Custom Extend');
      fireEvent.click(customExtendButton);
      
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/admin/extend-phase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            collection: expect.any(String),
            extension_minutes: 150
          })
        });
      });
    });

  });

  describe('❌ INPUT VALIDATION TESTS', () => {

    test('Should reject custom extension with invalid input', async () => {
      window.alert = jest.fn();
      
      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const customInput = await screen.findByPlaceholderText('Custom minutes');
      await userEvent.type(customInput, 'invalid');
      
      const customExtendButton = screen.getByText('Custom Extend');
      fireEvent.click(customExtendButton);
      
      expect(window.alert).toHaveBeenCalledWith('Please enter a valid number of minutes');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('Should reject custom extension with zero minutes', async () => {
      window.alert = jest.fn();
      
      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const customInput = await screen.findByPlaceholderText('Custom minutes');
      await userEvent.type(customInput, '0');
      
      const customExtendButton = screen.getByText('Custom Extend');
      fireEvent.click(customExtendButton);
      
      expect(window.alert).toHaveBeenCalledWith('Please enter a valid number of minutes');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('Should reject custom extension with negative minutes', async () => {
      window.alert = jest.fn();
      
      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const customInput = await screen.findByPlaceholderText('Custom minutes');
      await userEvent.type(customInput, '-30');
      
      const customExtendButton = screen.getByText('Custom Extend');
      fireEvent.click(customExtendButton);
      
      expect(window.alert).toHaveBeenCalledWith('Please enter a valid number of minutes');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('Should enforce maximum input limit (1440 minutes)', async () => {
      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const customInput = await screen.findByPlaceholderText('Custom minutes');
      expect(customInput).toHaveAttribute('max', '1440');
    });

  });

  describe('✅ SUCCESS FEEDBACK TESTS', () => {

    test('Should display success message after successful extension', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const oneHourButton = await screen.findByText('+1 hour');
      fireEvent.click(oneHourButton);
      
      await waitFor(() => {
        expect(screen.getByText(/COMMON phase extended by 1h/)).toBeInTheDocument();
      });
    });

    test('Should clear custom input after successful extension', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const customInput = await screen.findByPlaceholderText('Custom minutes');
      await userEvent.type(customInput, '90');
      
      const customExtendButton = screen.getByText('Custom Extend');
      fireEvent.click(customExtendButton);
      
      await waitFor(() => {
        expect(customInput).toHaveValue('');
      });
    });

    test('Should hide extension menu after successful extension', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const thirtyMinButton = await screen.findByText('+30 minutes');
      fireEvent.click(thirtyMinButton);
      
      await waitFor(() => {
        expect(screen.queryByText('Extend Phase Duration')).not.toBeInTheDocument();
      });
    });

  });

  describe('❌ ERROR HANDLING TESTS', () => {

    test('Should display error message when API call fails', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve({
          success: false,
          error: 'Cannot extend PUBLIC phase'
        })
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const twoHourButton = await screen.findByText('+2 hours');
      fireEvent.click(twoHourButton);
      
      await waitFor(() => {
        expect(screen.getByText('Failed to extend phase: Cannot extend PUBLIC phase')).toBeInTheDocument();
      });
    });

    test('Should display network error message when fetch fails', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const sixHourButton = await screen.findByText('+6 hours');
      fireEvent.click(sixHourButton);
      
      await waitFor(() => {
        expect(screen.getByText('Network error: Failed to extend phase')).toBeInTheDocument();
      });
    });

    test('Should disable extension buttons during API call', async () => {
      let resolvePromise: (value: any) => void;
      const slowPromise = new Promise(resolve => {
        resolvePromise = resolve;
      });
      
      (global.fetch as jest.Mock).mockReturnValueOnce(slowPromise);

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const twelveHourButton = await screen.findByText('+12 hours');
      fireEvent.click(twelveHourButton);
      
      await waitFor(() => {
        expect(extendButton).toBeDisabled();
      });
      
      // Resolve the promise to clean up
      resolvePromise!({ json: () => Promise.resolve(mockSuccessResponse) });
    });

  });

  describe('🔐 PERMISSION TESTS', () => {

    test('Should show permission error when user lacks extension rights', async () => {
      mockUseAdminAuth.checkPermission.mockReturnValue(false);

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const oneHourButton = await screen.findByText('+1 hour');
      fireEvent.click(oneHourButton);
      
      await waitFor(() => {
        expect(screen.getByText('Insufficient permissions for phase extension')).toBeInTheDocument();
      });
      
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('Should log security event for successful extension', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      mockUseAdminAuth.checkPermission.mockReturnValue(true);

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const twoHourButton = await screen.findByText('+2 hours');
      fireEvent.click(twoHourButton);
      
      await waitFor(() => {
        expect(mockUseAdminAuth.logSecurityEvent).toHaveBeenCalledWith({
          type: 'admin_action',
          details: {
            action: 'extend_phase',
            collection: expect.any(String),
            extension_minutes: 120,
            result: mockSuccessResponse.data
          },
          severity: 'medium'
        });
      });
    });

  });

  describe('⚡ REAL-TIME UPDATE TESTS', () => {

    test('Should trigger phase extension event after successful extension', async () => {
      const eventListener = jest.fn();
      window.addEventListener('admin-phase-extension', eventListener);

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const oneHourButton = await screen.findByText('+1 hour');
      fireEvent.click(oneHourButton);
      
      await waitFor(() => {
        expect(eventListener).toHaveBeenCalledWith(
          expect.objectContaining({
            detail: {
              collection: expect.any(String),
              extension_minutes: 60,
              new_end_time: '2025-01-15T09:00:00Z',
              phase: 'GTD'
            }
          })
        );
      });

      window.removeEventListener('admin-phase-extension', eventListener);
    });

    test('Should refresh phase data after successful extension', async () => {
      const mockLoadPhaseConfigurations = jest.fn();
      
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockSuccessResponse)
      });

      // Mock the loadPhaseConfigurations method
      const originalComponent = PhaseManager;
      jest.spyOn(originalComponent.prototype, 'loadPhaseConfigurations').mockImplementation(mockLoadPhaseConfigurations);

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const thirtyMinButton = await screen.findByText('+30 minutes');
      fireEvent.click(thirtyMinButton);
      
      await waitFor(() => {
        expect(mockLoadPhaseConfigurations).toHaveBeenCalled();
      });
    });

  });

  describe('🎨 UI STATE TESTS', () => {

    test('Should show loading state during extension', async () => {
      let resolvePromise: (value: any) => void;
      const slowPromise = new Promise(resolve => {
        resolvePromise = resolve;
      });
      
      (global.fetch as jest.Mock).mockReturnValueOnce(slowPromise);

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const oneHourButton = await screen.findByText('+1 hour');
      fireEvent.click(oneHourButton);
      
      // Check for loading indicators
      await waitFor(() => {
        expect(extendButton).toHaveClass('disabled:bg-gray-600');
      });
      
      // Resolve the promise to clean up
      resolvePromise!({ json: () => Promise.resolve(mockSuccessResponse) });
    });

    test('Should maintain dropdown state during failed extension', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve({
          success: false,
          error: 'Extension failed'
        })
      });

      render(<PhaseManager />);
      
      const extendButton = screen.getByText('Extend ⏱️');
      fireEvent.click(extendButton);
      
      const sixHourButton = await screen.findByText('+6 hours');
      fireEvent.click(sixHourButton);
      
      await waitFor(() => {
        // Dropdown should remain open after error
        expect(screen.getByText('Extend Phase Duration')).toBeInTheDocument();
      });
    });

  });

});