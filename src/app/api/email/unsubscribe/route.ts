import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';

// GET /api/email/unsubscribe?uid=<userId> — browser unsubscribe link
export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('uid');
  if (!userId) {
    return new NextResponse('Invalid unsubscribe link', { status: 400 });
  }

  await db.update(users).set({ notifyEmail: false }).where(eq(users.id, userId));

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  return new NextResponse(
    `<!DOCTYPE html>
<html><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Unsubscribed &mdash; Spinbox</title>
  <style>@import url('https://fonts.googleapis.com/css2?family=Epilogue:wght@400;500;600;700&display=swap');</style>
</head>
<body style="margin:0;padding:0;background-color:#0f2847;font-family:'Epilogue',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased;min-height:100dvh;display:flex;align-items:center;justify-content:center;">
  <div style="max-width:520px;margin:0 auto;padding:48px 20px;">
    <div style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.12);">
      <div style="height:4px;background:#386890;"></div>
      <div style="text-align:center;padding:32px 32px 24px;">
        <img src="${appUrl}/icons/spinbox-logo.svg" alt="" width="36" height="36" style="display:inline-block;vertical-align:middle;">
        <span style="font-size:22px;font-weight:700;color:#0f172a;vertical-align:middle;margin-left:10px;letter-spacing:-0.5px;">Spinbox</span>
      </div>
      <div style="height:1px;background:linear-gradient(90deg,transparent,#e2e8f0,transparent);margin:0 32px;"></div>
      <div style="padding:28px 32px 36px;text-align:center;">
        <div style="width:56px;height:56px;border-radius:50%;background:#f0fdf4;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:28px;color:#90C888;">&#10003;</div>
        <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">Unsubscribed</h2>
        <p style="margin:0 0 24px;color:#64748b;font-size:15px;line-height:1.7;">You've been unsubscribed from email notifications.</p>
        <p style="margin:0 0 28px;color:#94a3b8;font-size:13px;line-height:1.6;">You can re-enable notifications anytime from your profile settings.</p>
        <a href="${appUrl}/profile" style="display:inline-block;background:#386890;color:#0f172a;padding:14px 36px;border-radius:999px;text-decoration:none;font-weight:600;font-size:14px;letter-spacing:0.3px;">Open Profile &#8594;</a>
      </div>
      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 32px;text-align:center;">
        <p style="margin:0;color:#94a3b8;font-size:12px;">&copy; ${new Date().getFullYear()} Spinbox</p>
      </div>
    </div>
  </div>
</body></html>`,
    { headers: { 'Content-Type': 'text/html' } }
  );
}

// POST /api/email/unsubscribe — RFC 8058 one-click unsubscribe from email clients
export async function POST(request: NextRequest) {
  const userId =
    request.nextUrl.searchParams.get('uid') ??
    (await request
      .formData()
      .then((f) => f.get('List-Unsubscribe') as string | null)
      .catch(() => null));

  if (!userId) {
    return new NextResponse('Invalid', { status: 400 });
  }

  await db.update(users).set({ notifyEmail: false }).where(eq(users.id, userId));
  return new NextResponse('Unsubscribed', { status: 200 });
}
