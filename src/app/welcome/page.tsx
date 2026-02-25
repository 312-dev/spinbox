import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import WelcomeClient from './WelcomeClient';

export const metadata: Metadata = {
  title: 'Spinbox — Get Started',
  description: 'Swap songs with friends. Start a shared playlist or sign back in.',
};

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; hostName?: string; clientId?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  const { error, hostName, clientId } = await searchParams;

  return <WelcomeClient error={error} hostName={hostName} clientId={clientId} />;
}
