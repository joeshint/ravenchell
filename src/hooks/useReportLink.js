import { useLocation } from 'react-router';
import { REPORT_PARAM } from '@/lib/constants';
import { useAuth } from './useAuth';

/**
 * Link props (`to`, `state`) that open the report form in a modal on the
 * current page (`?report=lost|found`). Guests are sent to sign in first,
 * then land on My Reports with the form open.
 */
export function useReportLink(type) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return { to: '/login', state: { from: { pathname: '/my-reports', search: `?${REPORT_PARAM}=${type}` } } };
  }
  const params = new URLSearchParams(location.search);
  params.set(REPORT_PARAM, type);
  return { to: { pathname: location.pathname, search: `?${params}` } };
}
