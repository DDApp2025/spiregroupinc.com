/* ==========================================================================
   ARIEL FUNNEL SETTINGS: replace the 2 YOUR_ placeholders before going live
   ========================================================================== */

// Which video is live: 'SHORT_1MIN' (the 55-second cut) or 'FULL_3MIN' (the full VSL).
// To switch videos, change this and VIDEO_EMBED_URL. Nothing else needs editing.
const VSL_MODE = 'SHORT_1MIN';

// The text under the play button for each mode.
const VIDEO_LABEL = {
  SHORT_1MIN: 'Watch: Meet Ariel in 1 Minute',
  FULL_3MIN: 'Watch: 3-Min Live Demo',
};

// Your YouTube (unlisted), Vimeo, or Loom video. A normal share link or an embed link both work.
const VIDEO_EMBED_URL = 'https://www.youtube.com/embed/BXSg3E0tn_0';

// Your Cal.com or Calendly event link. The lead's name and email are added automatically.
const CALENDAR_URL = 'https://cal.com/YOUR_HANDLE/ariel-pilot-call';

// Where each lead is sent as JSON (Zapier, Make, n8n, your CRM, or your own API).
const WEBHOOK_URL = 'https://YOUR_WEBHOOK_ENDPOINT';

// The phone number shown in the page header.
const SUPPORT_PHONE = '(702) 707-4919';

/* ========================================================================== */

