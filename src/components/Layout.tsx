import React, { useState } from 'react';
import { LayoutDashboard, Receipt, CreditCard, Calculator, TrendingUp, Menu, X, Scale, LogOut, Wallet, Target, Landmark, FileText, BarChart3, GraduationCap, Gift } from 'lucide-react';
import { Asistente } from './Asistente';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useAuth } from '../auth-context';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LayoutProps {
  children: React.ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Layout({ children, currentPath, onNavigate }: LayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ingresos', label: 'Ingresos', icon: Wallet },
    { id: 'prima', label: 'Prima', icon: Gift },
    { id: 'gastos', label: 'Gastos', icon: Receipt },
    { id: 'deudas', label: 'Deudas', icon: CreditCard },
    { id: 'metas', label: 'Metas', icon: Target },
    { id: 'patrimonio', label: 'Patrimonio', icon: Landmark },
    { id: 'fiscal', label: 'Fiscal DIAN', icon: FileText },
    { id: 'insights', label: 'Insights IA', icon: BarChart3 },
    { id: 'simulador', label: 'Simulador de Cuotas', icon: Calculator },
    { id: 'capacidad', label: 'Endeudamiento', icon: Scale },
    { id: 'proyecciones', label: 'Proyecciones', icon: TrendingUp },
    { id: 'aprende', label: 'Aprende', icon: GraduationCap },
  ];

  const handleNavigate = (path: string) => {
    onNavigate(path);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex h-screen bg-[#f6f9fc] text-[#425466] font-sans overflow-hidden">
      
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-[#e2e8f0] flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#635bff] flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-white" />
          </div>
          <span className="font-semibold text-[#0a2540] text-lg tracking-tight">Finanzas</span>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-[#425466] hover:bg-[#f6f9fc] rounded-lg"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-[#e2e8f0] flex flex-col transition-transform duration-300 ease-in-out md:relative md:translate-x-0",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 flex items-center gap-2 hidden md:flex">
          <div className="w-8 h-8 rounded-lg bg-[#635bff] flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-white" />
          </div>
          <span className="font-semibold text-[#0a2540] text-lg tracking-tight">Finanzas</span>
        </div>
        
        <div className="md:hidden p-4 flex justify-end">
          <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-[#425466] hover:bg-[#f6f9fc] rounded-lg">
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPath === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-[#f6f9fc] text-[#635bff]" 
                    : "text-[#425466] hover:bg-[#f6f9fc] hover:text-[#0a2540]"
                )}
              >
                <Icon className={cn("w-5 h-5", isActive ? "text-[#635bff]" : "text-[#8792a2]")} />
                {item.label}
              </button>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-[#e2e8f0] space-y-2">
          <div className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#425466]">
            <div className="w-8 h-8 rounded-full bg-[#635bff] flex items-center justify-center text-white font-bold text-xs">
              {user?.username?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <span className="truncate">{user?.username ?? 'Usuario'}</span>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-[#8792a2] hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 md:hidden" 
          onClick={() => setIsMobileMenuOpen(false)} 
        />
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-auto h-full pt-16 md:pt-0">
        <div className="max-w-6xl mx-auto p-4 md:p-8">
          {children}
        </div>
      </main>

      {/* Floating AI Assistant */}
      <Asistente />
    </div>
  );
}
