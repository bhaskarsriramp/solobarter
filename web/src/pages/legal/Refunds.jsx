import React from "react";
import LegalPage, { Section, P, List, LI, B, A, Callout, Facts } from "./LegalPage";
import { BRAND, SUPPORT_EMAIL, usePoolRules } from "./company";

/**
 * The automatic returns below are not promises made up for this page: each is a path in
 * the code that already gives credits back (services/claims.js refundClaim, and the
 * claim being undone in routes/pool.js when it would cross the limit).
 */
export default function Refunds() {
  const r = usePoolRules();
  return (
    <LegalPage
      title="Cancellation & Refunds"
      subtitle={`${BRAND} charges nothing today. Nothing renews, nothing is a subscription, and nothing is ever charged without you confirming it.`}
    >
      <Section n="1" title="Nothing to cancel">
        <Callout>
          <B>There are no subscriptions and no payments.</B> Offering seats is free and claiming is {r.feesEnabled ? "charged only as shown before you confirm" : "free"}.
          If you want to stop using {BRAND}, simply stop, or ask us to close your account.
        </Callout>
        <P>
          Seats already claimed from you must still be honoured for their full length, because another founder has already given credits for them.
        </P>
      </Section>

      <Section n="2" title="When credits come back automatically">
        <P>You do not need to ask for any of these.</P>
        <Facts
          rows={[
            ["A code you claimed doesn't work", `Report it within ${r.reportHours} hours. If the founder doesn't send a working code within ${r.cureHours} hours, the credits held for that claim come back to you and the seat is removed.`],
            ["A seat stops working later", "If access is removed before the seat's length is up, report it from your claim. If the founder doesn't restore it within 3 days, the credits for the months you couldn't use come back to you."],
            ["A claim couldn't be completed", "If a claim would take you past your credit limit, or fails part-way, it is undone and the credits are returned at once."],
            ["A seat you offered is removed", "Removing a seat nobody has claimed costs nothing; it simply leaves your list."],
          ]}
        />
        <P>Every movement in and out of your credits is recorded, so if a number looks wrong we can show you exactly what happened.</P>
      </Section>

      <Section n="3" title="Credits are not refundable for money">
        <Callout tone="warn">
          Credits are not bought, so they cannot be refunded for money, and they are not paid out when an account closes. A claim that completed
          (because you confirmed the code works, or did not report a problem within {r.reportHours} hours) cannot be reversed.
        </Callout>
        <P>
          If something genuinely went wrong with a claim, for example access was taken away early, write to us anyway with the details and we will
          look at it.
        </P>
      </Section>

      <Section n="4" title="If paid features arrive">
        <P>
          If {BRAND} introduces fees or paid plans, this page will set out the cancellation and refund terms for them before anything is charged, and
          you will always see a price before you confirm a payment.
        </P>
      </Section>

      <Section n="5" title="How to ask">
        <P>
          Email <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A> from the address on your account, with:
        </P>
        <List>
          <LI>The claim it is about (the startup and the date is enough).</LI>
          <LI>What went wrong, briefly.</LI>
        </List>
        <P>We reply within two working days.</P>
      </Section>
    </LegalPage>
  );
}
