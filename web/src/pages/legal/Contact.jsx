import React from "react";
import LegalPage, { Section, P, B } from "./LegalPage";
import { ADDRESS_LINES, BRAND, ORG, SUPPORT_EMAIL } from "./company";

/**
 * Three ways in, and they all reach the same inbox today. Said plainly rather than dressed
 * up as three departments: it is one founder answering.
 */
const DESKS = [
  {
    title: "Support",
    note: "A code didn't work, a claim looks stuck, or your credits look wrong.",
    tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
    icon: <path d="M12 2a7 7 0 0 0-7 7v3.5A2.5 2.5 0 0 0 7.5 15H9V9H7V9a5 5 0 0 1 10 0v6h-3v2h3.5a2.5 2.5 0 0 0 2.5-2.5V9a7 7 0 0 0-7-7Z" />,
  },
  {
    title: "Listing your startup",
    note: "Your website was turned down, your plans weren't read, or seats are waiting for review.",
    tone: "text-violet-600 bg-purple-50 border-purple-200",
    icon: <path d="M3 7h18v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm5 0V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />,
  },
  {
    title: "Security and abuse",
    note: "Report a vulnerability, a fake startup or misused codes. We will not take it badly.",
    tone: "text-red-700 bg-red-50 border-red-200",
    icon: <path d="M12 3l7 3v6c0 4.4-3 8.2-7 9-4-.8-7-4.6-7-9V6l7-3Z" />,
  },
];

export default function Contact() {
  return (
    <LegalPage
      title="Contact us"
      subtitle="A real person reads these. If you write about a claim or a seat, include the email address on your account and we can usually answer in one reply instead of three."
    >
      <div className="mb-9 grid gap-3 sm:grid-cols-3">
        {DESKS.map((d) => (
          <a
            key={d.title}
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${BRAND}: ${d.title}`)}`}
            className="block rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-400"
          >
            <span className={`mb-3 grid h-10 w-10 place-items-center rounded-xl border ${d.tone}`} aria-hidden="true">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {d.icon}
              </svg>
            </span>
            <span className="block text-[15px] font-semibold text-neutral-950">{d.title}</span>
            <span className="mt-1 mb-2.5 block text-[13.5px] leading-relaxed text-neutral-500">{d.note}</span>
            <span className="break-all text-[13.5px] font-semibold text-neutral-950">{SUPPORT_EMAIL}</span>
          </a>
        ))}
      </div>

      <Section n="1" title="One inbox, on purpose">
        <P>
          All three go to the same address, because {BRAND} is run by one founder and routing you through departments that do not exist would only
          slow down the reply. We answer within two working days, and usually much sooner.
        </P>
      </Section>

      <Section n="2" title="Registered office">
        <div className="max-w-[68ch] rounded-2xl border border-neutral-200 bg-[#f9f9f9] p-5">
          <div className="mb-2.5 text-[15px] font-semibold text-neutral-950">{ORG}</div>
          <address className="not-italic text-[14.5px] leading-[1.9] text-neutral-700">
            {ADDRESS_LINES.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </address>
          <div className="mt-2.5 text-[12.5px] text-neutral-500">Registered and operational address</div>
        </div>
      </Section>

      <Section n="3" title="Before you write about a claim">
        <P>
          Tell us <B>which startup</B> the claim is with and roughly <B>when</B> you claimed. That lets us find it straight away rather than asking you
          for more details.
        </P>
      </Section>
    </LegalPage>
  );
}
