import { ClipboardList, FileText, LayoutDashboard, PackageSearch, SearchCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/common/Button';
import { AppShell } from './AppShell';

/*
 * Kept short on purpose. Report forms open as modals from My Reports (and the
 * dashboard), notifications live under the bell, and profile settings under
 * the account menu in the header.
 */
const NAV = [
  {
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Browse',
    items: [
      { to: '/lost', label: 'Lost Items', icon: PackageSearch },
      { to: '/found', label: 'Found Items', icon: SearchCheck },
    ],
  },
  {
    label: 'My activity',
    items: [
      { to: '/my-reports', label: 'My Reports', icon: FileText },
      { to: '/my-claims', label: 'My Claims', icon: ClipboardList },
    ],
  },
];

export function UserLayout() {
  const { isAdmin } = useAuth();
  return (
    <AppShell
      navGroups={NAV}
      sidebarFooter={
        isAdmin && (
          <Button to="/admin" variant="secondary" className="w-full" icon={ShieldCheck}>
            Open admin panel
          </Button>
        )
      }
    />
  );
}
