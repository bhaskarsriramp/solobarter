import React from "react";
import LegalPage, { Section, P, List, LI, B, A, Callout, Facts } from "./LegalPage";
import { BRAND, ORG, SITE, SUPPORT_EMAIL, usePoolRules, usd } from "./company";

/**
 * Written against what the code enforces: routes/pool.js (seats, claims, reports,
 * replacements), services/credits.js (floor, ceiling, fees), services/claims.js (24h / 24h
 * windows, settle, refund), services/siteCheck.js (website checks). The numbers come from
 * the server's own settings via usePoolRules(), so they cannot drift from the product.
 */
export default function Terms() {
  const r = usePoolRules();
  return (
    <LegalPage
      title="Terms of Service"
      subtitle={`The agreement between you and ${ORG} when you use ${BRAND}. Short, and in plain words, because terms nobody reads protect nobody.`}
    >
      <Section n="1" title="The agreement">
        <P>
          By using {BRAND} at {SITE} you agree to these terms. If you do not, please do not use the service. You must be 18 or older, able to enter a
          contract under Indian law, and you must run, or be authorised to act for, the startup you add.
        </P>
      </Section>

      <Section n="2" title="What the service does">
        <P>
          {BRAND} is a marketplace where SaaS founders offer <B>seats</B> of their own product (coupon codes or invite links for a paid plan) and{" "}
          <B>claim</B> seats of other founders' products using <B>credits</B>. You earn credits when another founder claims one of your seats, and spend
          them on any tool listed here. Nobody has to want your product back.
        </P>
        <Callout>
          <B>{BRAND} connects founders; it does not run their products.</B> The product behind a seat is provided by the founder who offered it, under
          their own terms. We check who founders are and check codes before they go live, but we are not a party to, and do not guarantee, any
          product you claim.
        </Callout>
      </Section>

      <Section n="3" title="Your account and your startup">
        <List>
          <LI>
            You sign up with an email address at your startup's own domain. That is how we confirm you run the product; offering seats and claiming
            need it.
          </LI>
          <LI>
            When you add your website, we read its public pages to build your profile (what it does, its features and pricing). You confirm the
            result. Please keep it accurate.
          </LI>
          <LI>
            We may decline a website that is not live, is parked or a placeholder, or shows too little about a real product, and we may ask for more
            before listing it.
          </LI>
          <LI>One account per startup. Keep your password private; you are responsible for what happens under your account.</LI>
        </List>
      </Section>

      <Section n="4" title="Offering seats">
        <P>When you add a seat, you promise that:</P>
        <List>
          <LI>
            The code or link is genuine, unused, and gives exactly the plan and length you chose ({r.minMonths} to {r.maxMonths} months), with no
            charge to the person who redeems it.
          </LI>
          <LI>You have the right to give it away, and you will honour it for its full length once claimed.</LI>
          <LI>
            You will not cancel, downgrade or otherwise take back access you gave through a claimed seat, except for a real breach of your own
            product's terms by that user.
          </LI>
          <LI>
            While a code or seat you gave is reported as not working, you can't claim other seats until you fix it. If it isn't fixed in time,
            claiming stays paused on your account until {BRAND} reviews it.
          </LI>
        </List>
        <P>
          Every seat is reviewed before anyone can claim it. We test the code at your own checkout the way a customer would, and stop before
          paying, so it is never redeemed. We may reject a seat we cannot verify. You can remove any seat that has not been claimed. Codes are stored encrypted and shown only to the founder
          who claims them.
        </P>
      </Section>

      <Section n="5" title="Credits">
        <Facts
          rows={[
            ["What they are", `Credits measure value moved between founders. A seat is worth its plan's monthly price times its length: 3 months of a $29 plan is 87 credits, shown as ${usd(87)}.`],
            ["How you earn", `When a founder claims one of your seats and confirms the code works, or does not report a problem within ${r.reportHours} hours, the seat's value is added to your credits.`],
            ["How you spend", "Claiming a seat holds its value from your credits straight away; it is spent when the claim completes, and returned if the code is never fixed."],
            ["Claim before you earn", `Once one of your seats has been approved, you get a credit line: your balance can go as low as ${usd(r.floor)}, so you can claim before anyone claims from you.`],
            ["Pause at the top", `When your balance reaches ${usd(r.ceiling)}, your seats stop accepting claims until you spend some credits.`],
          ]}
        />
        <Callout tone="warn">
          <B>Credits are not money.</B> They have no cash value, cannot be bought, sold, transferred, withdrawn or exchanged for money, and can only
          be used to claim seats on {BRAND}. Showing them with a dollar sign is only a way to compare value.
        </Callout>
        <P>
          We may correct a balance that is wrong because of an error or a breach of these terms, and we may change how credits work in the future
          (for example, an expiry date for unused credits), with notice by email before it takes effect.
        </P>
      </Section>

      <Section n="6" title="Claiming seats">
        <List>
          <LI>Claiming shows you the code immediately. Redeem it promptly and check it gives what the seat says.</LI>
          <LI>
            If it does not work, report it within {r.reportHours} hours. The founder who offered it then has {r.cureHours} hours to send a working
            one. If they do not, your credits come back and the seat is removed.
          </LI>
          <LI>
            If you do not report a problem within {r.reportHours} hours, the claim is treated as working and completes. Please report in time.
          </LI>
          <LI>
            If a seat stops working before its length is up (access removed, downgraded or the account closed), report it from your claim. The founder
            who offered it has 3 days to restore your access. If they do not, the credits for the months you could not use come back to you and are
            taken from that founder's balance. A founder who takes seats back may be paused or removed from {BRAND}.
          </LI>
          <LI>You can have one open claim at a time with the same startup.</LI>
        </List>
      </Section>

      <Section n="7" title="Fees">
        <P>
          {BRAND} does not charge for offering seats, and {r.feesEnabled ? "any fee for claiming is shown before you confirm a claim." : "claiming is currently free."}{" "}
          You can also buy the one-time Lifetime deal. Payments are made through Razorpay, nothing renews, and nothing is ever charged without you
          confirming it first. The Lifetime deal and claim fees are not refundable except as set out in{" "}
          <A to="/refunds">Cancellation & Refunds</A>. If we change fees or add paid plans, we will update these terms beforehand.
        </P>
      </Section>

      <Section n="8" title="Acceptable use">
        <P>You agree not to:</P>
        <List>
          <LI>Add a website you do not run, or a dummy, parked or copied site, to collect credits.</LI>
          <LI>Offer codes that are fake, already used, expire early, or give less than the seat says.</LI>
          <LI>Create more than one account for a startup, or claim between accounts you control to inflate credits.</LI>
          <LI>Take back access you gave through a claimed seat, or report a working code as broken.</LI>
          <LI>Resell, publish or share codes you claimed with anyone outside your own team.</LI>
          <LI>Scrape, automate, overload or work around the limits of the platform.</LI>
          <LI>Use {BRAND} for anything unlawful, deceptive or harmful.</LI>
        </List>
        <P>
          We may remove seats, reverse credits gained by breaking these rules, suspend an account, or ban a domain. Reports about codes count against
          a startup's standing.
        </P>
      </Section>

      <Section n="9" title="What we do not promise">
        <P>
          We aim to keep {BRAND} running, but do not guarantee uninterrupted service; it depends on third parties that can fail independently of
          us. We do not guarantee that any startup will claim your seats, that a particular tool will be listed, or how good, safe or long-lived any
          product you claim will be. Products can change, raise prices or shut down; that is between you and the founder who runs it.
        </P>
      </Section>

      <Section n="10" title="Ending it">
        <P>
          You may stop using {BRAND} at any time and ask us to delete your account at{" "}
          <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A>. Seats already claimed from you must still be honoured for their full length.
          Credits end with the account and are not paid out. We may suspend or close an account that breaks these terms, particularly section 4 or 8.
        </P>
      </Section>

      <Section n="11" title="Liability">
        <P>
          {BRAND} is provided "as is". To the extent Indian law allows, {ORG} is not liable for products offered or claimed through {BRAND}, for lost
          profits or data, or for indirect losses. Our total liability for any claim is limited to INR 5,000,
          or the amount you paid us in the twelve months before the claim if that is higher.
        </P>
      </Section>

      <Section n="12" title="Governing law">
        <P>These terms are governed by the laws of India. Courts at Hyderabad, Telangana have exclusive jurisdiction.</P>
      </Section>

      <Section n="13" title="Changes">
        <P>
          We may update these terms. The date at the top changes when we do, and material changes will be emailed to you before they take effect.
          Our <A to="/privacy">Privacy Policy</A> explains how we handle your data. Questions go to{" "}
          <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A>.
        </P>
      </Section>
    </LegalPage>
  );
}
