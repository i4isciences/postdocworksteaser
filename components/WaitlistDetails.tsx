"use client";

import { FormEvent, useState } from "react";
import { COUNTRIES } from "@/lib/waitlist/countries";
import { EMAIL_CONSENT_TEXT } from "@/lib/waitlist/consent";

/** The optional questions on the confirmation page. The person is already on the list, whatever they do here. */
export function WaitlistDetails({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "saving") return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "").trim();
    const values = {
      researchField: read("researchField"),
      institution: read("institution"),
      country: read("country"),
      city: read("city"),
      feedback: read("feedback"),
      consent_email: data.get("consent_email") === "on",
    };
    if (!Object.values(values).some(Boolean)) {
      setMessage("Fill in anything you like first. All of it is optional.");
      return;
    }
    setState("saving");
    setMessage("");
    try {
      const response = await fetch("/api/waitlist/details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ token, ...values }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error || "");
      setState("saved");
    } catch (error) {
      setState("idle");
      setMessage((error instanceof Error && error.name === "Error" && error.message) || "We could not save that just now. You are still on the list. Please try again.");
    }
  }

  if (state === "saved") {
    return (
      <p className="teaser-details-saved" role="status">
        Saved. Thank you.
      </p>
    );
  }

  return (
    <form className="teaser-form teaser-details" onSubmit={save} noValidate>
      <div>
        <h3>Tell us a little more (optional)</h3>
        <p className="teaser-field-hint">You are already on the list. This helps us decide where to open next.</p>
      </div>
      <div className="teaser-form-grid">
        <label>
          <span>Research field</span>
          <input name="researchField" maxLength={200} />
        </label>
        <label>
          <span>Institution or ORCID iD</span>
          <input name="institution" autoComplete="organization" maxLength={200} />
        </label>
      </div>
      <div className="teaser-form-grid">
        <label>
          <span>Country</span>
          <select name="country" autoComplete="country-name" defaultValue="">
            <option value="">Select your country</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>City / metro area</span>
          <input name="city" autoComplete="address-level2" maxLength={100} />
        </label>
      </div>
      <div style={{ display: "grid", gap: "7px" }}>
        <label>
          <span>Feedback &amp; suggestions</span>
          <textarea name="feedback" rows={2} maxLength={1500} aria-describedby="wl-feedback-hint" />
        </label>
        <p className="teaser-field-hint" id="wl-feedback-hint">
          Please do not include sensitive personal information.
        </p>
      </div>
      <div className="teaser-consent-row">
        <input type="checkbox" id="wl-email-consent" name="consent_email" />
        <label htmlFor="wl-email-consent" style={{ display: "inline", margin: 0 }}>
          {EMAIL_CONSENT_TEXT}
        </label>
      </div>
      {message && (
        <p className="teaser-form-error" role="alert">
          {message}
        </p>
      )}
      <button className="teaser-btn teaser-btn-gold teaser-form-submit" type="submit" disabled={state === "saving"}>
        {state === "saving" ? "Saving..." : "Save details"}
      </button>
    </form>
  );
}
