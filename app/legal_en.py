"""English renderings of the existing German public legal pages.

No new legal promises are introduced; operator details are supplied at runtime.
"""
from html import escape
from app.company import provider_html


def page(kind, env):
    provider = provider_html(env, 'en')
    brand = escape((env('BRAND_NAME') or 'TimeSave Social').strip())
    operator = escape(env('OPERATOR_NAME') or 'Solvetec')
    mail = escape(env('CONTACT_EMAIL') or '')
    if kind == 'contact':
        return 'Contact and provider information', provider + '<p>Please direct questions about the application, your account or privacy to the contact address shown. Do not send passwords or verification codes.</p>'
    if kind == 'impressum':
        return 'Legal notice', '<h2>Information pursuant to section 5 of the German Digital Services Act (DDG)</h2>' + provider
    if kind == 'privacy':
        return 'Privacy policy', f'''
        <h2>Data controller</h2>{provider}
        <h2>1. Purpose of processing</h2>
        <p>This application is used to create, schedule and publish social media posts through official OAuth integrations (Meta/Instagram/Facebook, Google/YouTube, TikTok, Telegram Bot API). Personal social media passwords are never stored.</p>
        <h2>2. Data stored</h2>
        <p>We store your user account (name, email address, salted password hash), uploaded media, drafts, scheduled posts and encrypted OAuth access tokens. Each user can only see their own workspace.</p>
        <h2>3. Google and YouTube data</h2>
        <p>When you connect YouTube, TimeSave Social uses YouTube API Services. Read access is used to identify and check your connected channel; upload access is used to publish videos at your request. Channel information, access tokens, video data, descriptions and visibility settings are processed for these purposes. Media and publishing data are transferred to the selected platform for your scheduled posts. Google data is not used for advertising or sold. You can disconnect the integration under “Accounts &amp; platforms”, where you can also see whether external revocation was confirmed. If several YouTube channels are connected, a shared Google authorization may remain in place. You can also revoke it directly in your Google account. For questions about processing or deletion, please use our <a href="/contact?lang=en">contact page</a>.</p>
        <p>More information: <a href="https://policies.google.com/privacy">Google Privacy Policy</a>, <a href="https://myaccount.google.com/permissions">Manage Google account permissions</a>.</p>
        <h2>4. Technical service providers and transactional emails</h2>
        <p>Depending on the configuration, Render is used to host the app and persistently store media, Neon as a hosted PostgreSQL database, Google Cloud Storage for media files and Resend for transactional emails. If email delivery is enabled, the recipient address and necessary message content, such as verification codes, are transmitted to Resend. If payment features are used, the data required to process payments is transferred to the relevant payment provider. Data may also be processed outside the EU.</p>
        <h2>5. Revocation and deletion</h2>
        <p>You can disconnect connected social media accounts at any time under “Accounts &amp; platforms” in the app. For information on complete account deletion, see <a href="/legal/data-deletion?lang=en">Data deletion</a>.</p>'''
    if kind == 'terms':
        return 'Terms of service', f'''
        <h2>Provider and contracting party</h2>{provider}<p>By using {brand} (by {operator}), you confirm that you hold the necessary rights to all uploaded content, text and media and comply with the applicable policies of Meta, Google/YouTube, TikTok and Telegram.</p>
        <h2>YouTube</h2><p>The <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a> also apply when you use YouTube features. You must comply with those terms to use these features.</p>
        <h2>Responsibility for publishing</h2><p>Posts are published only after you explicitly schedule or confirm them. In the event of network or platform disruptions, check scheduled posts directly on the destination platform before sending them again.</p>'''
    if kind == 'deletion':
        return 'Data deletion instructions', f'''
        <p>You can remove your connected social media accounts, drafts and unused media files directly in the application at any time.</p>
        <h2>Request complete account deletion</h2>
        <p>You can request account deletion in your profile settings using your password. The request is handled by the owner; as part of preparation, the account and sessions may be blocked and scheduled posts cancelled. A request does not immediately delete data or cancel a subscription. After preparation, the owner can permanently delete local account data and files, provided there are no outstanding publications, cloud data or billing data requiring separate review. External permissions and backups must be handled separately. Until deletion has been prepared, you can withdraw the request in your profile settings using your password. Once processing has begun, please contact the provider. If you cannot sign in, send a short message to <strong>{mail}</strong> with your registered email address. You can also revoke app permissions directly in your Meta, <a href="https://myaccount.google.com/permissions">Google</a> or TikTok account settings at any time.</p>
        <p>Disconnecting an account or requesting deletion does not automatically remove posts already published on social media platforms. You can manage them on the respective platform. Do not send us passwords, access tokens or verification codes. We verify your identity before processing an account deletion.</p>'''
    raise ValueError('Unknown legal page')
