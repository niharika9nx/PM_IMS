import { Suspense, lazy, useEffect, useState } from 'react';
import { ViewSkeleton } from './components/common/ViewSkeleton';

// Strictly isolated role modules — loaded independently based on URL prefix
const LazyAdminModule = lazy(() =>
  import('./modules/admin/AdminModule').then((m) => ({ default: m.AdminModule }))
);

const LazyBranchModule = lazy(() =>
  import('./modules/bm/BranchModule').then((m) => ({ default: m.BranchModule }))
);

type ActiveModule = 'admin' | 'bm';

function resolveModule(pathname: string): ActiveModule {
  const clean = pathname.toLowerCase();
  if (clean === '/bm' || clean.startsWith('/bm/')) {
    return 'bm';
  }
  return 'admin';
}

function ModuleLoadingShell() {
  return (
    <div className="min-h-screen bg-[#F2F0E7] p-6 sm:p-8 flex flex-col justify-start">
      <div className="max-w-[1440px] w-full mx-auto">
        <ViewSkeleton />
      </div>
    </div>
  );
}

export default function App() {
  const [moduleKey, setModuleKey] = useState<ActiveModule>(() =>
    resolveModule(window.location.pathname)
  );

  useEffect(() => {
    const syncModule = () => setModuleKey(resolveModule(window.location.pathname));
    window.addEventListener('popstate', syncModule);
    return () => window.removeEventListener('popstate', syncModule);
  }, []);

  return (
    <Suspense fallback={<ModuleLoadingShell />}>
      {moduleKey === 'bm' ? <LazyBranchModule /> : <LazyAdminModule />}
    </Suspense>
  );
}
