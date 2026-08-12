import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { Header } from './components/Header';
import { LandingPage } from './pages/LandingPage';
import { Simulator } from './pages/Simulator';
import { Playground } from './pages/Playground';
import { ArchitectureVisualizer } from './pages/ArchitectureVisualizer';
import { SystemStatus } from './pages/SystemStatus';
import { DeveloperConsole } from './pages/DeveloperConsole';
import { DocsPage } from './pages/DocsPage';
import { StressTest } from './pages/StressTest';

const MainContent = () => {
  const { activeTab } = useApp();

  switch (activeTab) {
    case 'overview':
      return <LandingPage />;
    case 'transaction':
      return <Simulator />;
    case 'stress':
      return <StressTest />;
    case 'api':
      return <Playground />;
    case 'architecture':
      return <ArchitectureVisualizer />;
    case 'system':
      return <SystemStatus />;
    case 'logs':
      return <DeveloperConsole />;
    case 'docs':
      return <DocsPage />;
    default:
      return <LandingPage />;
  }
};

export function App() {
  return (
    <AppProvider>
      <div className="min-h-screen bg-white text-slate-900 flex flex-col font-sans">
        <Header />
        <main className="flex-1 bg-slate-50/50">
          <MainContent />
        </main>

        <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs font-mono text-slate-500">
          ML Banking Platform — Engineering Console • Real-Time Fraud Detection Engine
        </footer>
      </div>
    </AppProvider>
  );
}

export default App;
