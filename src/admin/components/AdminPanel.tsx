// admin/components/AdminPanel.tsx - Main Admin Panel Router
import React from 'react';
import { AdminAuth } from './AdminAuth';
import { AdminLayout } from './AdminLayout';

export const AdminPanel: React.FC = () => {
  return (
    <AdminAuth>
      <AdminLayout />
    </AdminAuth>
  );
};