type AccountEmail = {
  to: string;
  subject: string;
  text: string;
};

type EmailEnvironment = Record<string, string | undefined> & {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
};
type EmailTransportOptions = {
  env?: EmailEnvironment;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 8_000;
const DELIVERY_ERROR = "Email delivery failed. Please try again later.";

export function isEmailConfigured(environment: EmailEnvironment = process.env): boolean {
  return Boolean(environment.RESEND_API_KEY?.trim() && environment.EMAIL_FROM?.trim());
}

export async function sendAccountEmail(
  { to, subject, text }: AccountEmail,
  options: EmailTransportOptions = {},
): Promise<void> {
  const environment = options.env ?? process.env;
  const apiKey = environment.RESEND_API_KEY?.trim();
  const from = environment.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    throw new Error("Email delivery is unavailable. Configure RESEND_API_KEY and EMAIL_FROM.");
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(new Error(DELIVERY_ERROR));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      (options.fetchImpl ?? fetch)("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ from, to: [to], subject, text }),
        signal: controller.signal,
        cache: "no-store",
      }),
      timeout,
    ]);
    if (!response.ok) throw new Error(DELIVERY_ERROR);
  } catch {
    throw new Error(DELIVERY_ERROR);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
