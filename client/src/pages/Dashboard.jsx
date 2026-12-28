import { useAuth } from '../auth/AuthContext.jsx';
import { Empty } from '../components/States.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  return (
    <>
      <h1>Dashboard</h1>
      <p>Welcome, {user.fullName}.</p>
      <Empty>Nothing to show yet.</Empty>
    </>
  );
}