(function () {
  'use strict';

  const DISQUALIFIED_URL = 'thank-you-disqualified.html';
  const WEBHOOK_WAIT_MS = 2500; // Never hold a lead back from the calendar longer than this.
  const LAST_STEP = 3;

  const byId = (id) => document.getElementById(id);
  const isPlaceholder = (value) => !value || /YOUR_|XXX/.test(value);

  /* ---------- Support phone (both pages) ---------- */

  document.querySelectorAll('[data-support-phone]').forEach((link) => {
    link.querySelector('span').textContent = 'Call ' + SUPPORT_PHONE;
    if (!isPlaceholder(SUPPORT_PHONE)) link.href = 'tel:' + toE164(SUPPORT_PHONE);
  });

  const funnelDialog = byId('funnelDialog');
  if (!funnelDialog) return; // The exit page only needs the phone number.

  /* ---------- Video ---------- */

  if (!VIDEO_LABEL[VSL_MODE]) console.error("[Ariel] VSL_MODE must be 'SHORT_1MIN' or 'FULL_3MIN'. Found:", VSL_MODE);
  const videoLabel = VIDEO_LABEL[VSL_MODE] || 'Watch: Meet Ariel';
  byId('playLabel').textContent = videoLabel;

  // Turns share links into embed links and asks the player to start right away.
  function toEmbedUrl(raw) {
    const url = new URL(raw.trim());
    const host = url.hostname.replace(/^(www|m)\./, '');
    const parts = url.pathname.split('/').filter(Boolean);
    let embed = url;

    if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const id = host === 'youtu.be' ? parts[0] : url.searchParams.get('v') || parts[1];
      embed = new URL('https://www.youtube-nocookie.com/embed/' + id);
      embed.searchParams.set('rel', '0');
      embed.searchParams.set('playsinline', '1');
    } else if (host === 'vimeo.com') {
      // Unlisted Vimeo links look like vimeo.com/ID/HASH, and the player needs the hash.
      embed = new URL('https://player.vimeo.com/video/' + parts[0]);
      const hash = parts[1] || url.searchParams.get('h');
      if (hash) embed.searchParams.set('h', hash);
    } else if (host === 'loom.com') {
      embed = new URL('https://www.loom.com/embed/' + parts[1]);
    }

    embed.searchParams.set('autoplay', '1');
    return embed.href;
  }

  byId('playButton').addEventListener('click', () => {
    let embedUrl = '';
    try {
      if (!isPlaceholder(VIDEO_EMBED_URL)) embedUrl = toEmbedUrl(VIDEO_EMBED_URL);
    } catch (error) {
      // Not a web address, such as a pasted <iframe> snippet. Handled with the placeholder case below.
    }
    if (!embedUrl) {
      const note = byId('playerNote');
      note.textContent = 'The demo video is on its way. Book a pilot call to hear Ariel live.';
      note.hidden = false;
      console.warn('[Ariel] VIDEO_EMBED_URL in app.js is not a video link yet.');
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.src = embedUrl;
    iframe.title = videoLabel;
    iframe.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube refuses to play without a referrer.
    byId('player').replaceChildren(iframe);
    iframe.focus();
  });

  /* ---------- Dialog closing ---------- */

  // Native <dialog> keeps focus inside, closes on Escape, and returns focus to the button that opened it.
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelector('[data-close-dialog]').addEventListener('click', () => dialog.close());
    // Close on a backdrop click, but not when a drag that began inside ends outside.
    let pressedBackdrop = false;
    dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = event.target === dialog; });
    dialog.addEventListener('click', (event) => {
      if (pressedBackdrop && event.target === dialog) dialog.close();
    });
  });

  /* ---------- 3-step qualification ---------- */

  const form = byId('funnelForm');
  const nextButton = byId('nextButton');
  const backButton = byId('backButton');
  const footer = form.querySelector('.modal-foot');
  const fallback = byId('fallbackMessage');
  let step = 1;

  document.querySelectorAll('[data-open-funnel]').forEach((button) => {
    button.addEventListener('click', () => {
      funnelDialog.showModal(); // Reopening keeps earlier answers and the current step.
      showStep(step);
    });
  });

  function showStep(number) {
    step = number;
    fallback.hidden = true;
    footer.hidden = false;
    form.querySelectorAll('[data-step]').forEach((section) => {
      section.hidden = Number(section.dataset.step) !== step;
    });
    byId('stepCount').textContent = 'Step ' + step + ' of ' + LAST_STEP;
    byId('progressFill').style.width = (step / LAST_STEP) * 100 + '%';
    form.querySelector('.progress').setAttribute('aria-valuenow', String(step));
    backButton.hidden = step === 1;
    nextButton.disabled = false;
    nextButton.textContent = step === LAST_STEP ? 'Continue' : 'Next';
    form.querySelector('.modal-body').scrollTop = 0;
    form.querySelector('[data-step="' + step + '"] legend').focus();
  }

  backButton.addEventListener('click', () => showStep(step - 1));

  // US numbers become +1XXXXXXXXXX, the format most SMS tools expect. Returns '' if invalid.
  function toE164(value) {
    const digits = value.replace(/\D/g, '');
    if (value.trim().startsWith('+') && !digits.startsWith('1')) {
      return digits.length >= 8 && digits.length <= 15 ? '+' + digits : '';
    }
    const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    return /^[2-9]\d{9}$/.test(national) ? '+1' + national : '';
  }

  const validators = {
    practiceType: (value) => (value ? '' : 'Choose your practice type to continue.'),
    callVolume: (value) => (value ? '' : 'Choose your monthly call volume to continue.'),
    bottleneck: (value) => (value ? '' : 'Choose your biggest bottleneck.'),
    name: (value) => (value.length >= 2 ? '' : 'Enter your full name.'),
    practiceName: (value) => (value ? '' : 'Enter your practice name.'),
    email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? '' : 'Enter a valid email, such as name@practice.com.'),
    phone: (value) => (toE164(value) ? '' : 'Enter a valid mobile number with area code.'),
  };

  const stepFields = {
    1: ['practiceType'],
    2: ['callVolume'],
    3: ['bottleneck', 'name', 'practiceName', 'email', 'phone'],
  };

  const valueOf = (name) => form.elements[name].value.trim();

  function validateField(name) {
    const message = validators[name](valueOf(name));
    const control = form.elements[name];
    byId(name + 'Error').textContent = message;
    if (control instanceof Element) control.setAttribute('aria-invalid', String(Boolean(message)));
    return !message;
  }

  function validateStep() {
    const invalid = stepFields[step].filter((name) => !validateField(name));
    if (!invalid.length) return true;
    const first = form.elements[invalid[0]];
    (first instanceof Element ? first : first[0]).focus();
    return false;
  }

  // Once a field shows an error, clear it as soon as the value is fixed.
  form.addEventListener('input', (event) => {
    const name = event.target.name;
    if (validators[name] && byId(name + 'Error').textContent) validateField(name);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault(); // Next, Continue, and the Enter key all arrive here.
    if (nextButton.disabled || !validateStep()) return;
    if (step < LAST_STEP) showStep(step + 1);
    else submitLead();
  });

  /* ---------- Scoring, lead delivery, and routing ---------- */

  function isQualified(practiceType, callVolume) {
    return !(practiceType === 'Other' && callVolume === 'Under 50');
  }

  function buildLead() {
    const practiceType = valueOf('practiceType');
    const callVolume = valueOf('callVolume');
    return {
      timestamp: new Date().toISOString(),
      practiceType,
      callVolume,
      bottleneck: valueOf('bottleneck'),
      name: valueOf('name'),
      practiceName: valueOf('practiceName'),
      email: valueOf('email'),
      phone: toE164(valueOf('phone')),
      smsConsent: form.elements.smsConsent.checked,
      qualified: isQualified(practiceType, callVolume),
    };
  }

  async function postLead(lead) {
    // keepalive lets the request finish even after the visitor moves on to the calendar.
    const request = { method: 'POST', body: JSON.stringify(lead), keepalive: true };
    let response;
    try {
      response = await fetch(WEBHOOK_URL, { ...request, headers: { 'Content-Type': 'application/json', Accept: 'application/json' } });
    } catch (error) {
      // Some webhook tools reject the browser's CORS check for JSON. Resend the same body as plain text.
      await fetch(WEBHOOK_URL, { ...request, mode: 'no-cors' });
      return;
    }
    if (!response.ok) throw new Error('Webhook answered with status ' + response.status);
  }

  async function saveLead(lead) {
    if (isPlaceholder(WEBHOOK_URL)) {
      console.warn('[Ariel] WEBHOOK_URL is not set in app.js. This lead was NOT saved:', lead);
      return;
    }
    const timeout = new Promise((resolve) => setTimeout(resolve, WEBHOOK_WAIT_MS));
    try {
      await Promise.race([postLead(lead), timeout]);
    } catch (error) {
      console.error('[Ariel] The lead could not be delivered to WEBHOOK_URL.', error);
    }
  }

  function calendarUrlFor(lead) {
    const url = new URL(CALENDAR_URL);
    url.searchParams.set('name', lead.name);
    url.searchParams.set('email', lead.email);
    return url.href.replace(/\+/g, '%20'); // Calendly's documented format for spaces.
  }

  async function submitLead() {
    nextButton.disabled = true;
    nextButton.textContent = 'One moment…';
    const lead = buildLead();
    await saveLead(lead);

    if (!lead.qualified) {
      window.location.assign(DISQUALIFIED_URL);
    } else if (isPlaceholder(CALENDAR_URL)) {
      console.warn('[Ariel] CALENDAR_URL is not set in app.js. Would have opened:', calendarUrlFor(lead));
      showFallback();
    } else {
      window.location.assign(calendarUrlFor(lead));
    }
  }

  function showFallback() {
    form.querySelectorAll('[data-step]').forEach((section) => { section.hidden = true; });
    footer.hidden = true;
    fallback.hidden = false;
    fallback.querySelector('h3').focus();
  }

  // If the visitor comes back from the calendar with the Back button, make the form usable again.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && funnelDialog.open) showStep(step);
  });
})();
