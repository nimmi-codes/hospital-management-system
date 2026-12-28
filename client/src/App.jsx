import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import { ErrorState, Loading } from './components/States.jsx';
import { PAGES } from './pages.js';
import Login from './pages/Login.jsx';

export default function App() {
  const { status, error, user, reload } = useAuth();

  if (status === 'loading') return <Loading />;
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />;
  if (status === 'signedOut') return <Login />;

  const allowed = user.mustChangePassword
    ? PAGES.filter((page) => page.path === '/change-password')
    : PAGES.filter(({ permissions }) => !permissions || permissions.some((p) => user.permissions.includes(p)));

  return (
    <Layout pages={allowed}>
      <Routes>
        {allowed.map(({ path, component: Page }) => (
          <Route key={path} path={path} element={<Page />} />
        ))}
        <Route path="*" element={<Navigate to={allowed[0].path} replace />} />
      </Routes>
    </Layout>
  );
}
