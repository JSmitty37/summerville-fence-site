/* ========================================================================
   Summerville Fencing Pros — main.js
   Mobile nav toggle + lead-form submission to a webhook (no backend).
   ===================================================================== */

/* ------------------------------------------------------------------
   1) LEAD DESTINATION — paste your real endpoint(s) here.
   ------------------------------------------------------------------
   Primary: the lead relay URL (Cloudflare Worker in lead-relay/). The
   form POSTs the fields to it and the relay forwards them to the Zapier
   Catch Hook (Zap → Google Sheet + Gmail + Notion, Source = "Form
   Submission"). Never paste the Zapier hook URL itself into this file.

   Fallback: a Formspree form endpoint (e.g. "https://formspree.io/f/abcd1234").
   Used only if LEAD_WEBHOOK_URL is left blank. Formspree accepts the same
   JSON POST when the request sends "Accept: application/json".

   Leave BOTH blank to run the form in DEMO mode (shows the success
   message without sending anywhere — handy for local testing).
   ------------------------------------------------------------------ */
// Lead relay: a small Cloudflare Worker (code in lead-relay/) that holds the
// Zapier Catch Hook URL as a secret and forwards each lead to it, so the hook
// URL never appears in this public repo or site. Set this to the deployed
// worker URL (replace REPLACE-ME). The Zap and its field names are unchanged.
const LEAD_WEBHOOK_URL = "https://summerville-lead-relay.REPLACE-ME.workers.dev/";
const FORMSPREE_URL    = ""; // <<< OPTIONAL: PASTE FORMSPREE ENDPOINT HERE

/* ------------------------------ Mobile nav ------------------------------ */
(function () {
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.getElementById("mobile-nav");
  if (!toggle || !menu) return;

  toggle.addEventListener("click", function () {
    const open = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  // Close the menu after tapping a link
  menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      menu.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
})();

/* ------------------------------ Footer year ------------------------------ */
(function () {
  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();

/* ------------------------------ Lead form ------------------------------ */
(function () {
  const form = document.getElementById("lead-form");
  if (!form) return;

  const submitBtn = document.getElementById("submit-btn");
  const successBox = document.getElementById("form-success");
  const errorBox = document.getElementById("form-error");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();

    // Reset any prior error, run native validation
    errorBox.hidden = true;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    // Prevent double-submit
    if (submitBtn.getAttribute("aria-busy") === "true") return;
    submitBtn.setAttribute("aria-busy", "true");
    const originalLabel = submitBtn.textContent;
    submitBtn.textContent = "Sending…";

    const payload = {
      fullName: form.fullName.value.trim(),
      phone: form.phone.value.trim(),
      email: form.email.value.trim(),
      zip: form.zip.value.trim(),
      fenceType: form.fenceType.value,
      timeline: form.timeline.value,
      source: "Form Submission",
      submittedAt: new Date().toISOString(),
      pageUrl: window.location.href,
      company_website: form.company_website ? form.company_website.value : "" // honeypot, bots fill it
    };

    const endpoint = LEAD_WEBHOOK_URL || FORMSPREE_URL;

    try {
      if (endpoint) {
        if (endpoint === LEAD_WEBHOOK_URL) {
          // Lead relay: URL-encoded POST. The relay answers with CORS headers for
          // this site, so a failed send now shows the error box instead of a false success.
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
            body: new URLSearchParams(payload).toString()
          });
          if (!res.ok) throw new Error("Lead relay returned " + res.status);
        } else {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error("Bad response: " + res.status);
        }
      } else {
        // DEMO mode — no endpoint configured yet.
        console.warn("Summerville Fencing Pros: no LEAD_WEBHOOK_URL/FORMSPREE_URL set — running in demo mode.", payload);
        await new Promise(function (r) { setTimeout(r, 500); });
      }

      // GA4 lead event (skipped in demo mode, so tests don't count as leads)
      if (endpoint && typeof gtag === "function") {
        gtag("event", "generate_lead", { form_id: form.id || "quote_form", page_path: location.pathname });
      }

      // Success state
      form.querySelectorAll(".field, .field-row, #submit-btn, .consent").forEach(function (el) {
        el.style.display = "none";
      });
      successBox.hidden = false;
      successBox.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      console.error("Lead submit failed:", err);
      errorBox.hidden = false;
      submitBtn.removeAttribute("aria-busy");
      submitBtn.textContent = originalLabel;
    }
  });
})();
