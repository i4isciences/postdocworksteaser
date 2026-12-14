import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getAdminClient, updateConsent } from "@/lib/waitlist/db";
import { allowAttempt, clientAddress } from "@/lib/waitlist/rateLimit";
import { normalizeCountry } from "@/lib/waitlist/countries";
import { CONSENT_VERSION, EMAIL_CONSENT_TEXT } from "@/lib/waitlist/consent";
import { buildDetailsNotificationEmail } from "@/lib/waitlist/emails";
import { readDetailsToken } from "@/lib/waitlist/detailsToken";
import { senderAddress, teamRecipients } from "@/lib/waitlist/sender";

// The optional details a person may add from the confirmation page, after they are already on the list.
// Only what was filled in is written: a blank field never replaces something saved earlier.

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

export async function POST(request: Request) {
  try {
    if (!allowAttempt(`details:${clientAddress(request)}`)) return fail(429, "Too many attempts. Please try again in a little while.");
    const body = (await request.json()) as Record<string, unknown>;
    const email = readDetailsToken(body.token);
    if (!email) return fail(403, "This page has been open for a while. You are still on the list; you can email these details to hello@doc2postdoc.com.");

    const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
    const researchField = text(body.researchField, 200);
    const institution = text(body.institution, 200);
    const country = normalizeCountry(text(body.country, 100)) ?? "";
    const city = text(body.city, 100);
    const feedback = text(body.feedback, 1500);
    const newsOptIn = body.consent_email === true;

    const patch: Record<string, unknown> = {};
    if (researchField) patch.research_field = researchField;
    if (institution) patch.institution = institution;
    if (country) patch.country = country;
    if (city) patch.city = country ? `${city}, ${country}` : city;
    if (feedback) patch.feedback = feedback;
    if (newsOptIn) {
      Object.assign(patch, {
        email_opt_in: true,
        email_opt_in_at: new Date().toISOString(),
        email_opt_in_text: EMAIL_CONSENT_TEXT,
        email_opt_in_version: CONSENT_VERSION,
      });
    }
    if (Object.keys(patch).length === 0) return fail(400, "Nothing was filled in yet.");

    const updated = await updateConsent(getAdminClient(), email, patch);
    if (!updated.ok) {
      console.error("Waitlist details were NOT saved:", updated.error);
      return fail(500, "We could not save that just now. You are still on the list. Please try again.");
    }
    if (updated.dropped.length) console.warn("Details saved, but these columns are missing in eyewee_waitlist:", updated.dropped.join(", "));

    const apiKey = process.env.RESEND_API_KEY;
    if (apiKey) {
      const note = buildDetailsNotificationEmail({ email, researchField, institution, country, city, feedback, newsOptIn });
      try {
        const sent = await new Resend(apiKey).emails.send({ from: senderAddress(), to: teamRecipients(), replyTo: email, ...note });
        if (sent.error) console.error("EMAIL NOT SENT (details notification):", sent.error);
      } catch (error) {
        console.error("EMAIL NOT SENT (details notification) - request threw:", error);
      }
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Waitlist details handler failed:", error);
    return fail(500, "We could not save that just now. You are still on the list.");
  }
}
