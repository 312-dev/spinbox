import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cookie Policy | Spinbox',
  description: 'How Spinbox uses cookies and local storage.',
};

export default function CookiePolicyPage() {
  return (
    <>
      <h1>Cookie Policy</h1>

      <p>
        This Cookie Policy explains how 312.dev LLC (&ldquo;we&rdquo;, &ldquo;us&rdquo;,
        &ldquo;our&rdquo;) uses cookies and similar technologies when you use Spinbox (&ldquo;the
        Service&rdquo;). This policy should be read alongside our{' '}
        <a href="/privacy">Privacy Policy</a>.
      </p>

      <h2>What Are Cookies</h2>

      <p>
        Cookies are small text files stored on your device by your web browser. They are widely used
        to make websites work efficiently and to provide information to site operators.
      </p>

      <h2>Cookies We Use</h2>

      <p>We use a single, essential cookie for authentication:</p>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Purpose</th>
            <th>Type</th>
            <th>Duration</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <code className="text-xs bg-overlay-subtle px-1.5 py-0.5 rounded">
                spinbox_session
              </code>
            </td>
            <td>Authenticates your session after signing in with Spotify</td>
            <td>Essential, first-party, HTTP-only</td>
            <td>30 days</td>
          </tr>
        </tbody>
      </table>

      <p>
        This is the only cookie Spinbox sets. We do not use any analytics cookies, advertising
        cookies, or third-party tracking cookies.
      </p>

      <h2>Local Storage</h2>

      <p>
        In addition to cookies, we use browser local storage to remember your interface preferences.
        Local storage data stays on your device and is never sent to our servers. The preferences we
        store include:
      </p>

      <ul>
        <li>Whether you dismissed the app install prompt</li>
        <li>Whether you dismissed the notification prompt</li>
        <li>Your preferred view mode for the playlists page</li>
        <li>The timestamp of your last visit to the activity feed</li>
      </ul>

      <p>
        This data contains no personal information and is used solely to improve your experience.
      </p>

      <h2>Service Worker</h2>

      <p>
        Spinbox uses a service worker to enable offline caching and deliver push notifications (if
        you opt in). The service worker caches application pages for faster loading but does not set
        cookies, track your activity, or collect any personal data.
      </p>

      <h2>How to Control Cookies</h2>

      <p>
        You can control and delete cookies through your browser settings. Most browsers allow you
        to:
      </p>

      <ul>
        <li>View what cookies are stored</li>
        <li>Delete individual or all cookies</li>
        <li>Block cookies from specific or all sites</li>
        <li>Set preferences for first-party vs. third-party cookies</li>
      </ul>

      <p>
        Please note that blocking or deleting the <strong>spinbox_session</strong> cookie will sign
        you out of Spinbox and require you to authenticate again with Spotify.
      </p>

      <p>
        For instructions on managing cookies in your browser, visit your browser&apos;s help
        documentation.
      </p>

      <h2>Third-Party Cookies</h2>

      <p>
        Spinbox does not set or allow any third-party cookies. We do not use analytics services,
        advertising networks, or social media tracking pixels.
      </p>

      <h2>Changes to This Policy</h2>

      <p>
        We may update this Cookie Policy from time to time. Changes will be posted on this page with
        an updated effective date.
      </p>

      <h2>Contact Us</h2>

      <p>
        If you have questions about this Cookie Policy, please contact us at{' '}
        <a href="mailto:ope@312.dev">ope@312.dev</a>.
      </p>
    </>
  );
}
