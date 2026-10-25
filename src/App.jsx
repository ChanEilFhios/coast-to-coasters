import React, { useState, useEffect } from 'react';
import LayoutShell from './components/LayoutShell';

export default function App() {
  const [activeRoute, setActiveRoute] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return hash || 'dashboard';
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash) setActiveRoute(hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (routeId) => {
    setActiveRoute(routeId);
    window.location.hash = routeId;
  };

  return (
    <LayoutShell activeRoute={activeRoute} onNavigate={navigateTo}>
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-center text-slate-300">
        <h2 className="text-2xl font-bold text-white mb-2 capitalize">
          {activeRoute} View
        </h2>
        <p className="text-base text-slate-400 max-w-md mx-auto">
          Layout Shell, GPS Quick-Log Banner, and responsive navigation active.
          Ready for View components.
        </p>
      </div>
    </LayoutShell>
  );
}
