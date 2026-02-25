import { NextResponse } from 'next/server';
import {
  renderEmail,
  playlistInviteData,
  circleInviteData,
  emailVerifyData,
  disconnectData,
  circlePausedHostData,
  circlePausedMemberData,
  circleOnlineData,
  notificationData,
} from '@/lib/email/templates';
import type { TemplateData } from '@/lib/email/types';

const MOCK_URL = 'https://spinbox.312.dev/dashboard';
const MOCK_UNSUB = 'https://spinbox.312.dev/api/email/unsubscribe?uid=demo';

const templates: Record<string, () => { subject: string; data: TemplateData }> = {
  'playlist-invite': () => ({
    subject: 'You\'re invited to "Summer Vibes"',
    data: {
      ...playlistInviteData('Alex', 'Summer Vibes', MOCK_URL),
      unsubUrl: MOCK_UNSUB,
    },
  }),
  'circle-invite': () => ({
    subject: 'You\'re invited to join "The Crew"',
    data: {
      ...circleInviteData('Alex', 'The Crew', MOCK_URL),
      unsubUrl: MOCK_UNSUB,
    },
  }),
  'email-verify': () => ({
    subject: 'Confirm your email',
    data: emailVerifyData(MOCK_URL),
  }),
  disconnect: () => ({
    subject: "You've been disconnected from Spinbox",
    data: { ...disconnectData(MOCK_URL), unsubUrl: MOCK_UNSUB },
  }),
  'circle-paused-host': () => ({
    subject: 'Your Spotify app needs attention',
    data: {
      ...circlePausedHostData('The Crew', MOCK_URL),
      unsubUrl: MOCK_UNSUB,
    },
  }),
  'circle-paused-member': () => ({
    subject: 'Your circle has been paused',
    data: {
      ...circlePausedMemberData('The Crew', MOCK_URL),
      unsubUrl: MOCK_UNSUB,
    },
  }),
  'circle-online': () => ({
    subject: 'The Crew is back online',
    data: {
      ...circleOnlineData('The Crew', MOCK_URL),
      unsubUrl: MOCK_UNSUB,
    },
  }),
  notification: () => ({
    subject: 'Someone reacted to your track',
    data: {
      ...notificationData(
        'Someone reacted to<br><span style="color:#386890;">your track</span>',
        '<strong>Jordan</strong> gave a thumbs up to "Espresso" by Sabrina Carpenter on your playlist.',
        MOCK_URL
      ),
      unsubUrl: MOCK_UNSUB,
    },
  }),
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ template: string }> }
) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { template } = await params;

  // Index page: list all templates
  if (template === 'index') {
    const links = Object.keys(templates)
      .map(
        (name) =>
          `<li style="margin:8px 0;"><a href="/api/email-preview/${name}" style="color:#386890;font-size:16px;">${name}</a></li>`
      )
      .join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Email Previews</title></head>
<body style="background:#12171c;color:#e2e8f0;font-family:system-ui,sans-serif;padding:48px;max-width:600px;margin:0 auto;">
  <h1 style="font-size:24px;margin:0 0 8px;">Email Template Previews</h1>
  <p style="color:#64748b;margin:0 0 32px;">Click a template to preview it in the browser.</p>
  <ul style="list-style:none;padding:0;">${links}</ul>
</body>
</html>`;
    return new NextResponse(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  const builder = templates[template];
  if (!builder) {
    const available = Object.keys(templates).join(', ');
    return NextResponse.json(
      { error: `Unknown template: ${template}`, available },
      { status: 404 }
    );
  }

  const { data } = builder();
  const html = renderEmail(data, { relativeAssets: true });

  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
