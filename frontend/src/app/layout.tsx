import type { Metadata } from 'next';
import { Toaster } from 'react-hot-toast';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { AuthProvider } from '@/components/auth-provider';

export const metadata: Metadata = {
  title: 'Gestão Danny | Gestão de Devoluções',
  description: 'Sistema para cadastro, acompanhamento e exportação de devoluções',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen bg-[#f5f7fb] text-[#1f2937]" suppressHydrationWarning>
        <AuthProvider>
          <AppShell>{children}</AppShell>
          <Toaster position="bottom-right" toastOptions={{ duration: 2500 }} />
        </AuthProvider>
      </body>
    </html>
  );
}
