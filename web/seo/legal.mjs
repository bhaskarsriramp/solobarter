/**
 * Policy pages, written against what the code does (1 January 2027):
 * founders.js (accounts, cookies), productAnalytics.js and founderInsights.js (activity), community.js, conversations.js, messageMail.js, promotions.js,
 * adPayments.js, adRefunds.js (the 30-day refund), siteReader.js (scan). Change a page when its code changes.
 */
import {ADDRESS,EMAIL,ORG} from "./site.mjs";
export const LEGAL_UPDATED="2027-01-01";
const mail=`<a href="mailto:${EMAIL}">${EMAIL}</a>`;
const facts=rows=>`<dl class="facts">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const list=items=>`<ul>${items.map(i=>`<li>${i}</li>`).join("")}</ul>`;
const note=t=>`<p class="note">${t}</p>`;

export const LEGAL_PAGES=[
{path:"/privacy/",title:"Privacy Policy | SoloSaaS",h1:"Privacy Policy",
 description:"What SoloSaaS collects about you and your product, why, who processes it, how long it is kept and how to have it deleted.",
 lede:"What SoloSaaS collects, why it needs it, and who else handles it.",
 sections:[
 ["Who we are",`<p>SoloSaaS (solosaas.co) matches SaaS founders with tools their product needs, and shows makers which founders may need theirs. It is run by <b>${ORG}</b>, Hyderabad, India, which is responsible for the data described here. Write to us at ${mail}.</p>`],
 ["What we collect",facts([
  ["Your account","Your email address, and a password that we store only as a one-way hash. We can’t read it. If you post a review or comment, or write to another founder, also the name you choose."],
  ["Your product","What we read from your website’s public pages: name, description, features, pricing, logo, screenshots, social links, integrations and a contact email at your own domain, if one is shown. From this we suggest what your product offers and needs."],
  ["What you do here","The products you open, visit and save, the SoloSaaS pages you use and for how long, and whether you use a phone or a computer. When you are logged in, this is linked to your account."],
  ["Your rough location","Your country, and city where available, worked out from your IP address on our own server. We never ask for your exact location."],
  ["What you post","Your reviews, ratings, comments, replies, votes and reports."],
  ["Your messages","The requests, messages and images you exchange with other founders, when they were sent and read, and whether you starred, muted, archived, blocked or reported a conversation."],
  ["Payments","If you add money to your wallet or buy Pro: the amount, date, payment or subscription ID, clicks charged and refunds. If you ask to hear about Pro, we keep that too. Your card or bank details go to Razorpay and never reach us."],
  ["Server logs","The IP address and time of each request, kept for about two weeks to keep the site secure."]
 ])],
 ["Why we use it",list(["To run your account and keep it secure.","To match products by what they offer and need.","To show makers how often their product was seen, opened and visited.","To understand which kinds of products interest you, so we can improve SoloSaaS and suggest better matches.","To take payments, charge valid clicks and send refunds.","To send emails you need, such as verification codes, and notices about comments, reviews and messages. You can turn those notices off from any of them.","To send you at most one email a day, around 9 AM your time, when new products may need yours or founders sent you requests. We work out your timezone from your connection. Every one of these emails has a link to stop them.","To pass requests and messages between founders, and to stop spam and abuse."])
  +note("We don’t sell or rent your data, show third-party ads, or use advertising pixels. We will only send you a product newsletter if you ask for one.")],
 ["Who can see what",facts([
  ["Other people","Your product’s listing, which comes from your public website. It has its own public page, and search engines can show that page once you confirm the product is yours. The page never shows your needs or your contact email."],
  ["Logged-in founders","Your reviews and comments, with your public name and product, and what we think your product may need. Never your email address."],
  ["A founder you talk to","Your name, your product, your messages, when you read theirs and when you are typing to them. They see your email address only if you write it in a message."],
  ["Makers","Totals for their own product, by country. They don’t see who you are."],
  ["Websites you visit","When you open a product’s website from here, its address carries a tag that says the visit came from SoloSaaS."],
  ["Our team","Account details, activity and payments, to run the service, help you and stop abuse. We don’t read your conversations. If one of you reports a conversation, we can read it up to the time of the report."]
 ])],
 ["Services we rely on",facts([
  ["Google Cloud","Hosts SoloSaaS in the United States and stores the images you send in messages. Google’s Gemini AI reads the text of public product websites to write listings. We don’t send it your password or payment details."],
  ["MongoDB Atlas","Stores our database."],
  ["TinyFish","Opens the public product websites we scan."],
  ["Zoho Mail","Sends and receives our email."],
  ["Razorpay","Processes payments and refunds. When you open its payment window, we share your email and the name on your account, so you don’t type them again."]
 ])+"<p>This means your data may be processed outside your country, including in the United States and India. Some logos and screenshots load directly from the product’s own website.</p>"],
 ["Cookies","<p>We use two cookies, and both are needed for the site to work. One keeps you logged in for up to 30 days. The other remembers the products you scanned before logging in, for up to 180 days. Razorpay may set its own cookies when you open its payment window.</p>"],
 ["How long we keep it",list(["<b>Your account, posts, messages and the products you showed interest in:</b> until you ask us to delete them.","<b>Pages used and time spent:</b> about 13 months.","<b>Server logs:</b> about two weeks.","<b>Payment records:</b> as long as tax and accounting law requires."])],
 ["If we contacted you first",`<p>We sometimes invite founders to SoloSaaS using a business email address published on their website. Every such email says how to opt out. Reply to it or write to ${mail}, and we will stop and delete your address, except for a note not to contact you again.</p>`],
 ["Your choices",`<p>You can ask for a copy of your data, correct it, delete it, or object to how we use it. You can also ask us to remove your product’s listing. Email ${mail} from the address on your account. We reply within seven working days. If you are unhappy with our answer, you can complain to the data protection authority where you live.</p>`],
 ["Children","<p>SoloSaaS is for people aged 18 or over who run or work on a product.</p>"],
 ["Changes","<p>If we change this policy, we change the date at the top. If the change is important, we email account holders before it takes effect.</p>"]
 ]},
{path:"/terms/",title:"Terms & Conditions | SoloSaaS",h1:"Terms & Conditions",
 description:"The agreement between you and SoloSaaS: listings, matches, reviews, prepaid promotion, acceptable use and liability.",
 lede:`The agreement between you and ${ORG} when you use SoloSaaS, in plain words.`,
 sections:[
 ["The agreement","<p>By using SoloSaaS at solosaas.co you agree to these terms and our <a href=\"/privacy/\">Privacy Policy</a>. You must be 18 or older and able to enter into a contract. If you don’t agree, please don’t use the service.</p>"],
 ["What SoloSaaS does",list(["It reads your product’s public website and suggests what your product offers and needs.","It shows you tools that fit those needs, and founders whose products may need yours.","It lets founders review and comment on products.","It lets founders send each other requests and talk privately.","It lets makers promote a listing, when paid promotion is open."])
  +note("Matches are suggestions made partly by AI, and they can be wrong. We don’t promise users, customers, sales, traffic or search rankings.")],
 ["Your account",list(["Use your own email address and keep your password private.","Each account can have one product.","Only add a product that you run or are allowed to represent.","To add a product, you sign up with an email address on its domain, which we verify with a code."])],
 ["Listings",`<p>Listing is free. Your listing is built from public information, and it may be incomplete or out of date. Tell us at ${mail} and we will correct or remove it. We may decline, edit or remove a listing that is misleading, unsafe, unlawful or not a real product.</p><p>You keep all rights in your product, name, logo and content. You allow us to show them on SoloSaaS and when we promote SoloSaaS listings.</p>`],
 ["Reviews and comments",list(["Post only what is honest and based on your own experience.","You can’t review your own product, or pay for or trade reviews.","Be respectful. Don’t post spam, private information or anything unlawful.","We may hide or remove posts that break these rules. A bad review of your product is not a reason to remove it."])],
 ["Requests and messages",list(["Write a personal note about how you can help. Don’t send bulk or misleading messages, or images you have no right to share.","You can send 5 free requests in total. All accounts for the same product share them. A founder receives at most 3 a week. We may change these limits.","You can write again only if the founder replies. After 3 messages without a reply, you wait for one.","Use an email address shared with you only for that conversation. Don’t add it to a mailing list.","You can block or report anyone. We can read a reported conversation, close it, and stop an account from sending messages."])],
 ["Paid promotion",facts([
  ["How it works","You add money to a prepaid wallet and start a campaign. Your product can then take turns with other promoted products in the top spots of “Tools for you”, up to 3 in every 15, for founders whose needs it matches. Promoted products don’t carry a separate tag in the list. We don’t promise a number of views or clicks."],
  ["What you pay for","Only valid clicks on Visit. The price per click, in US dollars, is shown before you start. Views and saves are free."],
  ["Repeat clicks","You pay at most once a day (UTC) for the same account clicking on your product. We also filter clicks that look automated."],
  ["Your control","You can pause at any time. A campaign stops when the wallet runs out. Wallet top-ups never renew and we never charge you for them automatically."],
  ["Price changes","If the click price changes, your campaign stops until you accept the new price."],
  ["Payments and refunds","Razorpay handles payments. Unused balance is covered by our <a href=\"/refunds/\">Refund Policy</a>."]
 ])+"<p>Wallet balance can only be used for promotion on SoloSaaS. It earns no interest and can’t be transferred to another account. Any taxes that apply are shown at checkout.</p>"],
 ["SoloSaaS Pro",facts([
  ["What it is","An optional monthly plan, when it is open: ₹1,975 a month in India and $24 a month everywhere else. Each paid month includes 25 requests and $5 of click credit for promotion."],
  ["It renews","Razorpay charges you every month until you cancel. We show the next payment date on your pricing page."],
  ["Unused requests and credit","They end with the month. Credit pays only for clicks on SoloSaaS. It can’t be withdrawn, transferred or refunded."],
  ["Cancelling","Cancel anytime on your pricing page. You keep Pro until the end of the month you paid for."],
  ["If a payment fails","Razorpay may try again. Without a payment, your account goes back to Free."]
 ])],
 ["Fair use","<p>You agree not to:</p>"+list(["click on listings to use up someone else’s budget, or use bots or fake accounts;","pretend to be another person or company;","copy SoloSaaS data in bulk, or use it to send spam;","break, overload or get around the limits of the service;","use SoloSaaS for anything unlawful or harmful."])+"<p>We may suspend or close an account that breaks these terms. If we do, we refund its unused wallet balance, unless the law or a fraud investigation prevents it.</p>"],
 ["Other founders’ products","<p>Products listed here belong to other companies. When you buy or use one, your agreement is with them. We don’t control or guarantee their quality, price, safety or support, so please check before you rely on one.</p>"],
 ["Availability","<p>We work to keep SoloSaaS running, but we can’t promise it will always be available or free of errors. We may change or end features. If we close the service, we will refund unused wallet balances.</p>"],
 ["Liability",`<p>SoloSaaS is provided “as is”. As far as the law allows, ${ORG} is not responsible for lost profits, lost data or indirect losses, or for products listed by others. Our total liability for a claim is limited to INR 5,000, or what you paid us in the 12 months before the claim, whichever is higher. Nothing here limits rights that the law doesn’t allow us to limit.</p>`],
 ["Ending your account",`<p>You can stop at any time. Email ${mail} to have your account deleted. We refund any unused wallet balance first.</p>`],
 ["Governing law","<p>These terms are governed by the laws of India. The courts in Hyderabad, Telangana have exclusive jurisdiction, unless consumer law where you live says otherwise.</p>"],
 ["Changes and contact",`<p>If we change these terms, we change the date at the top and email account holders about important changes before they apply. Questions go to ${mail}.</p>`]
 ]},
{path:"/refunds/",title:"Refund & Cancellation Policy | SoloSaaS",h1:"Refund & Cancellation Policy",
 description:"Wallet money you don’t use is refunded automatically after 30 days. How SoloSaaS refunds work, when they arrive and how to cancel.",
 lede:"If you add money to your wallet and don’t use it for 30 days, we refund it in full, automatically. You don’t need to ask.",
 sections:[
 ["The 30-day automatic refund","<p>The 30 days start from your latest wallet top-up or paid click, whichever came last. If neither happens again for 30 days, we send back everything left in your wallet.</p>"+facts([
  ["You never used it","You get the full amount back. For example, you add $25 and have no paid clicks for 30 days: we refund $25."],
  ["You used some of it","You get the rest back. For example, you add $25, spend $10 on clicks, then have no paid clicks for 30 days: we refund $15."],
  ["You are still using it","Nothing changes. Each paid click or top-up starts a new 30 days."]
 ])+"<p>When a refund starts, your wallet goes to zero and your campaign is paused. You can top up and start again at any time. Your free listing is not affected.</p>"],
 ["When the money arrives","<p>We normally start the refund within one day of the 30 days ending. It goes through Razorpay to the way you paid. It usually arrives within 5 to 7 working days, depending on your bank. We don’t charge a refund fee. If you paid in another currency, your bank’s exchange rate may change the final amount.</p>"],
 ["What isn’t refunded","<p>Valid clicks that were already delivered, because the visit has taken place. A click that didn’t lead to a signup or a sale is still a valid click.</p><p>A Pro month that has started, and its unused requests and credit. If we charged you by mistake, or Pro didn’t work and we couldn’t fix it, we refund that month.</p>"],
 ["If something went wrong",facts([
  ["You were charged twice","We refund the extra payment in full."],
  ["You paid, but your wallet is empty","Refresh the page. If the money still isn’t there, email us the payment ID. We will add it to your wallet or refund it."],
  ["Some clicks look wrong","Tell us the dates within 30 days. We check them and return the cost of any invalid clicks."],
  ["We close your account or the service","We refund your unused balance."]
 ])],
 ["Cancelling","<p><b>Wallet:</b> each top-up is a single payment and nothing renews. To stop spending, open <b>Promote</b> and press <b>Pause</b>.</p><p><b>SoloSaaS Pro:</b> open your pricing page and press <b>Cancel Pro</b>. You keep Pro until the end of the month you paid for, and you aren’t charged again.</p>"],
 ["Ask us",`<p>Email ${mail} from the address on your account, with the Razorpay payment ID from your receipt. We reply within two working days. This policy doesn’t take away any refund right you have by law.</p>`]
 ]},
{path:"/shipping/",title:"Delivery Policy | SoloSaaS",h1:"Delivery Policy",
 description:"SoloSaaS is an online service, so nothing is shipped. When your listing, matches and wallet top-ups become available.",
 lede:"SoloSaaS is an online service. We don’t ship anything, and there are no delivery charges.",
 sections:[
 ["When you get access",facts([
  ["Your listing and matches","Usually within a few minutes of scanning your website. Matches appear after you create an account."],
  ["Wallet top-ups","Normally as soon as Razorpay confirms your payment."],
  ["Promotion","Your campaign can start once your wallet has enough money for one click. How often it is shown depends on how many founders need what you offer."]
 ])],
 ["If something doesn’t arrive",`<p>Refresh the page once. If your top-up still isn’t there, email ${mail} with the Razorpay payment ID. We reply within two working days, and we add the money to your wallet or refund it.</p>`],
 ["Where it works","<p>In any country where you can open solosaas.co and where Razorpay accepts your payment. Prices are in US dollars (USD) and Indian rupees (INR). SoloSaaS Pro, when it is open, is ₹1,975 a month in India and $24 a month everywhere else. Promotion is priced in US dollars.</p>"]
 ]},
{path:"/contact/",title:"Contact SoloSaaS",h1:"Contact us",
 description:"How to reach SoloSaaS about your account, listing, payments, privacy or security. Email hi@solosaas.co.",
 lede:"A real person reads every email. Write from the address on your account, so we can help you faster.",
 sections:[
 ["Email",`<p class="big">${mail}</p><p>We reply within two working days.</p>`],
 ["What to include",facts([
  ["Payments and refunds","The Razorpay payment ID from your receipt."],
  ["Your listing","Your website address and what should be corrected or removed."],
  ["Reviews and comments","A link to the product and the text you are reporting."],
  ["Privacy","What you want us to send, correct or delete."],
  ["Security","The steps that show the problem. Please give us time to fix it before you make it public."]
 ])],
 ["Company",`<p><b>${ORG}</b><br>${ADDRESS.join("<br>")}</p>`]
 ]},
{path:"/about/",title:"About SoloSaaS: Customers Before Domain Rating",h1:"About SoloSaaS",
 description:"SoloSaaS helps SaaS founders find tools that fit and be seen by founders who may need their product. Relevance first, not DR.",
 lede:"SoloSaaS helps founders find tools that fit their product, and helps makers be seen by founders who may need what they built.",
 sections:[
 ["Why we built it","<p>Most launch advice ends with a list of directories and a higher Domain Rating. That score can go up while signups stay flat. A backlink tells search engines something about your site. It doesn’t put your product in front of a person who has the problem you solve.</p><p>So we start with a different question: <b>does the person seeing this product have a reason to need it?</b></p>"],
 ["How it works",list(["<b>You paste your URL.</b> We read your public website.","<b>We suggest what your product offers and needs.</b> For example, you may offer email marketing and need payments.","<b>We compare it with other products.</b> “Tools for you” shows what may help you. “Who needs you” shows founders who may need yours."])],
 ["What we don’t do",list(["We don’t sell backlinks or Domain Rating.","We don’t promise users, traffic or sales.","We don’t show a promoted product to founders it doesn’t match. Makers can pay for up to 3 of every 15 spots in “Tools for you”."])],
 ["Who runs it",`<p>SoloSaaS is run by ${ORG} in Hyderabad, India. The same company makes <a href="https://heyclipo.com">HeyClipo</a>, an AI video editor. Say hello at ${mail}.</p>`]
 ]}
];
