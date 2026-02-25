import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | Spinbox',
  description: 'How Spinbox collects, uses, and protects your data.',
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>

      <p>
        This Privacy Policy describes how 312.dev LLC (&ldquo;we&rdquo;, &ldquo;us&rdquo;,
        &ldquo;our&rdquo;) collects, uses, and protects your information when you use Spinbox
        (&ldquo;the Service&rdquo;), a collaborative playlist application that integrates with
        Spotify. We are committed to protecting your privacy and being transparent about how we
        handle your data.
      </p>

      <h2>Information We Collect</h2>

      <h3>Account Information</h3>
      <p>
        When you sign in with Spotify, we receive your Spotify display name, Spotify user ID, and
        profile photo URL. We do not receive or store your Spotify password.
      </p>

      <h3>Email Address</h3>
      <p>
        You may optionally provide an email address to receive notifications about playlist
        activity. Your email is only used for service communications and is never sold or shared
        with third parties for marketing purposes.
      </p>

      <h3>Spotify Authentication Tokens</h3>
      <p>
        We store OAuth access and refresh tokens to interact with the Spotify API on your behalf.
        These tokens are encrypted at rest using AES-256-GCM encryption and are used solely to
        authenticate API requests to Spotify.
      </p>

      <h3>Listening Activity</h3>
      <p>
        We detect tracks you play through the Spotify playback API to power playlist features such
        as listen tracking and track lifecycle management. We only monitor playback for tracks
        within your Spinbox playlists. We do not record your complete Spotify listening history.
      </p>

      <h3>Playlist Interactions</h3>
      <p>
        We store data about your playlist activity, including tracks you submit, votes you cast on
        pending tracks, and emoji reactions you add. This data is visible to other members of your
        shared playlists.
      </p>

      <h3>Push Notification Data</h3>
      <p>
        If you enable push notifications, we store the browser push subscription endpoint needed to
        deliver notifications to your device. This data is used exclusively for delivering
        notifications you have opted into.
      </p>

      <h3>Usage Data</h3>
      <p>
        When you access the Service, we may automatically collect certain technical information,
        including your IP address, browser type and version, device type, and the pages you visit
        within the Service. This data is used for security purposes (such as rate limiting and abuse
        prevention) and to maintain the Service. We do not use this data for advertising or user
        profiling.
      </p>

      <h2>How We Use Your Information</h2>

      <p>We use the information we collect to:</p>

      <ul>
        <li>Provide and maintain the collaborative playlist service</li>
        <li>Authenticate you with Spotify and manage playlists on your behalf</li>
        <li>Send notifications about playlist activity (when you opt in)</li>
        <li>Detect listening activity for playlist features</li>
        <li>Protect against abuse, fraud, and unauthorized access</li>
        <li>Improve and maintain the security and performance of the Service</li>
        <li>Comply with legal obligations and respond to lawful requests</li>
      </ul>

      <p>
        We do not sell your personal information. We do not use your data for advertising or
        targeted marketing.
      </p>

      <h2>Cookies and Local Storage</h2>

      <p>
        We use a single session cookie for authentication. We also use browser local storage for
        user interface preferences. We do not use any tracking, analytics, or advertising cookies.
        For full details, see our <a href="/cookies">Cookie Policy</a>.
      </p>

      <h2>How We Share Your Information</h2>

      <h3>With Other Users</h3>
      <p>
        Your display name, profile photo, track submissions, votes, and reactions are visible to
        other members of your shared playlists. This sharing is fundamental to the collaborative
        nature of the Service.
      </p>

      <h3>Third-Party Services</h3>

      <p>We integrate with the following third-party services:</p>

      <ul>
        <li>
          <strong>Spotify</strong> &mdash; We use the Spotify API for authentication, playback
          detection, and playlist management. Your use of Spotify is governed by{' '}
          <a
            href="https://www.spotify.com/legal/privacy-policy/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Spotify&apos;s Privacy Policy
          </a>
          .
        </li>
        <li>
          <strong>Resend</strong> &mdash; If you provide an email address, we use Resend to deliver
          notification emails. Resend processes your email address solely for delivery purposes.
        </li>
        <li>
          <strong>Fly.io</strong> &mdash; Our application is hosted on Fly.io infrastructure. Fly.io
          processes data as necessary to provide hosting services.
        </li>
      </ul>

      <p>
        We do not use any analytics, advertising, or social media tracking services. We do not share
        your personal information with advertisers.
      </p>

      <h3>Legal Requirements</h3>
      <p>
        We may disclose your information if required to do so by law or in response to valid legal
        requests by public authorities (e.g., a court order or government agency). We will attempt
        to notify you about legal demands for your data when appropriate, unless prohibited by law
        or court order.
      </p>

      <h3>Business Transfers</h3>
      <p>
        If 312.dev LLC is involved in a merger, acquisition, or asset sale, your personal
        information may be transferred as part of that transaction. We will provide notice before
        your information is transferred and becomes subject to a different privacy policy.
      </p>

      <h2>Data Security</h2>

      <p>We take reasonable measures to protect your information:</p>

      <ul>
        <li>Spotify tokens encrypted at rest (AES-256-GCM)</li>
        <li>All data transmitted over HTTPS</li>
        <li>HTTP-only, secure session cookies</li>
        <li>Security headers including Content Security Policy, HSTS, and X-Frame-Options</li>
        <li>Rate limiting to prevent abuse</li>
        <li>Regular security scanning and code analysis</li>
      </ul>

      <p>
        While we strive to protect your information, no method of electronic transmission or storage
        is 100% secure. We cannot guarantee absolute security, but we are committed to implementing
        and maintaining appropriate safeguards.
      </p>

      <h2>Data Retention</h2>

      <p>
        We retain your account information and activity data for as long as your account is active
        and as needed to provide the Service. If you request account deletion, we will begin
        removing your data within 30 days. Some data may persist in encrypted backups for up to 90
        days before being fully purged.
      </p>

      <p>
        Anonymized or aggregated data that can no longer be associated with you may be retained
        indefinitely for service improvement purposes.
      </p>

      <p>
        You can also revoke Spinbox&apos;s access to your Spotify account at any time through your{' '}
        <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">
          Spotify account settings
        </a>
        .
      </p>

      <h2>Your Rights</h2>

      <p>You have the right to:</p>

      <ul>
        <li>Access the personal data we hold about you</li>
        <li>Request correction of inaccurate data</li>
        <li>Request deletion of your account and data</li>
        <li>Opt out of email and push notifications through your in-app profile settings</li>
        <li>Revoke Spotify access through your Spotify account settings</li>
        <li>Request a copy of your data in a portable format</li>
      </ul>

      <p>
        To exercise any of these rights, contact us at <a href="mailto:ope@312.dev">ope@312.dev</a>.
        We will respond to your request within 30 days.
      </p>

      <h3>California Residents (CCPA)</h3>
      <p>
        If you are a California resident, you have additional rights under the California Consumer
        Privacy Act (CCPA), including the right to know what personal information we collect and how
        it is used, the right to request deletion, and the right to opt out of the sale of personal
        information. We do not sell your personal information.
      </p>

      <h3>European Residents (GDPR)</h3>
      <p>
        If you are located in the European Economic Area, you have rights under the General Data
        Protection Regulation (GDPR), including the right to access, rectification, erasure,
        restriction of processing, data portability, and the right to object. Our legal basis for
        processing your data is your consent (provided when you sign in with Spotify) and our
        legitimate interest in providing and improving the Service.
      </p>

      <h2>Children&apos;s Privacy</h2>

      <p>
        Spinbox is not directed at children under the age of 13. We do not knowingly collect
        personal information from children under 13. If you believe a child has provided us with
        personal information, please contact us at <a href="mailto:ope@312.dev">ope@312.dev</a> and
        we will take steps to delete it promptly.
      </p>

      <h2>Changes to This Policy</h2>

      <p>
        We may update this Privacy Policy from time to time. If we make material changes, we will
        notify you through the Service or by other reasonable means. Changes will be posted on this
        page with an updated effective date. Your continued use of the Service after changes are
        posted constitutes acceptance of the updated policy.
      </p>

      <h2>Contact Us</h2>

      <p>
        If you have questions about this Privacy Policy or how we handle your data, please contact
        us at <a href="mailto:ope@312.dev">ope@312.dev</a>.
      </p>
    </>
  );
}
