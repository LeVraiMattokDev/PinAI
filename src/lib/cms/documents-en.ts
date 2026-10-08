/**
 * Les textes du site en anglais, document par document.
 *
 * Ils suivent la version française de documents.ts champ pour champ : un
 * champ absent ici retombe sur le français, ce qui laisserait une phrase en
 * français au milieu d'une page anglaise. documents-en.test.ts le vérifie ;
 * changer un texte français, c'est changer celui-ci dans le même commit.
 *
 * Les e-mails et les prompts du modèle n'y sont pas : ils restent des
 * réglages de la console.
 */
import { DOCS_EN } from "@/lib/legal-en";

export const DEFAULTS_EN: Record<string, Record<string, unknown>> = {
  landing: {
    badge: "Made in Granges, Switzerland",
    title: "The assistant that *remembers* you",
    subtitle: "It learns your trade, your projects and the way you write. You draft {mot} without explaining everything again.",
    rotatingWords: [
      "a quote",
      "a tricky email",
      "the meeting minutes",
      "a cover letter",
    ],
    promptExamples: [
      "Ask PinAI anything…",
      "Summarise this PDF in ten lines",
      "Reply politely to this unhappy client",
      "Explain this electricity bill to me",
    ],
    suggestions: [
      "Write an email",
      "Summarise a document",
      "Proofread a text",
      "Prepare a presentation",
      "Explain a concept",
    ],
    note: "Free, no credit card.",
    previewEyebrow: "The app",
    captionLabel: "Screenshot of the app: a conversation with PinAI.",
    previewTitle: "A real conversation, untouched",
    featuresEyebrow: "Also",
    featuresTitle: "What else it does",
    features: [
      {
        n: "01",
        title: "Your conversations stay yours",
        body: "They train no AI, not ours and not anyone else's. Your account and your memory are stored on our own servers, in Granges.",
      },
      {
        n: "02",
        title: "It reads what you show it",
        body: "A photo, a 40-page PDF, a Word file. Attach it, ask your question.",
      },
      {
        n: "03",
        title: "It draws, and it listens",
        body: "Describe an image, it draws it. Dictate your message, it writes it.",
      },
    ],
    featuresLink: "The whole product →",
    memoryEyebrow: "Memory",
    memoryTitle: "What it remembers, you can read.",
    memoryNotes: [
      "Prefers short answers, in bullet points.",
      "Runs a carpentry workshop in Sion.",
      "Is preparing the general meeting on 14 November.",
      "Always wants sources for research.",
    ],
    memoryFoot: "Don't like a note? One click and it's gone.",
    faqTitle: "Questions",
    faq: [
      {
        q: "Where is my data?",
        a: "Your account, your conversations and your memory live on the servers of the PinStudio association, on its premises in Granges. To write an answer, your messages go through the provider that runs the model, sometimes outside Switzerland. Never with your name or email address.",
      },
      {
        q: "Do my conversations train an AI?",
        a: "No. Not ours, not anyone else's.",
      },
      {
        q: "How does it remember me?",
        a: "Through short notes you can read, edit or delete in the Memory panel. All of them are attached to every message, with no hidden selection: what you read is exactly what it receives. One switch turns it all off.",
      },
      {
        q: "What about my team's documents?",
        a: "In a team, PinAI searches the shared documents for the passages that matter to each question. A file attached to a message is read in full, up to 60,000 characters.",
      },
      {
        q: "How much does it cost?",
        a: "Free costs nothing and needs no card. Paid plans start at €5 a month; everything is on the Pricing page.",
      },
      {
        q: "Which languages?",
        a: "The app is in French and English. The assistant answers in the language you write in.",
      },
    ],
    closingTitle: "Try it this week",
    closingBody: "Ask a first question. By the second one, it will already know who it's talking to.",
    closingCta: "Create a free account",
  },

  produit: {
    eyebrow: "Product",
    title: "What PinAI does for you",
    intro: "Most assistants forget everything between two visits. PinAI keeps what matters, and uses it.",
    blocks: [
      {
        n: "01",
        title: "A memory you can read",
        body: "It notes what doesn't change from one day to the next: your language, your trade, your tools. You see every note.",
        items: [
          "The Memory panel lists everything it has kept",
          "Every note can be edited or deleted",
          "One switch turns it all off",
        ],
        media: "preview, the Memory panel",
      },
      {
        n: "02",
        title: "The answer writes itself in front of you",
        body: "Word by word. You see at once whether it's heading the right way, and you can stop it whenever you like.",
        items: [
          "Readable from the first word",
          "Can be stopped at any time",
          "Three assistants, from the fastest to the most thoughtful",
        ],
        media: "preview: an answer being written",
      },
      {
        n: "03",
        title: "Images and documents",
        body: "Screenshot, photo, Word file: it reads it and talks it through with you. Code comes in blocks ready to copy.",
        items: [
          "Two images per message",
          "PDF, Word, text, Markdown, CSV",
          "It draws too, from a simple description",
        ],
        media: "preview, an image discussed in the thread",
      },
    ],
    stepsTitle: "Getting started",
    stepsIntro: "Three steps",
    steps: [
      {
        n: "01",
        title: "Create an account",
        body: "An email address is enough. You pick a plan afterwards, and change it whenever you like.",
      },
      {
        n: "02",
        title: "Ask your question",
        body: "As you would a colleague. Attach an image when it says it better than you.",
      },
      {
        n: "03",
        title: "Come back",
        body: "That's where it shows: it already knows who it's talking to.",
      },
    ],
    closingTitle: "The easiest way is to try it",
    closingPrimary: "Create a free account",
    closingSecondary: "See pricing",
  },

  tarifs: {
    title: "Pricing",
    intro: "Every plan includes everything: memory, documents, images, PinBot and its computer. What changes is the volume. A percentage in the app tells you where you stand; it resets every week.",
    tableTitle: "What each plan covers",
    tableHead: ["Free", "Lite", "Pro", "Max", "Ultra"],
    tableRows: [
      { label: "Persistent memory", values: ["Yes", "Yes", "Yes", "Yes", "Yes"] },
      { label: "Reads images and documents", values: ["Yes", "Yes", "Yes", "Yes", "Yes"] },
      { label: "Export your data", values: ["Yes", "Yes", "Yes", "Yes", "Yes"] },
      { label: "Priority support", values: ["No", "No", "Yes", "Yes", "Yes"] },
      { label: "Early access to new models", values: ["No", "No", "No", "Yes", "Yes"] },
    ],
    tableNote: "Volume is measured against the Free plan. A long answer, an attachment or a PinBot task weighs more than a simple message, and uses the volume faster.",
    etudiantTitre: "Studying?",
    etudiantTexte: "Students pay {remise}% less, with a valid student card.",
    etudiantBouton: "Ask for the student price",
    etudiantNote: "Requests are checked by hand: tell us your school and anything that helps us verify. You'll get an email once it's decided.",
    faqTitle: "Questions",
    faq: [
      {
        q: "What happens when I reach 100%?",
        a: "Sending pauses until the renewal. Nothing extra is charged unless you ask for it, and your conversations stay readable.",
      },
      {
        q: "What is a computer hour?",
        a: "The time PinBot's computer is switched on: it starts when a task needs it and goes to sleep after ten idle minutes. Hours are counted per month from your subscription date, and you use them as you like, in one go or several. Unused hours don't carry over.",
      },
      {
        q: "And when my computer hours run out?",
        a: "PinBot carries on without a screen: it searches, reads, writes and runs your routines. It gets its computer back when your hours renew.",
      },
      {
        q: "Why a percentage instead of a number of messages?",
        a: "Because a quick question and rewriting a whole website don't cost the same.",
      },
      {
        q: "Do my conversations train an AI?",
        a: "No, never. They are used to answer you, and disappear with your account.",
      },
      {
        q: "What exactly does it remember about me?",
        a: "Open the Memory panel: it's all there, in plain words. Every note can be edited or deleted.",
      },
      {
        q: "Where is my data?",
        a: "On our servers, in Granges. Your messages go through the provider that writes the answers, without your name or email address.",
      },
      {
        q: "Can I change plans mid-month?",
        a: "Yes, any time, from your settings. The new plan applies as soon as the payment goes through.",
      },
    ],
  },

  assistants: {
    eyebrow: "Assistants",
    title: "One assistant for each job",
    intro: "They all live in the same app and share the same memory. What changes is how they answer: length, tone, level of detail. You pick one when you start a conversation.",
    listTitle: "Available assistants",
    note: "This list changes: an assistant can be added, renamed or removed. A conversation keeps the assistant it started with, even if it leaves the list.",
    closingTitle: "You choose in the conversation",
    closingBody: "The picker sits below the message box, on your first message.",
    closingCta: "Open the chat",
  },

  contact: {
    title: "Contact us",
    intro: "A question, a fault, an idea: write to contact@pinstudio.ch. PinStudio is a small association, and a person will answer you.",
    email: "contact@pinstudio.ch",
    subjects: [
      { label: "A question about PinAI", ph: "Tell us what you're trying to do." },
      {
        label: "Something isn't working",
        ph: "Describe what's going wrong. The date and time of the conversation help us find the cause.",
      },
      { label: "Billing", ph: "Invoice number or the email address of the account." },
      {
        label: "Associations and schools",
        ph: "Tell us briefly about your organisation and how you would use PinAI.",
      },
    ],
    cards: [
      {
        title: "Is something down?",
        body: "The status page shows what's working and any ongoing incidents. Check it before writing.",
        cta: "See the status page →",
        href: "/statut",
      },
      {
        title: "Associations and schools",
        body: "Reduced price on request. Write to us and tell us about your organisation.",
        cta: "See pricing →",
        href: "/tarifs",
      },
      {
        title: "Your data",
        body: "To see, correct or delete your data, the privacy policy explains what to ask for and who to ask.",
        cta: "Read the privacy policy →",
        href: "/legal",
      },
    ],
    address: ["PinAI by PinStudio", "Route de la Crête Blanche 28A", "3977 Granges", "Switzerland"],
  },

  // Les notes de version suivent la française une à une : même ordre, mêmes
  // versions, mêmes illustrations. Les étiquettes NEW, IMPROVED et FIXED sont
  // reconnues par la page comme NOUVEAU, AMÉLIORÉ et CORRIGÉ.
  changelog: {
    title: "What's changed",
    intro: "A release roughly every two weeks. Minor fixes aren't listed.",
    releases: [
      {
        date: "6 September 2026",
        image: "/televerse/10f2dd4c819b14c8.png",
        intro: "Response effort, web search and image generation arrive in the conversation.",
        items: [
          "NEW: Choose the response effort for each message: Default, Fast, Balanced or Thorough.",
          "NEW: PinAI shows how long it has been thinking while it prepares an answer.",
          "NEW: Web search, switched on from the message box.",
          "NEW: Generate images from a conversation.",
          "NEW: Every plan includes an image generation quota.",
          "NEW: The number of images you have left is shown in the message box.",
          "IMPROVED: Answers stay smooth on long or complex requests.",
          "IMPROVED: Answers make better use of the conversation, your memory and attached documents.",
          "IMPROVED: Image generation works with more models.",
          "IMPROVED: Temporary generation errors are better detected and tracked, for a more reliable service.",
          "IMPROVED: On mobile, the message box actions fit in a clear grid, and the send button is always within reach.",
          "IMPROVED: Long assistant names are cut off cleanly on mobile.",
          "FIXED: The stop button really stops the answer in progress.",
          "FIXED: The web search button runs a search when you turn it on.",
          "FIXED: On mobile, the Attach, assistant, effort, Web and Image buttons no longer overlap.",
        ],
        media: "Preview of version 0.2",
        title: "Response effort, web search and images",
        version: "v0.2",
      },
      {
        date: "2 September 2026",
        intro: "The quota becomes weekly, the Ultra plan arrives, and Rabbit 1 spends less time thinking before it answers.",
        items: [
          "NEW: The quota moves from monthly to weekly with the same amounts: what you had per month is now available every week.",
          "NEW: The Ultra plan arrives, for anyone who needs more than Max.",
          "IMPROVED: The Free plan is more generous.",
          "FIXED: Rabbit 1 no longer thinks for too long before answering.",
          "FIXED: Security update.",
        ],
        media: "Illustration for version 0.1.1",
        title: "Weekly quota and the Ultra plan",
        version: "v0.1.1",
      },
      {
        date: "2 September 2026",
        intro: "The first public version: conversations, memory, attachments, accounts and plans. Ready for daily use, still being polished.",
        items: [
          "NEW: conversations with a memory that carries over from one to the next, which you can read and edit.",
          "NEW: reads attached images and documents, including PDF and Word.",
          "NEW: several assistants to choose from, switchable mid-conversation.",
          "NEW: accounts, plans and a quota shown as a percentage of use.",
        ],
        media: "Preview of the conversation screen",
        title: "First release",
        version: "v0.1",
      },
    ],
  },

  site: {
    metaTitle: "PinAI · The AI assistant that remembers you",
    metaDescription: "An AI assistant that learns your trade, and PinBot, an agent with its own computer. Your conversations train no AI. Made in Switzerland, free to try.",
    footerTagline: "The assistant that doesn't start from scratch. Made in Granges, Switzerland.",
    copyright: "© 2026 PinAI by PinStudio",
  },

  // Les documents légaux, traduits à part (legal-en.ts) : la version
  // française fait foi, ce que la traduction annonce elle-même.
  legal: {
    docs: Object.entries(DOCS_EN).map(([key, doc]) => ({
      key,
      label: doc.label,
      title: doc.title,
      updated: doc.updated,
      sections: doc.sections.map((s) => ({ h: s.h, paras: s.paras, list: s.list ?? [] })),
    })),
  },
};
