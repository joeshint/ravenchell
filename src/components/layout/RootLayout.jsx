import { Outlet } from 'react-router';
import { ReportItemDialogHost } from '@/components/forms/ReportItemDialog';

/** Wraps every route: hosts app-wide dialogs that are opened through the URL. */
export function RootLayout() {
  return (
    <>
      <Outlet />
      <ReportItemDialogHost />
    </>
  );
}
