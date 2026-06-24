import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { router } from './routes';
import { AuthProvider } from './data/AuthContext';
import { AppDataProvider } from './data/AppDataContext';
import { ThemeProvider } from './data/ThemeContext';
import { ActivityLogProvider } from './data/ActivityLogContext';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppDataProvider>
          <ActivityLogProvider>
            <RouterProvider router={router} />
            <Toaster position="top-right" richColors closeButton />
          </ActivityLogProvider>
        </AppDataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
