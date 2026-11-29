import { useAuth } from '@/hooks/useAuth';
import { FullPageSpinner } from '@/components/common/Feedback';
import { PublicLayout } from './PublicLayout';
import { UserLayout } from './UserLayout';

/**
 * Lost / found listings are public, but signed-in users browse them inside
 * their sidebar layout so they never get bounced out to the public site.
 */
export function SiteLayout() {
  const { isAuthenticated, profile, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  return isAuthenticated && profile ? <UserLayout /> : <PublicLayout />;
}
