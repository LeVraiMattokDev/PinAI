/**
 * Traduction anglaise des documents légaux, offerte par commodité.
 *
 * Elle suit legal.ts section par section et paragraphe par paragraphe, pour
 * que les deux versions restent alignées ; seule la première section de
 * chaque document porte une phrase de plus, qui rappelle que la version
 * française fait foi. En cas d'écart, c'est le français qui prévaut : toute
 * modification de legal.ts doit donc être reportée ici dans le même commit,
 * sans quoi la traduction promettrait autre chose que le texte qui engage.
 */

import type { LegalDoc } from "@/lib/legal";

export const DOCS_EN: Record<string, LegalDoc> = {
  privacy: {
    label: "Privacy",
    title: "Privacy policy",
    updated: "7 October 2026",
    sections: [
      {
        h: "Who processes your data",
        paras: [
          "This is a translation provided for convenience. The French version is the legally binding one.",
          `PinAI is a service of the association PinStudio (pinstudio.ch), available at ai.pinstudio.ch. For any question about your data: contact@pinstudio.ch.`,
        ],
        list: null,
      },
      {
        h: "What we collect",
        paras: [
          "Three categories of data: the account information you give us, the content of your conversations, and technical data needed for the service to work.",
        ],
        list: [
          "Account: email address, display name, password stored as a hash (never in plain text).",
          "Content: your messages, the images you attach to them, the assistant's replies, and the memory notes it draws from them.",
          "Usage: volume consumed per message, timestamps, and server error logs.",
          "Payment: if you take out a subscription, a Stripe customer identifier. No bank card data passes through our servers or is stored by us.",
          "PinBot, if your plan includes it: the thread with the bot, its notes, its routines, the log of what it has done, and the folder and browser profile of its computer, including the logins to websites that you have opened there.",
        ],
      },
      {
        h: "PinBot, the background agent",
        paras: [
          "PinBot acts on your behalf, at your request or according to the routines you give it, even when the application is closed. Before sending a message, paying, publishing, deleting or submitting a form, it stops and asks for your approval.",
          "Its computer runs on the association's servers, isolated from the rest of the service, with limited access to the public Internet. The passwords you type into it when you take control never pass through the assistant.",
          "To do its work, PinBot sends what it reads to the provider that runs the model: your requests, its notes, the text of the pages it visits, the output of its commands and, with an assistant that reads images, screenshots of its screen.",
        ],
        list: null,
      },
      {
        h: "The assistant's memory",
        paras: [
          "As you talk, PinAI records short notes about what remains true about you: preferred formats, professional context, explicit constraints. These notes are linked to your account and attached to every question you ask.",
          "You can read them in full, correct them, delete them one by one or all at once, and switch memory off entirely, from the \"Memory\" panel in the application and the tab of the same name in your settings.",
        ],
        list: null,
      },
      {
        h: "What we do not do with it",
        paras: [
          "Your conversations are not used to train any artificial intelligence, neither ours nor anyone else's. We do not sell or rent any personal data, and we do not show advertising.",
        ],
        list: null,
      },
      {
        h: "Cookies and audience measurement",
        paras: [
          "The service sets two kinds of cookies. The first kind is essential: these cookies keep your session open and protect forms. They cannot be refused, because without them you cannot log in.",
          "The second kind is used for audience measurement, through Google Analytics, and concerns only the public website: which pages are read, in what order, from what type of device. These cookies are only set after your explicit consent, requested on your first visit; until you have accepted, no request is sent to Google. The content of your conversations is never included.",
          "You can change your choice at any time using the \"Cookies\" link in the footer.",
        ],
        list: null,
      },
      {
        h: "Retention period",
        paras: [
          "A deleted conversation is deleted immediately and permanently, together with its messages. The same applies to memory notes. Deleting your account, which you can do from your settings, erases all associated content, except where the law requires us to keep accounting records relating to invoices.",
          "Usage records are kept for billing and quota tracking.",
          "PinBot data, including its computer, is erased as soon as your subscription actually ends and when your account is deleted. If you lose access in any other way (for example, when a team seat is removed), it is erased after twenty-four hours. A failed payment that the payment provider retries does not erase anything.",
        ],
        list: null,
      },
      {
        h: "Subprocessors",
        paras: [
          "The service relies on a small number of providers. The detailed list is set out in the \"Subprocessors\" document.",
          `Important: writing the replies is entrusted to an external provider, to whom your messages are sent. Processing may therefore take place outside Switzerland and outside the European Union.`,
        ],
        list: null,
      },
      {
        h: "Your rights",
        paras: [
          "You can access, correct, export or have your data deleted at any time from your account settings, or by writing to us. Under the Swiss Federal Act on Data Protection (FADP) and, where applicable, the GDPR, you also have a right to object and a right to lodge a complaint with the competent authority, which in Switzerland is the Federal Data Protection and Information Commissioner.",
        ],
        list: null,
      },
    ],
  },

  terms: {
    label: "Terms of use",
    title: "General terms of use",
    updated: "7 October 2026",
    sections: [
      {
        h: "Purpose",
        paras: [
          "This is a translation provided for convenience. The French version is the legally binding one.",
          "These terms govern access to the PinAI service, published by the association PinStudio. Creating an account constitutes unreserved acceptance of these terms.",
        ],
        list: null,
      },
      {
        h: "Account and use",
        paras: [
          "Your account is personal. You are responsible for keeping your login details confidential.",
        ],
        list: [
          "You are responsible for what you send to the assistant, whether text or images, and you must hold the necessary rights.",
          "Circumventing usage limits by automated means will lead to the suspension of your account.",
          "The service must not be used to produce unlawful content or content that infringes the rights of others.",
          "To draw a specific subject (a character, a person, a place, a brand), the assistant may search the web for reference images and draw on them. The resulting images remain your responsibility: you must make sure you respect the image rights of the people depicted, copyright and trade marks, in particular before sharing them.",
        ],
      },
      {
        h: "Usage limits",
        paras: [
          "Each plan includes a weekly processing volume, shown as a usage percentage in the application. The counter resets every week on your account's anniversary date (the date of your subscription if you have one, otherwise the date you signed up): someone who signs up on a Thursday sees their quota reset every Thursday. Generated images are deducted from this same volume, according to their processing cost, just like messages.",
          "Once the volume is reached, sending new messages is suspended until the next cycle. No overage is charged without your consent.",
        ],
        list: null,
      },
      {
        h: "PinBot",
        paras: [
          "Plans that include it give access to PinBot, an agent that acts on your behalf in the background, and where applicable to a computer for a number of hours per month shown on the Pricing page. Its calls to the model count towards the plan's weekly volume.",
          "You remain responsible for what you ask it to do, for the actions you approve, and for the use it makes of the accounts you connect it to. PinBot can make mistakes: check what it produces before relying on it, as with any PinAI reply.",
          "The computer shuts down by itself after ten minutes of inactivity, and may be shut down at any time, in particular when the service's capacity is reached. Its content is erased at the end of the subscription.",
        ],
        list: [
          "PinBot must not be used to access a system without authorisation, to circumvent the terms or protections of another service, or to send bulk messages.",
          "Its computer must not be used for mining, for attacking or scanning networks, or for hosting or distributing unlawful content.",
          "Any use to the contrary leads to the immediate shutdown of the computer and may lead to the suspension of your account.",
        ],
      },
      {
        h: "Subscription and billing",
        paras: [
          "Paid plans are billed in advance through Stripe, monthly or annually. You can change plan or cancel from the customer portal available in your settings. Cancellation takes effect at the end of the current period, with no refund for the remaining time unless the law provides otherwise.",
        ],
        list: null,
      },
      {
        h: "Availability",
        paras: [
          "The service is provided as is, with no contractual service level commitment. Known outages are published on the status page.",
        ],
        list: null,
      },
      {
        h: "Liability",
        paras: [
          "PinAI produces automatically generated replies, which may contain errors. It is up to you to check any information before using it. The association cannot be held liable for the consequences of any use of these replies; in any event, its liability is limited to the amounts paid during the last twelve months.",
        ],
        list: null,
      },
      {
        h: "Governing law",
        paras: [
          "These terms are governed by Swiss law. The place of jurisdiction is Sierre, subject to mandatory provisions protecting consumers.",
        ],
        list: null,
      },
    ],
  },

  imprint: {
    label: "Legal notice",
    title: "Legal notice",
    updated: "1 September 2026",
    sections: [
      {
        h: "Publisher",
        paras: [
          "This is a translation provided for convenience. The French version is the legally binding one.",
          `PinStudio, an association under Swiss law within the meaning of Articles 60 et seq. of the Swiss Civil Code.`,
          `Address: Route de la Crête Blanche 28A, 3977 Granges, Switzerland`,
        ],
        list: null,
      },
      {
        h: "Contact",
        paras: [
          `Association website: pinstudio.ch, Service: ai.pinstudio.ch`,
          `Responsible for publication: Mathys Cerdeira, President of PinStudio`,
          `Contact: contact@pinstudio.ch, Automatic messages from the service are sent from noreply@pinstudio.ch, an address that does not receive replies.`,
        ],
        list: null,
      },
      {
        h: "Hosting",
        paras: [
          `The application is hosted by the association itself, on its own servers, at its premises in Granges (Switzerland). No third-party host is involved.`,
        ],
        list: null,
      },
      {
        h: "Intellectual property",
        paras: [
          "All elements of the site (texts, interface, visual identity, code) are the property of the association PinStudio, with the exception of content submitted by users, who retain full ownership of it.",
        ],
        list: null,
      },
    ],
  },

  subprocessors: {
    label: "Subprocessors",
    title: "List of subprocessors",
    updated: "7 October 2026",
    sections: [
      {
        h: "Infrastructure",
        paras: [
          "This is a translation provided for convenience. The French version is the legally binding one.",
          "The infrastructure is run by the association itself. Only the writing of replies goes through an external provider.",
        ],
        list: [
          "Application hosting: no provider. The application runs on the association's servers, at its premises in Granges (Switzerland).",
          "Database: no provider. The Postgres database holding accounts, conversations and memory runs on the same machine, at the association's premises.",
          "PinBot computers: no provider. The containers run on the same machine, at the association's premises.",
        ],
      },
      {
        h: "Message processing",
        paras: [
          "Your messages and the images you attach are sent to the provider that runs the model and writes the replies. This processing may take place outside Switzerland, in particular in the United States. Your data is never used to train artificial intelligence: we only select providers that commit to this.",
          "When you ask for an image of a specific subject, the request is also used for a web search to find reference images; these are sent along with the request to the model that draws.",
          "For PinBot, this also includes what the bot reads while working: the text of the pages it visits, the output of its commands and, with an assistant that reads images, screenshots of its computer's screen.",
          "We do not send your name or your email address with your messages: only the content of the conversation and the memory notes needed for the reply are sent.",
        ],
        list: null,
      },
      {
        h: "Support and billing",
        paras: [
          "These providers only access account data, never the content of conversations.",
        ],
        list: [
          "Stripe, payments, subscriptions and invoices.",
          "SMTP2GO, transactional emails: address confirmation and password reset.",
        ],
      },
      {
        h: "Audience measurement",
        paras: [
          "Google Ireland Limited (Google Analytics) receives the pages viewed on the public website, and only if you have accepted measurement cookies. Until you have accepted, no request is sent to Google.",
          "This provider has no access to your conversations, your account or your email address. You can change your choice at any time using the \"Cookies\" link in the footer.",
        ],
        list: null,
      },
      {
        h: "Notification of changes",
        paras: [
          "Any addition to this list is announced to active accounts before it takes effect.",
        ],
        list: null,
      },
    ],
  },
};
