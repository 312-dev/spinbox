import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; hostName?: string; clientId?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  const { error, hostName, clientId } = await searchParams;
  const params = new URLSearchParams();
  if (error) params.set('error', error);
  if (hostName) params.set('hostName', hostName);
  if (clientId) params.set('clientId', clientId);
  const qs = params.toString();
  const destination = qs ? `/welcome?${qs}` : '/welcome';
  redirect(destination);
}
