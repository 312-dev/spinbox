import { Resend } from 'resend';
import { renderEmail } from './templates';
import type { TemplateData } from './types';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/**
 * Send an email using the new template engine.
 * Drop-in replacement for the old sendEmail() — same signature.
 */
export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  url?: string,
  userId?: string,
  buttonLabel?: string
): Promise<void> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://swapify.312.dev';
  const unsubUrl = userId ? `${baseUrl}/api/email/unsubscribe?uid=${userId}` : null;

  const data: TemplateData = {
    title: subject,
    body,
    url,
    buttonLabel,
    unsubUrl,
  };

  await sendRenderedEmail(to, subject, data, unsubUrl);
}

/**
 * Send a typed email with full TemplateData control.
 */
export async function sendTypedEmail(
  to: string,
  subject: string,
  data: TemplateData,
  userId?: string
): Promise<void> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://swapify.312.dev';
  const unsubUrl =
    data.unsubUrl ?? (userId ? `${baseUrl}/api/email/unsubscribe?uid=${userId}` : null);

  await sendRenderedEmail(to, subject, { ...data, unsubUrl }, unsubUrl);
}

async function sendRenderedEmail(
  to: string,
  subject: string,
  data: TemplateData,
  unsubUrl: string | null
): Promise<void> {
  if (!resend) {
    console.warn('[Swapify] Resend not configured, skipping email');
    return;
  }

  const html = renderEmail(data);

  try {
    await resend.emails.send({
      from: 'Swapify <swapify@312.dev>',
      to,
      subject: `Swapify: ${subject}`,
      html,
      ...(unsubUrl
        ? {
            headers: {
              'List-Unsubscribe': `<${unsubUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          }
        : {}),
    });
  } catch (error) {
    console.error('[Swapify] Email send failed:', error);
    throw error;
  }
}
