import Link from "next/link";

export const metadata = {
  title: "Privacy · Orderable",
  description: "What Orderable stores and sends when you connect WhatsApp.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 px-5 py-10 text-text-primary sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="text-body-medium text-accent-600 hover:underline">
          Orderable
        </Link>
        <Link href="/sign-up" className="text-body-2-medium text-accent-600 hover:underline">
          Create workspace
        </Link>
      </header>

      <article className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-caption-1-medium text-text-tertiary">Privacy information</p>
          <h1 className="text-display-3-medium">Your data in Orderable</h1>
          <p className="text-body-2-regular text-text-secondary">
            This page describes the data the current Orderable application handles. It is not a
            statement about the policies of WhatsApp, Groq, or hosting providers.
          </p>
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="text-heading-2-medium">What the app handles</h2>
          <p className="text-body-2-regular text-text-secondary">
            When a seller connects WhatsApp and monitors chats, Orderable stores selected direct-chat
            message text, message identifiers and timestamps, contact names and phone numbers when
            available, and order details reviewed in the dashboard. It also stores account, session,
            WhatsApp connection, and order review information. The app does not monitor group chats.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-heading-2-medium">AI processing</h2>
          <p className="text-body-2-regular text-text-secondary">
            For incoming messages, Orderable sends message text and relevant conversation history or
            existing order details to Groq to extract order information. The app does not call Groq
            just to check service health. Review extracted details before acting on them; AI output can
            be incorrect. Orderable does not send WhatsApp replies automatically.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-heading-2-medium">Storage and retention</h2>
          <p className="text-body-2-regular text-text-secondary">
            Application records are stored in the configured PostgreSQL database. WhatsApp session
            credentials are stored separately in the worker&apos;s configured auth directory. The current
            app provides account deletion from the profile settings. Deleting the account removes its
            database records and requires WhatsApp cleanup to be confirmed first. The app does not
            define an automatic retention period for records outside that deletion flow. Disconnecting
            WhatsApp removes that worker&apos;s local session files, but does not delete previously
            stored messages or orders. Account deletion does not remove copies already included in
            deployment backups; each operator manages backup retention and removal separately.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-heading-2-medium">Your responsibilities</h2>
          <p className="text-body-2-regular text-text-secondary">
            Connect only accounts and chats you are authorized to use, and tell your customers how
            you handle their messages. Keep deployment credentials and worker session files private.
            Operators should also review database backups and hosting-provider retention settings;
            those are managed outside the application.
          </p>
        </section>

        <p className="text-caption-1-regular text-text-tertiary">
          Questions about a hosted instance should go to that instance&apos;s operator. For this
          self-hosted project, the operator is the person or organization running the deployment.
        </p>
      </article>
    </main>
  );
}
