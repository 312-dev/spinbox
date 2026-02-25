const BASE_PATH = '/email-assets';

/**
 * Build a full asset URL for use in emails.
 * When `relative` is true (for dev preview), returns just the path.
 */
function assetUrl(filename: string, relative = false): string {
  if (relative) return `${BASE_PATH}/${filename}`;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://spinbox.312.dev';
  return `${baseUrl}${BASE_PATH}/${filename}`;
}

export function getEmailAssets(relative = false) {
  return {
    logoLockup: assetUrl('logo-lockup.png', relative),
    logoWhite: assetUrl('logo-white.png', relative),
    // Feature row icons
    iconMusic: assetUrl('icon-music.png', relative),
    iconSwipe: assetUrl('icon-swipe.png', relative),
    iconDiscover: assetUrl('icon-discover.png', relative),
    // Button action icons (light = white, dark = dark text)
    btnPlay: assetUrl('btn-play.png', relative),
    btnPlayDark: assetUrl('btn-play-dark.png', relative),
    btnCheck: assetUrl('btn-check.png', relative),
    btnCheckDark: assetUrl('btn-check-dark.png', relative),
    btnSliders: assetUrl('btn-sliders.png', relative),
    btnSlidersDark: assetUrl('btn-sliders-dark.png', relative),
    btnLink: assetUrl('btn-link.png', relative),
    btnLinkDark: assetUrl('btn-link-dark.png', relative),
    btnHeadphones: assetUrl('btn-headphones.png', relative),
    btnHeadphonesDark: assetUrl('btn-headphones-dark.png', relative),
    // Hand-drawn underline accents
    underlineBlue: assetUrl('underline-blue.png', relative),
    underlineGreen: assetUrl('underline-green.png', relative),
    underlineOrange: assetUrl('underline-orange.png', relative),
    underlineLime: assetUrl('underline-lime.png', relative),
  };
}

/** Default assets with full URLs (for real emails) */
export const emailAssets = getEmailAssets(false);
