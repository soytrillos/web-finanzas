/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './auth-context';
import { StoreProvider } from './store';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Gastos } from './components/Gastos';
import { Deudas } from './components/Deudas';
import { Simulador } from './components/Simulador';
import { Proyecciones } from './components/Proyecciones';
import { Capacidad } from './components/Capacidad';
import { Ingresos } from './components/Ingresos';
import { Metas } from './components/Metas';
import { Patrimonio } from './components/Patrimonio';
import { Fiscal } from './components/Fiscal';
import { Insights } from './components/Insights';
import { Aprende } from './components/Aprende';
import { PrimaStrategy } from './components/PrimaStrategy';
import { Login } from './components/Login';

function AppContent() {
  const [currentPath, setCurrentPath] = useState('dashboard');

  const renderContent = () => {
    switch (currentPath) {
      case 'dashboard': return <Dashboard onNavigate={setCurrentPath} />;
      case 'ingresos': return <Ingresos />;
      case 'prima': return <PrimaStrategy />;
      case 'gastos': return <Gastos />;
      case 'deudas': return <Deudas />;
      case 'metas': return <Metas />;
      case 'patrimonio': return <Patrimonio />;
      case 'fiscal': return <Fiscal />;
      case 'insights': return <Insights />;
      case 'simulador': return <Simulador />;
      case 'proyecciones': return <Proyecciones />;
      case 'capacidad': return <Capacidad />;
      case 'aprende': return <Aprende />;
      default: return <Dashboard />;
    }
  };

  return (
    <Layout currentPath={currentPath} onNavigate={setCurrentPath}>
      {renderContent()}
    </Layout>
  );
}

function AuthGate() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f8fafc] to-[#eef2ff] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-[#635bff]/30 border-t-[#635bff] rounded-full animate-spin" />
          <p className="text-sm text-[#425466] font-medium">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
