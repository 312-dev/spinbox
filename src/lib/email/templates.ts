import type { TemplateData } from './types';
import { emailAssets, getEmailAssets } from './assets';

type Assets = ReturnType<typeof getEmailAssets>;

interface RenderOptions {
  /** Use relative asset URLs (for dev preview) */
  relativeAssets?: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function hexToRgba(hex: string, alpha: number): string {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Returns true if the accent color is "light" enough to need dark text on a
 * button (orange, lime, light green, etc.).
 */
function needsDarkText(hex: string): boolean {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  // Simple perceived-brightness check (ITU-R BT.601)
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 140;
}

// ---------------------------------------------------------------------------
// renderEmail — produces the full HTML document for any email type
// ---------------------------------------------------------------------------

export function renderEmail(data: TemplateData, options?: RenderOptions): string {
  const year = new Date().getFullYear();
  const assets: Assets = options?.relativeAssets ? getEmailAssets(true) : emailAssets;

  const accentColor = data.accentColor || '#386890';
  const accentColorLight = data.accentColorLight || '#4a7faa';
  const buttonTextColor = needsDarkText(accentColor) ? '#0c1929' : '#f8fafc';

  const buttonLabel = data.buttonLabel || 'Open Spinbox';
  const useDarkIcon = needsDarkText(accentColor);
  const btnIconMap: Record<string, string> = {
    play: useDarkIcon ? assets.btnPlayDark : assets.btnPlay,
    check: useDarkIcon ? assets.btnCheckDark : assets.btnCheck,
    sliders: useDarkIcon ? assets.btnSlidersDark : assets.btnSliders,
    link: useDarkIcon ? assets.btnLinkDark : assets.btnLink,
    headphones: useDarkIcon ? assets.btnHeadphonesDark : assets.btnHeadphones,
  };
  const btnIconUrl = btnIconMap[data.buttonIcon || 'play'];
  const ctaButton = data.url
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:36px;">
        <tr>
          <td align="center">
            <a href="${data.url}" target="_blank" style="display:inline-block;background:${accentColor};color:${buttonTextColor};padding:14px 48px;border-radius:10px;font-weight:700;font-size:15px;text-align:center;text-decoration:none;-webkit-text-size-adjust:none;mso-line-height-rule:exactly;">${buttonLabel}&ensp;<img src="${btnIconUrl}" alt="" width="16" height="16" style="display:inline;vertical-align:-2px;border:0;width:16px;height:16px;"></a>
          </td>
        </tr>
      </table>`
    : '';

  const aside = data.aside
    ? `<p style="margin:12px 0 0 0;text-align:center;font-style:italic;color:#475569;font-size:13px;line-height:1.5;">${data.aside}</p>`
    : '';

  const featureRows = data.showFeatureRows ? buildFeatureRows(assets) : '';

  const unsubLink = data.unsubUrl
    ? ` Don't want these? <a href="${data.unsubUrl}" style="color:#475569;text-decoration:underline;">Unsubscribe</a>`
    : '';

  const badgeHtml = data.badge
    ? `<!-- Badge -->
          <tr>
            <td align="center" style="padding-bottom:6px;">
              <span style="display:inline-block;color:${data.badgeColor || accentColor};font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;">${data.badge}</span>
            </td>
          </tr>`
    : '';

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>Spinbox</title>
</head>
<body style="margin:0;padding:0;background-color:#12171c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#12171c;">
    <tr>
      <td align="center" style="padding:48px 24px;">
        <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;width:100%;margin:0 auto;">
          <!-- Logo -->
          <tr>
            <td align="center" style="padding-bottom:12px;">
              <img src="${assets.logoLockup}" alt="Spinbox" width="180" style="display:block;width:180px;height:auto;border:0;">
            </td>
          </tr>
          <!-- Gradient divider -->
          <tr>
            <td style="padding-bottom:28px;">
              <div style="height:1px;background:linear-gradient(90deg,transparent,${hexToRgba(accentColor, 0.4)},${hexToRgba(accentColorLight, 0.2)},transparent);"></div>
            </td>
          </tr>
          ${badgeHtml}
          <!-- Title -->
          <tr>
            <td align="center" style="padding-bottom:20px;">
              <h1 style="margin:0;font-size:32px;font-weight:800;color:#f8fafc;line-height:1.2;text-align:center;">${data.title}</h1>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td align="center">
              <p style="margin:0;font-size:16px;color:#cbd5e1;line-height:1.75;text-align:center;">${data.body}</p>
            </td>
          </tr>
          <!-- CTA Button -->
          <tr>
            <td align="center">${ctaButton}</td>
          </tr>
          <!-- Aside -->
          <tr>
            <td align="center">${aside}</td>
          </tr>
          <!-- Feature Rows -->
          <tr>
            <td align="center">${featureRows}</td>
          </tr>
          <!-- Footer divider -->
          <tr>
            <td style="padding-top:44px;">
              <div style="height:1px;background:rgba(255,255,255,0.06);margin-bottom:28px;"></div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td align="center">
              <img src="${assets.logoWhite}" alt="Spinbox" width="100" style="display:block;width:100px;height:auto;border:0;margin:0 auto 16px auto;">
              <p style="margin:0 0 8px 0;color:#475569;font-size:12px;line-height:1.5;text-align:center;">You signed up for Spinbox, so here we are.${unsubLink}</p>
              <p style="margin:0;color:rgba(255,255,255,0.15);font-size:10px;line-height:1.5;text-align:center;">&copy; ${year} <a href="https://312.dev" style="color:rgba(255,255,255,0.15);text-decoration:underline;">312.dev</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  // Resolve inline asset paths (underline/icon images in title HTML)
  // In dev preview keep relative; in production make absolute
  if (!options?.relativeAssets) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://spinbox.312.dev';
    html = html.replaceAll('/email-assets/', baseUrl + '/email-assets/');
  }
  return html;
}

// ---------------------------------------------------------------------------
// Feature rows — "How it works" section (table-based for Outlook compat)
// ---------------------------------------------------------------------------

function buildFeatureRows(assets: Assets): string {
  const rows = [
    {
      icon: assets.iconMusic,
      title: 'Drop your tracks',
      description: "Add songs you've been loving lately",
    },
    {
      icon: assets.iconSwipe,
      title: 'Swipe & react',
      description: "Swipe right if you vibe, left if you don't",
    },
    {
      icon: assets.iconDiscover,
      title: 'Discover together',
      description: "Explore each other's taste and find new favorites",
    },
  ];

  const rowsHtml = rows
    .map(
      (row) => `<tr>
            <td style="width:44px;vertical-align:top;padding-bottom:16px;">
              <img src="${row.icon}" alt="" width="44" height="44" style="display:block;width:44px;height:44px;border:0;">
            </td>
            <td style="vertical-align:top;padding-left:16px;padding-bottom:16px;">
              <p style="margin:0 0 2px 0;font-size:14px;font-weight:700;color:#e2e8f0;line-height:1.4;">${row.title}</p>
              <p style="margin:0;font-size:13px;color:#64748b;line-height:1.4;">${row.description}</p>
            </td>
          </tr>`
    )
    .join('\n          ');

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:44px;">
        <tr>
          <td style="padding-bottom:20px;">
            <div style="height:1px;background:rgba(255,255,255,0.06);"></div>
          </td>
        </tr>
        <tr>
          <td align="center">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
              ${rowsHtml}
            </table>
          </td>
        </tr>
      </table>`;
}

// ---------------------------------------------------------------------------
// Per-type content builders
// ---------------------------------------------------------------------------

export function playlistInviteData(
  inviterName: string,
  playlistName: string,
  url: string,
  description?: string
): TemplateData {
  const accentColor = '#386890';
  const accentColorLight = '#4a7faa';
  const descHtml = description ? ' <em>' + description + '</em>' : '';

  return {
    title:
      '<span style="color:' +
      accentColor +
      ';">' +
      inviterName +
      '</span> wants you on<br>' +
      playlistName +
      '<img src="/email-assets/underline-blue.png" alt="" width="160" height="6" style="display:block;border:0;margin:2px auto 0;">',
    body:
      'They started a playlist and want you in. Drop your favorite tracks, explore theirs, and discover something new together.' +
      descHtml,
    url,
    buttonLabel: 'Jump in',
    showFeatureRows: true,
    aside: "(don't leave them hanging)",
    badge: 'SPINBOX INVITE',
    accentColor,
    accentColorLight,
  };
}

export function circleInviteData(
  inviterName: string,
  circleName: string,
  url: string
): TemplateData {
  const accentColor = '#386890';
  const accentColorLight = '#4a7faa';

  return {
    title:
      '<span style="color:' +
      accentColor +
      ';">' +
      inviterName +
      '</span> invited you to<br>' +
      circleName +
      '<img src="/email-assets/underline-blue.png" alt="" width="140" height="6" style="display:block;border:0;margin:2px auto 0;">',
    body: "You're in. Join the circle, start sharing playlists, and discover what everyone's been listening to.",
    url,
    buttonLabel: 'Jump in',
    showFeatureRows: true,
    aside: "(they're waiting for you)",
    badge: 'CIRCLE INVITE',
    accentColor,
    accentColorLight,
  };
}

export function emailVerifyData(url: string): TemplateData {
  const accentColor = '#90C888';
  const accentColorLight = '#86EFAC';

  return {
    title: 'Confirm your<br><span style="color:' + accentColor + ';">email address</span>',
    body: "Tap below to verify your email for Spinbox. If you didn't request this, you can safely ignore it.",
    url,
    buttonLabel: 'Verify Email',
    buttonIcon: 'check',
    badge: 'VERIFY',
    accentColor,
    accentColorLight,
  };
}

export function disconnectData(url: string): TemplateData {
  const accentColor = '#FB923C';
  const accentColorLight = '#FDBA74';

  return {
    title: 'You\'ve been<br><span style="color:#FB923C;">disconnected</span>',
    body: "We couldn't reach Spotify on your behalf. This usually happens when your session expires or you revoke access. Log back in to reconnect.",
    url,
    buttonLabel: 'Reconnect',
    buttonIcon: 'link',
    badge: 'ACTION NEEDED',
    accentColor,
    accentColorLight,
  };
}

export function circlePausedHostData(circleName: string, url: string): TemplateData {
  const accentColor = '#FB923C';
  const accentColorLight = '#FDBA74';

  return {
    title: 'Your Spotify app<br><span style="color:#FB923C;">needs attention</span>',
    body:
      'The Spotify developer app connected to your circle "<strong>' +
      circleName +
      '</strong>" is no longer responding. Your circle has been paused. Head to settings to connect a new one.',
    url,
    buttonLabel: 'Go to Settings',
    buttonIcon: 'sliders',
    badge: 'ACTION NEEDED',
    accentColor,
    accentColorLight,
  };
}

export function circlePausedMemberData(circleName: string, url: string): TemplateData {
  const accentColor = '#FB923C';
  const accentColorLight = '#FDBA74';

  return {
    title: 'Your circle has<br><span style="color:#FB923C;">been paused</span>',
    body:
      '"<strong>' +
      circleName +
      '</strong>" has been paused because the host\'s Spotify app stopped responding. Hang tight — the host can reconnect it, or you can join another circle.',
    url,
    buttonLabel: 'Open Spinbox',
    buttonIcon: 'headphones',
    badge: 'HEADS UP',
    accentColor,
    accentColorLight,
  };
}

export function circleOnlineData(circleName: string, url: string): TemplateData {
  const accentColor = '#90C888';
  const accentColorLight = '#d9f99d';

  return {
    title:
      circleName +
      '<img src="/email-assets/underline-lime.png" alt="" width="140" height="6" style="display:block;border:0;margin:2px auto 4px;">is back online',
    body: 'The host reconnected the Spotify app. Log in to Spinbox and reconnect your account to pick up where you left off.',
    url,
    buttonLabel: 'Reconnect',
    buttonIcon: 'link',
    badge: 'GOOD NEWS',
    accentColor,
    accentColorLight,
  };
}

export function notificationData(title: string, body: string, url?: string): TemplateData {
  return { title, body, url, buttonLabel: 'Open Spinbox' };
}

export function trackApprovedData(
  trackName: string,
  artistName: string,
  playlistName: string,
  url: string
): TemplateData {
  const accentColor = '#90C888';
  const accentColorLight = '#86EFAC';

  return {
    title: '<span style="color:' + accentColor + ';">' + trackName + '</span><br>was approved!',
    body:
      'Your track <strong>' +
      trackName +
      '</strong> by ' +
      artistName +
      ' got the green light from your circle and has been added to <strong>' +
      playlistName +
      '</strong>.',
    url,
    buttonLabel: 'Open Playlist',
    buttonIcon: 'play',
    badge: 'APPROVED',
    accentColor,
    accentColorLight,
  };
}

export function trackRejectedData(
  trackName: string,
  artistName: string,
  playlistName: string,
  url: string
): TemplateData {
  const accentColor = '#FB923C';
  const accentColorLight = '#FDBA74';

  return {
    title: '<span style="color:' + accentColor + ';">' + trackName + "</span><br>didn't make it",
    body:
      'Your track <strong>' +
      trackName +
      '</strong> by ' +
      artistName +
      " was passed on by your circle and won't be added to <strong>" +
      playlistName +
      '</strong>.',
    url,
    buttonLabel: 'Open Playlist',
    buttonIcon: 'play',
    badge: 'NOT ADDED',
    accentColor,
    accentColorLight,
  };
}

export function voteNeededData(
  submitterName: string,
  trackName: string,
  playlistName: string,
  url: string
): TemplateData {
  const accentColor = '#386890';
  const accentColorLight = '#4a7faa';

  return {
    title:
      '<span style="color:' + accentColor + ';">' + submitterName + '</span><br>wants your vote',
    body:
      '<strong>' +
      submitterName +
      '</strong> submitted <strong>' +
      trackName +
      '</strong> to <strong>' +
      playlistName +
      '</strong>. Head to your Spinbox to approve or pass.',
    url,
    buttonLabel: 'Vote Now',
    buttonIcon: 'headphones',
    badge: 'VOTE NEEDED',
    accentColor,
    accentColorLight,
  };
}
