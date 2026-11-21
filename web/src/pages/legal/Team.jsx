import React from "react";
import LegalPage, { Section, P, B, A } from "./LegalPage";
import { BRAND, FOUNDER, ORG, SUPPORT_EMAIL } from "./company";

/**
 * Who makes SoloSaaS. It answers the question payment providers and founders deciding to
 * trust us actually ask: is there a real company and a real person here. The honest answer
 * is one founder, so the page says so instead of implying a team.
 */
const PILL = "inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[13.5px] font-semibold text-neutral-950 hover:border-neutral-400";

export default function Team() {
  return (
    <LegalPage title="Team" subtitle={`${BRAND} is built by one founder in Hyderabad, and it is self-funded.`} updated={null}>
      <div className="mb-9 flex max-w-[68ch] flex-col gap-4 rounded-2xl border border-neutral-200 bg-[#f9f9f9] p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
        <img
          src={FOUNDER.photo}
          alt={`${FOUNDER.name}, ${FOUNDER.role.toLowerCase()} of ${BRAND}`}
          width="112"
          height="112"
          className="h-28 w-28 shrink-0 rounded-2xl bg-neutral-200 object-cover"
        />
        <div className="min-w-0">
          <div className="text-xl font-semibold tracking-tight">{FOUNDER.name}</div>
          <div className="mt-0.5 mb-3 text-sm text-neutral-500">
            {FOUNDER.role}, {BRAND}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={FOUNDER.linkedin} target="_blank" rel="noopener noreferrer" className={PILL}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.83v1.54h.06c.53-1 1.84-2.06 3.79-2.06 4.05 0 4.8 2.67 4.8 6.13V21h-4v-4.98c0-1.19-.02-2.72-1.66-2.72-1.66 0-1.92 1.3-1.92 2.63V21h-4V9.75Z" />
              </svg>
              LinkedIn
            </a>
            <a href={FOUNDER.x} target="_blank" rel="noopener noreferrer" className={PILL}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />
              </svg>
              X
            </a>
            <a href={`mailto:${SUPPORT_EMAIL}`} className={PILL}>
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>
      </div>

      <Section title="Solo founder, bootstrapped">
        <P>
          {BRAND} has one founder and no outside investors. {FOUNDER.name} designs it, builds it, reviews every seat code and runs it, and also builds
          Clipo, another product of {ORG}.
        </P>
        <P>Email to {SUPPORT_EMAIL} goes straight to the founder, who replies.</P>
      </Section>

      <Section title="The company">
        <P>
          {BRAND} is a product of <B>{ORG}</B>, Hyderabad, India. The registered address is on the <A to="/contact">contact page</A>.
        </P>
      </Section>
    </LegalPage>
  );
}
