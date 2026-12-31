import { Suspense, lazy, useEffect, useState } from 'react';
import { LoginScreen } from './components/common/LoginScreen';
import { ViewSkeleton } from './components/common/ViewSkeleton';
import { ApiUser, apiRequest } from './utils/api';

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
  const [user, setUser] = useState<ApiUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    apiRequest<{ user: ApiUser }>('/api/auth/me')
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => setUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    const roleModule: ActiveModule = user.role === 'Main Admin' ? 'admin' : 'bm';
    const path = roleModule === 'admin' ? '/admin/dashboard' : '/bm/dashboard';
    if (resolveModule(window.location.pathname) !== roleModule) {
      window.history.replaceState(null, '', path);
    }
    setModuleKey(roleModule);
  }, [user]);

  useEffect(() => {
    const syncModule = () => setModuleKey(resolveModule(window.location.pathname));
    window.addEventListener('popstate', syncModule);
    return () => window.removeEventListener('popstate', syncModule);
  }, []);

  if (checkingSession) return <ModuleLoadingShell />;
  if (!user) return <LoginScreen onLogin={setUser} />;

  const roleModule: ActiveModule = user.role === 'Main Admin' ? 'admin' : 'bm';

  return (
    <Suspense fallback={<ModuleLoadingShell />}>
      {roleModule === 'bm' ? <LazyBranchModule user={user} /> : <LazyAdminModule user={user} />}
    </Suspense>
  );
}
