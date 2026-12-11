/* ========================================================================
   Summerville Fencing Pros — main.js
   Mobile nav toggle + lead-form submission to a webhook (no backend).
   ===================================================================== */

/* ------------------------------------------------------------------
   1) LEAD DESTINATION — paste your real endpoint(s) here.
   ------------------------------------------------------------------
   Primary: a Zapier "Catch Hook" URL. When set, the form POSTs the
   fields as JSON to it (Zap → Google Sheet + Gmail + Notion,
   Source = "Form Submission").

   Fallback: a Formspree form endpoint (e.g. "https://formspree.io/f/abcd1234").
   Used only if LEAD_WEBHOOK_URL is left blank. Formspree accepts the same
   JSON POST when the request sends "Accept: application/json".

   Leave BOTH blank to run the form in DEMO mode (shows the success
   message without sending anywhere — handy for local testing).
   ------------------------------------------------------------------ */
const LEAD_WEBHOOK_URL = "https://hooks.zapier.com/hooks/catch/24209228/wWxq7HnH4IV0ADVm/"; // Zapier Catch Hook (website lead -> email to jackson@wasatchgrowthgroup.com)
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
      pageUrl: window.location.href
    };

    const endpoint = LEAD_WEBHOOK_URL || FORMSPREE_URL;

    try {
      if (endpoint) {
        if (endpoint === LEAD_WEBHOOK_URL) {
          // Zapier Catch Hook: URL-encoded "simple" request with no-cors avoids a CORS
          // preflight. The response is opaque, so a network error is the only failure signal.
          await fetch(endpoint, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(payload).toString()
          });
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
