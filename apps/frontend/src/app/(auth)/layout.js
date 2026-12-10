'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const ParticlesBackground = dynamic(
  () => import('@/components/landing/ParticlesBackground'),
  { ssr: false }
);

export default function AuthLayout({ children }) {
  const pathname = usePathname();
  const isInstitutionalTheme = ['/cadastro', '/login', '/esqueci-senha'].includes(pathname);

  return (
    <div className={isInstitutionalTheme
      ? 'auth-shell auth-shell--institutional auth-shell--atmosphere relative min-h-screen overflow-hidden'
      : 'auth-shell auth-shell--dark auth-shell--atmosphere relative min-h-screen overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#3778F9]'}>
      {!isInstitutionalTheme && (
        <>
          {/* Particles */}
          <Suspense fallback={null}>
            <ParticlesBackground count={35} opacity={0.2} />
          </Suspense>
        </>
      )}

      {/* Content */}
      <main className="relative z-10 flex items-center justify-center min-h-screen px-4 py-8">
        <div className="w-full max-w-md">
          {children}
        </div>
      </main>
    </div>
  );
}
