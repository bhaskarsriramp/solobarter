import React from "react";
import LegalPage, { Section, P, List, LI, B, A, Callout, Facts } from "./LegalPage";
import { BRAND, ORG, SITE, SUPPORT_EMAIL } from "./company";

/**
 * Written against what the code keeps: models/User.js, Startup.js, Seat.js, Claim.js,
 * CreditTxn.js, WalletTxn.js, Scan.js, MailLog.js, AuthLink.js. Every processor named is
 * one SoloSaaS actually calls: Google Cloud (hosting, Gemini via Vertex AI), MongoDB Atlas,
 * TinyFish (reads websites) and Zoho Mail (sends email). No analytics, no ads.
 */
export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      subtitle={`What ${BRAND} collects, why it needs it, and who else sees it. Written to be read rather than to be survived.`}
    >
      <Section n="1" title="Who we are">
        <P>
          {BRAND} ({SITE}) is a marketplace where SaaS founders offer seats of their product and claim other founders' tools with credits. It is
          operated by <B>{ORG}</B>, Hyderabad, India, which is the data controller for the information described here. Reach us any time at{" "}
          <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A>.
        </P>
      </Section>

      <Section n="2" title="What we collect">
        <Facts
          rows={[
            ["Your account", "Your work email address and a password, which we store only as a one-way scrypt hash, never in readable form. Your role and when you verified your email."],
            ["Your startup", "What we read from your website's public pages: name, description, features, pricing and plans, logo, screenshots, social links, any contact email shown on the site, and which common tools the site uses. Plus anything you edit on that profile."],
            ["Your seats", "The coupon codes or invite links you offer, with their plan and length. Codes are encrypted before they are stored."],
            ["Claims and credits", "Which seats you claimed and which of yours were claimed, reports about codes and the replies to them, and every credit movement in and out of your balance."],
            ["Emails we send you", "A record of the sign-in links and notifications we sent (to whom, which kind, when), so we can tell whether a message went out."],
            ["Website checks", "When you add a website, whether it was reachable, and a quality score with the reasons for it. Used to keep fake or empty sites out."],
          ]}
        />
        <Callout>
          We do not run advertising, we do not use analytics or tracking pixels, and we do not sell or rent your data to anyone. The only cookie we
          set is the one that keeps you signed in.
        </Callout>
        <P>
          Like most websites, our servers log the IP address of each request for security and to stop abuse, and keep those logs for a limited time.
        </P>
      </Section>

      <Section n="3" title="Who can see what">
        <List>
          <LI>
            <B>Other signed-in founders</B> see your startup's public profile (name, website, description, features, plans) and your seats on offer:
            plan, length, value and how many are left. Never the codes themselves.
          </LI>
          <LI>
            <B>A founder who claims one of your seats</B> sees the code for that one seat. You see which startup claimed it, and any report they make.
          </LI>
          <LI>
            <B>{BRAND}'s admin</B> can see codes in order to check them before they go live and to resolve reports, and can see the quality score of
            your website. Nobody else can.
          </LI>
          <LI>Your email address and password are never shown to other founders.</LI>
        </List>
      </Section>

      <Section n="4" title="Why we need each piece">
        <List>
          <LI><B>To sign you in</B> and confirm you run the startup you add (the email at its domain).</LI>
          <LI><B>To build your profile</B> without you filling in forms, by reading your public website.</LI>
          <LI><B>To run the Credit Pool:</B> codes go to the founder who claims them, credits move when claims complete.</LI>
          <LI><B>To tell you what happened:</B> emails when a seat is claimed, credits land, or a code is reported.</LI>
          <LI><B>To keep the marketplace honest:</B> website checks, code reviews and report counts stop dummy sites and fake codes.</LI>
        </List>
      </Section>

      <Section n="5" title="Who else processes it">
        <P>We use a small number of vendors, each for one job. They receive only what that job needs.</P>
        <Facts
          rows={[
            ["Google Cloud", "Hosts the service. Gemini, Google's AI models (through Vertex AI), reads the text of your website's public pages to write your profile and read your pricing. It receives website text, not your account details."],
            ["TinyFish", "Opens the website address you give us and returns the text and images of its public pages. It receives that address, nothing about you."],
            ["MongoDB Atlas", "Database storage: your account, startup profile, encrypted codes, claims and credit records."],
            ["Zoho Mail", "Sends the sign-in links and notification emails, so it receives your email address and the message."],
          ]}
        />
        <P>
          Some of these process data outside India and outside your own country, including in the United States; our company is in India. By using{" "}
          {BRAND} you consent to that transfer, which is necessary to provide the service.
        </P>
      </Section>

      <Section n="6" title="How long we keep it">
        <List>
          <LI><B>Your account, startup profile, seats and credits:</B> until you ask us to close the account.</LI>
          <LI><B>Claims and reports:</B> while your account exists; after it closes we may keep what is needed to settle open claims and prevent abuse, such as a ban on a domain.</LI>
          <LI><B>Website readings:</B> kept so a rescan within a few days is fast; the unconfirmed preview made before sign-up is deleted after a day.</LI>
          <LI><B>Sign-in links:</B> they expire quickly and work once.</LI>
          <LI><B>Server logs:</B> a limited time, then deleted.</LI>
        </List>
      </Section>

      <Section n="7" title="Your rights">
        <P>You can, at any time:</P>
        <List>
          <LI>Edit your startup's profile, and remove seats nobody has claimed.</LI>
          <LI>Ask us for a copy of your data, to correct it, or for your account to be deleted entirely.</LI>
        </List>
        <P>
          Email <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A> from the address on your account and we will act within thirty days. Seats
          already claimed from you stay with the founders who claimed them.
        </P>
        <P>
          If you are in the EU or UK, or anywhere with similar law, the GDPR or that law also gives you the right to object to or limit how your data
          is used, and to complain to your data protection authority.
        </P>
      </Section>

      <Section n="8" title="Security">
        <P>
          Traffic is encrypted in transit. Coupon codes are encrypted with AES-256 before they are stored, and passwords are stored only as scrypt
          hashes. Your session lives in an httpOnly cookie that JavaScript cannot read. No system is perfectly secure, and we will not pretend
          otherwise; if something goes wrong that affects you, we will tell you.
        </P>
      </Section>

      <Section n="9" title="Children">
        <P>{BRAND} is for founders and is not intended for anyone under 18. We do not knowingly collect data from children, and will delete such an account on becoming aware of it.</P>
      </Section>

      <Section n="10" title="Changes">
        <P>If this policy changes materially, the date at the top changes with it and we will tell you by email before the change takes effect. See also our <A to="/terms">Terms of Service</A>.</P>
      </Section>
    </LegalPage>
  );
}
