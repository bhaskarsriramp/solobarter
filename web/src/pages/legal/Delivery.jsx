import React from "react";
import LegalPage, { Section, P, List, LI, B, A, Callout, Facts } from "./LegalPage";
import { BRAND, SUPPORT_EMAIL, usePoolRules } from "./company";

/**
 * Payment providers ask every merchant for a delivery policy, including ones that ship
 * nothing. This answers the question it is really asking: when does a founder get what
 * they claimed, and what happens when they don't.
 */
export default function Delivery() {
  const r = usePoolRules();
  return (
    <LegalPage
      title="Delivery Policy"
      subtitle={`${BRAND} is entirely digital. Nothing is posted or couriered, and there is no tracking number. Here is what delivery means instead.`}
    >
      <Section n="1" title="Nothing is shipped">
        <Callout>
          <B>There are no physical goods.</B> What moves on {BRAND} is access to software: a coupon code or invite link for another founder's product.
          No parcel exists, so there is no address to collect, no shipping charge and no delivery partner.
        </Callout>
      </Section>

      <Section n="2" title="When things arrive">
        <Facts
          rows={[
            ["A seat you claim", "Instantly. The code appears on the claim page the moment you claim, with where to redeem it if the founder added one."],
            ["Credits you earn", `When the founder who claimed your seat confirms it works, or automatically after ${r.reportHours} hours if they report no problem.`],
            ["Seats you offer", "Live once reviewed, usually within a day. We email you when they are approved."],
            ["Lifetime deal", "Instantly. Lifetime switches on the moment your payment is confirmed, and the invoice is emailed to you."],
            ["A replacement code", `If you report a code, the founder has ${r.cureHours} hours to send a new one; it appears on the same claim page and we email you.`],
          ]}
        />
      </Section>

      <Section n="3" title="Where it is delivered">
        <P>
          To your account. Codes you claimed are under <B>Claims</B>, your seats under <B>Your seats</B>, and your balance under <B>Credits</B>. We also
          email you when something happens, but codes are never sent by email: they stay behind your sign-in.
        </P>
        <P>
          The product itself is delivered by the founder who offered the seat, on their own website, once you redeem the code there.
        </P>
      </Section>

      <Section n="4" title="If a code doesn't work">
        <List>
          <LI>Report it from the claim page within {r.reportHours} hours, with a short note.</LI>
          <LI>The founder has {r.cureHours} hours to send a working code.</LI>
          <LI>If they don't, your credits come back automatically and the seat is removed.</LI>
        </List>
        <P>
          See <A to="/refunds">Cancellation & Refunds</A> for the detail, or write to <A href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</A>.
        </P>
      </Section>

      <Section n="5" title="Where we deliver">
        <P>Everywhere. {BRAND} is a website, so it is available wherever you can reach it. The products behind seats may have their own regional limits, set by the founders who run them.</P>
      </Section>
    </LegalPage>
  );
}
