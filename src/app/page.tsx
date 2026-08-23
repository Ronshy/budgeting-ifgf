'use client';

import React from 'react';
import { AppProvider, useApp } from '@/context/AppContext';
import { LoginPage } from '@/components/auth/LoginPage';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { DashboardContent } from '@/components/dashboard/DashboardContent';
import { POSection } from '@/components/dashboard/POSection';
import { LPJSection } from '@/components/dashboard/LPJSection';
import { ProfileSection } from '@/components/dashboard/ProfileSection';
import { SettingsSection } from '@/components/dashboard/SettingsSection';
import { RoleSection } from '@/components/dashboard/RoleSection';
import { UserSection } from '@/components/dashboard/UserSection';

function AppContent() {
  const { isLoggedIn, activeMenu } = useApp();

  if (!isLoggedIn) {
    return <LoginPage />;
  }

  const sections: Record<string, React.ReactNode> = {
    dashboard: <DashboardContent />,
    po:        <POSection />,
    lpj:       <LPJSection />,
    profile:   <ProfileSection />,
    users:     <UserSection />,
    role:      <RoleSection />,
    settings:  <SettingsSection />,
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', background: '#f8fafc' }}>
      <Sidebar />
      <main style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: '32px 36px' }}>
        {sections[activeMenu] ?? <DashboardContent />}
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
