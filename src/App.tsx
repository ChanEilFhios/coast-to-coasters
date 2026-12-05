import AppShell from './ui/layout/AppShell';
import { navigateUrlState, useUrlState } from './ui/shared/useUrlRoute';

export default function App() {
  const urlState = useUrlState();
  return <AppShell urlState={urlState} onNavigate={navigateUrlState} />;
}
