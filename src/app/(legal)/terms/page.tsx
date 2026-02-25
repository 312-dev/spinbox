import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Use | Spinbox',
  description: 'Terms and conditions for using Spinbox.',
};

export default function TermsOfUsePage() {
  return (
    <>
      <h1>Terms of Use</h1>

      <p>
        These Terms of Use (&ldquo;Terms&rdquo;) govern your use of Spinbox (&ldquo;the
        Service&rdquo;), a collaborative playlist application operated by 312.dev LLC
        (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;). By accessing or using the Service,
        you agree to be bound by these Terms. If you do not agree to these Terms, you may not use
        the Service.
      </p>

      <h2>Description of Service</h2>

      <p>
        Spinbox is a collaborative playlist application that integrates with Spotify. The Service
        allows users to:
      </p>

      <ul>
        <li>Create and manage shared playlists with other users</li>
        <li>Submit tracks for group consideration</li>
        <li>Vote on pending track submissions</li>
        <li>React to and discover music through collaborative curation</li>
        <li>Receive notifications about playlist activity</li>
      </ul>

      <p>
        The Service requires a Spotify account and relies on the Spotify API for core functionality.
        Spinbox is not affiliated with, endorsed by, or sponsored by Spotify.
      </p>

      <h2>Eligibility</h2>

      <p>To use Spinbox, you must:</p>

      <ul>
        <li>Have an active Spotify account in good standing</li>
        <li>Be at least 13 years of age (or the age of digital consent in your jurisdiction)</li>
        <li>Not have been previously suspended or removed from the Service</li>
        <li>Comply with Spotify&apos;s Terms of Service and these Terms</li>
      </ul>

      <p>
        By using the Service, you represent and warrant that you meet these requirements. If you are
        using the Service on behalf of an organization, you represent that you have authority to
        bind that organization to these Terms.
      </p>

      <h2>Your Account</h2>

      <p>
        Your Spinbox account is created through Spotify OAuth authentication. You are responsible
        for maintaining the security of your Spotify account credentials. One Spinbox account is
        permitted per Spotify account.
      </p>

      <p>
        You are responsible for all activity that occurs under your account. You agree to notify us
        promptly if you become aware of any unauthorized use of your account.
      </p>

      <h2>Acceptable Use</h2>

      <p>You agree not to:</p>

      <ul>
        <li>Use the Service for any unlawful purpose</li>
        <li>
          Impersonate any person or entity, or falsely state or misrepresent your affiliation with a
          person or entity
        </li>
        <li>Attempt to gain unauthorized access to the Service or its systems</li>
        <li>Use automated tools, bots, or scripts to access the Service</li>
        <li>Interfere with or disrupt the Service or its infrastructure</li>
        <li>Harass, abuse, threaten, or intimidate other users</li>
        <li>Submit content that infringes on the intellectual property rights of others</li>
        <li>Circumvent any rate limits or access controls</li>
        <li>Collect or harvest information about other users without their consent</li>
        <li>Use the Service to send spam or unsolicited communications</li>
      </ul>

      <p>
        We reserve the right to investigate and take appropriate action against anyone who, in our
        sole discretion, violates these provisions.
      </p>

      <h2>Spotify Integration</h2>

      <p>
        The Service depends on the Spotify API and is subject to Spotify&apos;s availability and
        terms. Changes to the Spotify API or Spotify&apos;s terms may affect Service functionality,
        and we are not liable for any such disruptions.
      </p>

      <p>
        We access your Spotify data only as necessary to provide the Service, including reading your
        profile information, detecting playback activity, and managing playlists on your behalf. You
        can revoke this access at any time through your{' '}
        <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">
          Spotify account settings
        </a>
        . Revoking access will effectively disable your use of the Service.
      </p>

      <h2>Content and Intellectual Property</h2>

      <p>
        The Spinbox name, logo, and branding are the property of 312.dev LLC. All music content
        accessible through the Service belongs to the respective rights holders and is delivered
        through the Spotify platform.
      </p>

      <p>
        Your contributions to the Service (track selections, reactions, votes) remain yours. By
        using the Service, you grant us a non-exclusive, royalty-free, worldwide license to use,
        display, and distribute this data to other members of your shared playlists as part of
        normal Service functionality. This license terminates when you delete your account, except
        where your contributions have been shared with other users as part of collaborative playlist
        activity.
      </p>

      <h2>Indemnification</h2>

      <p>
        You agree to indemnify, defend, and hold harmless 312.dev LLC and its officers, directors,
        employees, and agents from and against any claims, liabilities, damages, losses, and
        expenses (including reasonable attorneys&apos; fees) arising out of or in any way connected
        with your access to or use of the Service, your violation of these Terms, or your violation
        of any third-party rights.
      </p>

      <h2>Disclaimer of Warranties</h2>

      <p>
        The Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
        warranties of any kind, whether express or implied, including but not limited to warranties
        of merchantability, fitness for a particular purpose, or non-infringement.
      </p>

      <p>
        We do not guarantee that the Service will be uninterrupted, error-free, or compatible with
        all devices or browsers. We are not responsible for any disruptions caused by changes to the
        Spotify API or Spotify service outages.
      </p>

      <h2>Limitation of Liability</h2>

      <p>
        To the maximum extent permitted by law, 312.dev LLC shall not be liable for any indirect,
        incidental, special, consequential, or punitive damages arising from your use of the
        Service, including but not limited to loss of data, loss of profits, or interruption of
        service.
      </p>

      <p>
        Our total liability for any claims arising from or related to the Service shall not exceed
        the amount you paid us in the twelve months preceding the claim (if any).
      </p>

      <h2>Dispute Resolution</h2>

      <p>
        We want to address your concerns without a formal legal case. Before filing a claim, you
        agree to try to resolve the dispute informally by contacting us at{' '}
        <a href="mailto:ope@312.dev">ope@312.dev</a>. We will attempt to resolve the dispute
        informally within 30 days.
      </p>

      <p>
        If the dispute is not resolved within 30 days, either party may bring a formal proceeding.
        You agree that any dispute arising from or relating to the Service shall be resolved through
        binding individual arbitration administered in accordance with the rules of the American
        Arbitration Association. The arbitration shall be conducted in the State of Illinois, United
        States.
      </p>

      <h3>Class Action Waiver</h3>

      <p>
        You agree that any dispute resolution proceedings will be conducted only on an individual
        basis and not in a class, consolidated, or representative action. If this waiver is found to
        be unenforceable, then the entirety of this arbitration provision shall be null and void.
      </p>

      <h2>Termination</h2>

      <p>
        We reserve the right to suspend or terminate your access to the Service at any time for
        violation of these Terms or for any other reason at our discretion, with or without notice.
      </p>

      <p>
        You may stop using the Service at any time. To delete your account and associated data,
        contact us at <a href="mailto:ope@312.dev">ope@312.dev</a>. Upon receiving your request, we
        will begin removing your data within 30 days. Some data may persist in encrypted backups for
        up to 90 days before being fully purged.
      </p>

      <p>
        You can also revoke Spinbox&apos;s access to your Spotify account at any time through your
        Spotify settings.
      </p>

      <h2>Changes to These Terms</h2>

      <p>
        We may update these Terms from time to time. If we make material changes, we will notify you
        through the Service or by other means. Changes will be posted on this page with an updated
        effective date. Your continued use of the Service after changes are posted constitutes
        acceptance of the updated Terms. If you do not agree to the updated Terms, you must stop
        using the Service.
      </p>

      <h2>Governing Law</h2>

      <p>
        These Terms shall be governed by and construed in accordance with the laws of the State of
        Illinois, United States, without regard to conflict of law principles.
      </p>

      <h2>Severability</h2>

      <p>
        If any provision of these Terms is found to be unenforceable or invalid, that provision will
        be limited or eliminated to the minimum extent necessary so that the remaining provisions
        remain in full force and effect.
      </p>

      <h2>Contact Us</h2>

      <p>
        If you have questions about these Terms, please contact us at{' '}
        <a href="mailto:ope@312.dev">ope@312.dev</a>.
      </p>
    </>
  );
}
