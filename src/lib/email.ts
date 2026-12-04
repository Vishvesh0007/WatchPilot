import { env } from "./env";
import { logger } from "./logger";

export interface EmailDeliveryResult {
  sent: boolean;
  configured: boolean;
  reason?: string;
}

/**
 * Dispatches transactional auth/invitation emails when EMAIL_SERVER is configured.
 * Never logs or returns raw invitation/reset tokens or secrets.
 */
export async function sendSecurityEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailDeliveryResult> {
  const server = env.EMAIL_SERVER?.trim();
  const from = env.EMAIL_FROM?.trim();

  if (!server || !from) {
    return {
      sent: false,
      configured: false,
      reason: "Email delivery is not configured (EMAIL_SERVER and EMAIL_FROM are required).",
    };
  }

  if (server.startsWith("https://")) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (env.EMAIL_API_KEY) {
        headers.Authorization = `Bearer ${env.EMAIL_API_KEY}`;
      }
      const res = await fetch(server, {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: params.to,
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
      });
      if (!res.ok) {
        logger.warn("Email delivery endpoint returned non-OK status", { status: res.status });
        return {
          sent: false,
          configured: true,
          reason: `Email transport returned status ${res.status}.`,
        };
      }
      return { sent: true, configured: true };
    } catch {
      logger.warn("Email delivery request failed", { toDomain: params.to.split("@")[1] });
      return {
        sent: false,
        configured: true,
        reason: "Failed to reach configured HTTPS email endpoint.",
      };
    }
  }

  return {
    sent: false,
    configured: false,
    reason:
      "SMTP transport requires an HTTPS mail endpoint or Resend/SMTP provider configuration in EMAIL_SERVER.",
  };
}
