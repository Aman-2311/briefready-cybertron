import { ProductFrame, ScopeGallery } from "./ProductShowcase";
import { useState } from "react";
import { FileDown, FileInput, History, Languages, MessagesSquare, Quote } from "lucide-react";
import { FooterModals } from "../FooterModals";
import s from "./landing.module.css";

const messages = [
  ["Make it modern.", "Modern isn’t a design specification.", "Design ambiguity", "Which reference should guide the look?"],
  ["Need it ASAP.", "Unfortunately, ASAP isn’t a date.", "Undefined deadline", "When does it need to go live?"],
  ["Budget is flexible.", "Flexible in which direction?", "Unclear budget", "What range can we work within?"],
  ["Just one small change.", "Three features later…", "Scope expansion", "Which items belong in this release?"],
  ["Make it simple, like Amazon.", "Simple for whom?", "Expectation mismatch", "Which part of the shopping experience matters most?"],
  ["We discussed this earlier.", "Somewhere in 147 messages.", "Missing evidence", "Which message confirmed the decision?"],
];

export function ProblemStories() {
  return (
    <section id="reality" className={s.lpSection}>
      <div className={s.lpContainer}>
        <span className={s.lpEyebrow}>The reality of client work</span>
        <h2 className={s.lpSectionTitle}>Apparently, everything is a small change.</h2>
        <p className={s.lpSubtext}>Six fictional messages you might recognize. The tricky part is what goes unsaid.</p>
        <ul className={s.stories}>
          {messages.map(([message, aside, risk, question]) => (
            <li key={risk}>
              <blockquote>“{message}”</blockquote>
              <p>{aside}</p>
              <strong>{risk}</strong>
              <p>{question}</p>
            </li>
          ))}
        </ul>
        <h3 className={s.bridge}>Ambiguity is normal. Building around it shouldn’t be.</h3>
      </div>
    </section>
  );
}

export function ScopeStory() {
  return (
    <section id="scope" className={s.lpSection}>
      <div className={s.lpContainer}>
        <span className={s.lpEyebrow}>When requirements change</span>
        <h2 className={s.lpSectionTitle}>A small request. A bigger commitment.</h2>
        <p className={s.lpSubtext}>Illustrative bike shop project · All amounts are examples.</p>
        <blockquote className={s.followUp}>“Can we also add online payments?”</blockquote>
        <div className={s.comparison}>
          <article>
            <strong>Approved baseline · v1</strong>
            <h3>₹45,000</h3>
            <p>Website and repair booking</p>
            <p>Delivery by 15 February 2027</p>
          </article>
          <article>
            <strong>Proposed change · Awaiting approval</strong>
            <h3>₹55,000 <small>+₹10,000</small></h3>
            <p>Website and repair booking, plus Razorpay payments</p>
            <p>Same deadline. The dashboard stays outside scope.</p>
          </article>
        </div>
        <ScopeGallery />
        <div className={s.notes}>
          <p><b>Proposal</b>Accepting an item puts it in the request you send. The agreed scope stays at v1.</p>
          <p><b>Recorded approval</b>Only after the client explicitly agrees do you record the source, date and evidence to create v2.</p>
          <p><b>Historical version</b>Reopen v1 to see what the original ₹45,000 covered and compare it with v2.</p>
        </div>
      </div>
    </section>
  );
}

const capabilities = [
  [Quote, "requirements", "Trace the requirement", "Check “two revision rounds” against the client’s exact words. A matching quote still needs your judgment."],
  [Languages, null, "Work across languages", "Bring English, Hindi, Marathi or mixed messages. Choose English, Hinglish, Hindi or Marathi for output."],
  [FileInput, null, "Bring the conversation", "Import TXT, EML, Markdown or selectable-text PDFs. Review the extracted text or transcribe a screenshot with Gemini."],
  [MessagesSquare, "reply", "Close the open questions", "Share ranked questions by link. Paste the returned answers and review conflicts before applying them."],
  [History, "history", "Keep the agreement in view", "Compare follow-ups with the latest agreed scope. Review exclusions, fees and delivery changes alongside prior versions."],
  [FileDown, "brief", "Take the brief with you", "Export standard or agreed briefs as PDF, download Markdown or save a portable project backup as JSON."],
] as const;

