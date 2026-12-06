import { useAppRole } from '../AppRoot';
import { CustomerHomeScreen } from './CustomerHomeScreen';
import { ProHomeScreen } from './ProHomeScreen';

/** Signed-in home: booking for customers, job alerts for pros. */
export function HomeScreen() {
  const role = useAppRole();
  return role === 'customer' ? <CustomerHomeScreen /> : <ProHomeScreen />;
}
