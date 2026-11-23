import React from "react";
import LegalPage, { Section, P, List, LI, B, A, Callout, Facts } from "./LegalPage";
import { BRAND, SUPPORT_EMAIL, usePoolRules } from "./company";

/**
 * The automatic returns below are not promises made up for this page: each is a path in
 * the code that already gives credits or fees back (services/claims.js refundClaim and
 * refundLapse, the claim being undone in routes/pool.js when it would cross the limit, and
 * routes/billing.js keeping a paid fee in the balance when the claim can't go through).
 */
export default function Refunds() {
  const r = usePoolRules();
  return (
    <LegalPage
      title="Cancellation & Refunds"
      subtitle={`Nothing on ${BRAND} renews and nothing is a subscription. The only payments are one-time: the Lifetime deal and claim fees, always shown before you confirm.`}
    >
      <Section n="1" title="Nothing to cancel">
        <Callout>
          <B>There are no subscriptions.</B> Offering seats is always free, and your first claim is free. The only things you can pay for are the
          one-time Lifetime deal and the fee on a claim, and you see the exact price before you pay. If you want to stop using {BRAND}, simply stop, or
          ask us to close your account.
        </Callout>
        <P>
          Seats already claimed from you must still be honoured for their full length, because another founder has already given credits for them.
        </P>
      </Section>

      <Section n="2" title="Lifetime deal: no refunds">
        <Callout tone="warn">
          <B>The Lifetime deal is a one-time purchase and is not refundable</B>, in full or in part, once the payment is confirmed. This includes
          a change of mind, not using it, or closing your account.
        </Callout>
        <P>
          Why: Lifetime switches on the moment your payment is confirmed, and from that minute you can claim up to 10 seats a month with no claim
          fee. Those claims put other founders' paid plans in your hands straight away and cannot be taken back, so even a refund on the same day
          would mean giving away fee-free claims that were already used. Only a limited number of Lifetime deals exist, and a refunded deal cannot
          be sold again.
        </P>
        <P>
          Please make sure Lifetime is right for you before you buy. You can try {BRAND} first: your first claim is free.
        </P>
      </Section>

      <Section n="3" title="Claim fees: no refunds to your card">
        <P>
          A claim fee pays for one claim and is not refunded to your card or bank once the claim is made. Where a claim doesn't work out, the fee
          comes back to your {BRAND} balance instead, and pays the fee on your next claim:
        </P>
        <Facts
          rows={[
            ["You paid, but the claim couldn't go through", "For example the seat was taken a moment before. Your payment is kept in your balance and pays the fee on your next claim."],
            ["The code didn't work and was never fixed", `Report it within ${r.reportHours} hours. If the founder doesn't send a working code within ${r.cureHours} hours, the fee goes back to your balance, along with the credits for the claim.`],
            ["A seat stops working later", "The credits for the months you couldn't use come back to you. The fee is not returned, because the claim was delivered and used."],
            ["The claim completed", `Once you confirm the code works, or don't report a problem within ${r.reportHours} hours, the fee is final.`],
          ]}
        />
        <P>A fee in your balance cannot be withdrawn as cash. It is only used for claim fees on {BRAND}.</P>
      </Section>

      <Section n="4" title="Payment errors">
        <P>The rules above cover what you bought. If the payment itself went wrong, we fix it:</P>
        <List>
          <LI>
            <B>Charged twice</B> for the same purchase: the extra payment is refunded in full.
          </LI>
          <LI>
            <B>Charged, but nothing was given</B> (Lifetime not switched on, or a fee that never reached your balance) and we can't put it right: the
            payment is refunded in full.
          </LI>
        </List>
        <P>
          These refunds go back to the card, UPI or account you paid with, through Razorpay. Banks usually show them within 5 to 7 working days.
        </P>
      </Section>

      <Section n="5" title="When credits come back automatically">
        <P>You do not need to ask for any of these.</P>
        <Facts
          rows={[
            ["A code you claimed doesn't work", `Report it within ${r.reportHours} hours. If the founder doesn't send a working code within ${r.cureHours} hours, the credits held for that claim come back to you and the seat is removed.`],
            ["A seat stops working later", "If access is removed before the seat's length is up, report it from your claim. If the founder doesn't restore it within 3 days, the credits for the months you couldn't use come back to you."],
            ["A claim couldn't be completed", "If a claim would take you past your credit limit, or fails part-way, it is undone and the credits are returned at once."],
            ["A seat you offered is removed", "Removing a seat nobody has claimed costs nothing; it simply leaves your list."],
          ]}
        />
        <P>Every movement in and out of your credits and balance is recorded, so if a number looks wrong we can show you exactly what happened.</P>
      </Section>

      <Section n="6" title="Credits are not refundable for money">
        <Callout tone="warn">
          Credits are earned, not bought, so they cannot be refunded for money, and they are not paid out when an account closes. A claim that
          completed (because you confirmed the code works, or did not report a problem within {r.reportHours} hours) cannot be reversed.
        </Callout>
        <P>
          If something genuinely went wrong with a claim, for example access was taken away early, write to us anyway with the details and we will
          look at it.
        </P>
      </Section>

      <Section n="7" title="How to ask">
        <P>
          Email <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A> from the address on your account, with:
        </P>
        <List>
          <LI>What it is about: a claim (the startup and the date is enough) or a payment (the invoice number or the date and amount).</LI>
          <LI>What went wrong, briefly.</LI>
        </List>
        <P>We reply within two working days.</P>
      </Section>
    </LegalPage>
  );
}