export function Capabilities() {
  return (
    <section id="capabilities" className={s.lpSection}>
      <div className={s.lpContainer}>
        <span className={s.lpEyebrow}>Capabilities</span>
        <h2 className={s.lpSectionTitle}>A record of what you promised and why.</h2>
        <div className={s.tiles}>
          {capabilities.map(([Icon, screen, title, text]) => (
            <article key={title}>
              <Icon aria-hidden="true" size={24} />
              <h3>{title}</h3><p>{text}</p>
              {screen && <ProductFrame screen={screen} detail />}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function UseCases() {
  return (
    <section id="use-cases" className={s.lpSection}>
      <div className={s.lpContainer}>
        <span className={s.lpEyebrow}>Who it’s for</span>
        <h2 className={s.lpSectionTitle}>Built for people who build for others.</h2>
        <div className={s.audiences}>
          <p><b>Freelancers</b>Before quoting a store redesign, ask whether checkout is included and how many revisions the price covers.</p>
          <p><b>Small fixed-price agencies</b>Share an exported brief with the team so everyone can see why the dashboard was left out of the first release.</p>
          <p><b>Independent developers and designers</b>Turn “simple login” into a decision about passwords, email links or social sign-in.</p>
          <p><b>Student project teams</b>Record which features your mentor expects in the prototype and which can wait for the final demo.</p>
        </div>
      </div>
    </section>
  );
}

export function Trust() {
  const [open, setOpen] = useState(false);
  return (
    <section id="privacy" className={s.lpSection}>
      <div className={s.lpContainer}>
        <span className={s.lpEyebrow}>Trust and privacy</span>
        <h2 className={s.lpSectionTitle}>Your decisions stay in your hands.</h2>
        <div className={s.notes}>
          <p><b>Saved in this browser</b>Projects stay in browser storage. Anyone with profile access can read or edit them. Export unencrypted JSON backups before clearing data and store them privately.</p>
          <p><b>What leaves the browser</b>Submitted text may reach Gemini or Groq after best-effort contact masking. Screenshots go to Gemini unmasked. Provider keys stay on the server.</p>
          <p><b>You make the call</b>Compare AI suggestions with source evidence. AI can misread a quote. Record explicit client approval before applying changes to agreed scope.</p>
        </div>
        <button className={s.textLink} onClick={() => setOpen(true)}>Read privacy information</button>
        <FooterModals activeModal={open ? "privacy" : null} onClose={() => setOpen(false)} />
      </div>
    </section>
  );
}

const questions = [
  ["Who is BriefReady designed for?", "Freelancers and small agencies scoping fixed-price work. Independent builders and student teams can use the same review process."],
  ["Do I need an account?", "No. Open the workspace directly in your browser."],
  ["Can I use Hindi or Marathi?", "Yes. You can also use English and mixed-language messages. Check translations and Hinglish interpretations against the original."],
  ["Can I import WhatsApp chats or documents?", "Export the chat manually and import its text file. EML, Markdown and selectable-text PDFs also work. BriefReady does not connect to WhatsApp or email accounts. Scanned PDFs need a text alternative."],
  ["What if the client changes the scope?", "Compare the new message with your baseline or latest approved version. Review the difference and send a proposal with any fee or deadline changes."],
  ["Does BriefReady approve requirements automatically?", "It can label a requirement Confirmed when it finds support in the message. That label does not establish client approval. Review the evidence and record approval yourself."],
  ["Where are my projects stored?", "In this browser profile. They do not sync across devices. Submitted analysis text and screenshots can also be processed externally."],
  ["Can I export a brief or back up projects?", "Download PDF or Markdown to share a brief. Use JSON to back up and restore saved projects. Protect that file because it can contain client messages."],
  ["How do answer links work?", "Anyone with the link can read the questions and choices. The client selects answers and returns them by copy or WhatsApp. Paste the reply into the workspace for review."],
  ["Does a brief replace a legal contract?", "No. It documents project decisions. A manually recorded approval is not an authenticated digital signature."],
];

export function FAQ() {
  return (
    <section id="faq" className={s.lpSection}>
      <div className={s.lpContainer}>
        <span className={s.lpEyebrow}>FAQ</span>
        <h2 className={s.lpSectionTitle}>Good questions deserve clear answers.</h2>
        <div className={s.faq}>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}<span aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
