// Set this to the studio's actual address to enable email drafts.
const inquiryEmail = "Josephdonkoh100@gmail.com";
const projects = [
  {
    name: "Kinetic",
    category: "Identity",
    image: "kinetic",
    alt: "Cobalt Kinetic stationery and branding mockups",
    description: "A visual identity concept for a movement-led brand. Bold type and a tight cobalt palette give the system energy across stationery and digital touchpoints.",
    deliverables: "Wordmark, typography and color system, stationery, brand guidelines.",
    details: [
      {image: "kinetic-stationery", alt: "Black Kinetic wordmark on a cobalt business card beside a button-and-string envelope", caption: "Business card and envelope"},
      {image: "kinetic-guidelines", alt: "Open cobalt Kinetic brand guidelines with sweeping arcs across the spread", caption: "Brand guidelines spread"},
    ],
  },
  {
    name: "Sunroom",
    category: "Packaging",
    image: "sunroom",
    alt: "Orange Sunroom beverage packaging",
    description: "A beverage packaging concept built around the warmth and brightness of a sunny afternoon. High-contrast lettering keeps the flavor name readable at a glance.",
    deliverables: "Packaging concept, can artwork, color system, product mockups.",
    details: [
      {image: "sunroom-can-detail", alt: "Orange Sunroom can with cream lettering and a half-sun symbol in direct light", caption: "Can lettering and half-sun mark"},
      {image: "sunroom-four-pack", alt: "Sunroom orange four-pack carton and matching citrus soda can", caption: "Four-pack carton mockup"},
    ],
  },
  {
    name: "After Hours",
    category: "Editorial",
    image: "after-hours",
    alt: "Lavender After Hours event poster",
    description: "A poster concept for an underground music program. Oversized type gives the event a recognizable visual presence across print and social formats.",
    deliverables: "Art direction, poster design, digital campaign artwork.",
    details: [
      {image: "after-hours-poster-detail", alt: "Close-up of the bold black After Hours headline on folded lavender paper", caption: "Poster typography and print detail"},
      {image: "after-hours-flyers", alt: "Overlapping lavender After Hours flyers with black type and purple crowd imagery", caption: "Event flyer mockups"},
    ],
  },
  {
    name: "Common Ground",
    category: "Editorial",
    image: "common-ground",
    alt: "Common Ground magazine on a green backdrop",
    description: "An independent publication concept exploring the places people share. A restrained typographic hierarchy gives photography and long-form stories room to breathe.",
    deliverables: "Cover design, editorial grid, typography, sample spreads.",
    details: [
      {image: "common-ground-spread", alt: "Open Common Ground magazine with a black-and-white pine landscape opposite an editorial page", caption: "Interior editorial spread"},
      {image: "common-ground-print", alt: "Two Common Ground magazines and a photographic insert on a dark green surface", caption: "Printed covers and photographic insert"},
    ],
  },
];
function initializePortfolio(gallery) {
  const dialog = document.querySelector("#project-dialog");
  const photos = dialog.querySelector("#project-photos");

  for (const project of projects) {
    const button = document.createElement("button");
    button.className = "project";
    button.dataset.category = project.category.toLowerCase();
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.innerHTML = `<span class="picture"><img src="assets/${project.image}.webp" alt="${project.alt}" loading="lazy"></span><span class="project-info"><span class="project-name">${project.name}</span><span class="project-category">${project.category}</span><span class="arrow" aria-hidden="true">↗</span></span>`;
    button.addEventListener("click", () => {
      dialog.querySelector("#project-title").textContent = project.name;
      dialog.querySelector("#project-kind").textContent = `${project.category} · Concept project`;
      dialog.querySelector("#project-description").textContent = project.description;
      dialog.querySelector("#project-deliverables").textContent = project.deliverables;
      photos.replaceChildren(...[project, ...project.details].map((photo, index) => {
        const figure = document.createElement("figure");
        const image = document.createElement("img");
        const cover = index === 0;
        image.alt = photo.alt;
        image.width = cover ? 768 : 1200;
        image.height = cover ? 512 : 600;
        image.loading = cover ? "eager" : "lazy";
        image.decoding = "async";
        image.src = `assets/${photo.image}.webp`;
        figure.append(image);
        if (photo.caption) {
          const caption = document.createElement("figcaption");
          caption.textContent = photo.caption;
          figure.append(caption);
        }
        return figure;
      }));
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    gallery.append(button);
  }
  const filters = document.querySelectorAll("[data-filter]");
  for (const filter of filters) {
    filter.addEventListener("click", () => {
      for (const option of filters) option.setAttribute("aria-pressed", String(option === filter));
      for (const project of gallery.children) {
        project.hidden = filter.dataset.filter !== "all" && filter.dataset.filter !== project.dataset.category;
      }
    });
  }
  for (const control of dialog.querySelectorAll("button, a")) {
    control.addEventListener("click", () => dialog.close());
  }
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
}

const gallery = document.querySelector("#projects");
if (gallery) initializePortfolio(gallery);

const menu = document.querySelector(".menu");
const navigation = document.querySelector("#navigation");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.classList.toggle("open", open);
}
menu.addEventListener("click", () => toggleMenu(menu.getAttribute("aria-expanded") === "false"));
navigation.addEventListener("click", event => {
  if (event.target.closest("a")) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    toggleMenu(false);
    menu.focus();
  }
});

const quotePackages = new Map([
  ["Brand Identity Package", "Brand identity"],
  ["Website Build Package", "Website Design and Development"],
  ["IT Support Package", "Software Support & Troubleshooting"],
]);

function prepareQuoteSelection(form) {
  const context = form.querySelector(".quote-context");
  if (!context) return;

  const params = new URLSearchParams(location.search);
  const service = form.elements.namedItem("service");
  const requestedService = params.get("service");
  const requestedPackage = params.get("package");
  if ([...service.options].some(option => option.value === requestedService)) {
    service.value = requestedService;
  }

  const packageField = form.elements.namedItem("package");
  function updatePackage() {
    const matches = requestedPackage && quotePackages.get(requestedPackage) === service.value;
    packageField.value = matches ? requestedPackage : "";
    context.hidden = !matches;
    context.textContent = matches ? `Requesting a quote for the ${requestedPackage}.` : "";
  }
  updatePackage();
  service.addEventListener("change", updatePackage);
  form.addEventListener("reset", () => requestAnimationFrame(updatePackage));
}

function openInquiryDraft(brief, status) {
  const subject = `${brief.kind === "consultation" ? "Consultation request" : "Project inquiry"} — ${brief.service}`;
  const lines = [`Name: ${brief.name}`, `Email: ${brief.email}`, `Service: ${brief.service}`];
  if (brief.package) lines.push(`Package: ${brief.package}`);
  lines.push(`Preferred timeline: ${brief.timeline || "Flexible"}`, "", brief.details);
  const body = lines.join("\n");
  if (inquiryEmail) {
    location.href = `mailto:${inquiryEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return;
  }

  const file = new Blob([subject, "\n\n", body], {type:"text/plain"});
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "project-inquiry.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = "Your inquiry draft is ready to review in your downloads.";
}

async function canSendInquiry(endpoint) {
  if (endpoint.protocol === "file:" || typeof crypto.randomUUID !== "function") return false;
  try {
    const response = await fetch(endpoint, {cache: "no-store", signal: AbortSignal.timeout(3000)});
    return response.ok && (await response.json()).acceptsInquiries === true;
  } catch {
    return false;
  }
}

async function initializeInquiryForm(form) {
  prepareQuoteSelection(form);
  const status = form.querySelector("#form-status");
  const submit = form.querySelector("#inquiry-button");
  const note = form.querySelector("#inquiry-note");
  const consultation = form.elements.namedItem("kind")?.value === "consultation";
  const endpoint = new URL("api/inquiries", location.href);
  const direct = !form.hasAttribute("data-email-draft") && await canSendInquiry(endpoint);
  let pending;

  if (direct) {
    submit.textContent = consultation ? "Request consultation" : "Send inquiry";
    note.textContent = consultation ? "We’ll email you to confirm a time." : "We’ll use your email address to reply.";
  } else if (inquiryEmail) {
    submit.textContent = "Open email draft ↗";
    note.textContent = "Review and send the draft from your email app.";
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const brief = Object.fromEntries(new FormData(form));
    if (!direct) {
      openInquiryDraft(brief, status);
      return;
    }
    if (submit.disabled) return;

    const snapshot = JSON.stringify(brief);
    if (pending?.snapshot !== snapshot) pending = {snapshot, id: crypto.randomUUID()};
    submit.disabled = true;
    status.textContent = consultation ? "Sending your consultation request…" : "Sending your inquiry…";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({...brief, submissionId: pending.id}),
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json();
      if (!response.ok || !result.reference) {
        status.textContent = result.message || "We couldn’t confirm receipt. Please try again or email the studio.";
        return;
      }
      form.reset();
      pending = undefined;
      status.textContent = consultation
        ? `Consultation requested. We’ll email you to confirm a time. Your reference is ${result.reference}.`
        : `Inquiry received. Your reference is ${result.reference}.`;
    } catch {
      status.textContent = "We couldn’t confirm receipt. Please try again or email the studio.";
    } finally {
      submit.disabled = false;
    }
  });
  submit.disabled = false;
}

const form = document.querySelector("#inquiry");
if (form) initializeInquiryForm(form);

function initializeHeroCarousel(hero) {
  const heroTrack = hero.querySelector("#hero-slides");
  const heroControls = hero.querySelector(".hero-controls");
  const heroSlides = [...heroTrack.querySelectorAll(".hero-slide")];
  const heroDots = [...heroControls.querySelectorAll("[data-hero-index]")];
  const heroStatus = hero.querySelector("#hero-status");
  const heroRotation = heroControls.querySelector(".hero-rotation");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const heroRotationInterval = 6000;
  let activeSlide = 0;
  let heroIsPlaying = !reducedMotion.matches;
  let heroHovered = window.matchMedia("(hover: hover)").matches && hero.matches(":hover");
  let rotationTimer;

  function showHeroSlide(index, announce = true) {
    const next = (index + heroSlides.length) % heroSlides.length;
    if (next === activeSlide) return;

    const outgoing = heroSlides[activeSlide];
    const incoming = heroSlides[next];
    outgoing.inert = true;
    outgoing.classList.remove("is-revealed");
    incoming.inert = false;
    incoming.classList.add("is-revealed");
    heroDots[activeSlide].removeAttribute("aria-current");
    heroDots[next].setAttribute("aria-current", "true");
    if (announce) heroStatus.textContent = incoming.getAttribute("aria-label");
    activeSlide = next;
  }

  function scheduleHeroRotation() {
    clearTimeout(rotationTimer);
    if (!heroIsPlaying || heroHovered || document.hidden) return;

    rotationTimer = setTimeout(() => {
      showHeroSlide(activeSlide + 1, false);
      scheduleHeroRotation();
    }, heroRotationInterval);
  }

  function setHeroRotation(playing) {
    heroIsPlaying = playing;
    const label = playing ? "Pause automatic slides" : "Play automatic slides";
    heroRotation.setAttribute("aria-label", label);
    heroRotation.title = label;
    heroRotation.toggleAttribute("data-paused", !playing);
    if (playing) heroStatus.textContent = "";
    scheduleHeroRotation();
  }

  function selectHeroSlide(index) {
    setHeroRotation(false);
    showHeroSlide(index);
  }

  let rotationPointerChoice;
  heroRotation.addEventListener("pointerdown", () => { rotationPointerChoice = !heroIsPlaying; });
  heroRotation.addEventListener("pointercancel", () => { rotationPointerChoice = undefined; });
  heroRotation.addEventListener("click", event => {
    const playing = event.detail > 0 && rotationPointerChoice !== undefined
      ? rotationPointerChoice
      : !heroIsPlaying;
    rotationPointerChoice = undefined;
    setHeroRotation(playing);
  });
  hero.addEventListener("focusin", () => setHeroRotation(false));
  hero.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    heroHovered = true;
    scheduleHeroRotation();
  });
  hero.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse") return;
    heroHovered = false;
    scheduleHeroRotation();
  });
  document.addEventListener("visibilitychange", scheduleHeroRotation);
  reducedMotion.addEventListener("change", event => {
    if (event.matches) setHeroRotation(false);
  });

  for (const arrow of heroControls.querySelectorAll("[data-hero-step]")) {
    arrow.addEventListener("click", () => selectHeroSlide(activeSlide + Number(arrow.dataset.heroStep)));
  }
  for (const dot of heroDots) {
    dot.addEventListener("click", () => selectHeroSlide(Number(dot.dataset.heroIndex)));
  }
  hero.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    selectHeroSlide(activeSlide + (event.key === "ArrowRight" ? 1 : -1));
  });

  let swipeOrigin;
  hero.addEventListener("touchstart", event => {
    swipeOrigin = event.touches.length === 1 ? event.touches[0] : undefined;
  }, {passive: true});
  hero.addEventListener("touchcancel", () => { swipeOrigin = undefined; });
  hero.addEventListener("touchend", event => {
    if (!swipeOrigin) return;
    const end = event.changedTouches[0];
    const horizontal = end.clientX - swipeOrigin.clientX;
    const vertical = end.clientY - swipeOrigin.clientY;
    swipeOrigin = undefined;
    if (Math.abs(horizontal) < 50 || Math.abs(horizontal) <= Math.abs(vertical)) return;
    selectHeroSlide(activeSlide + (horizontal < 0 ? 1 : -1));
  }, {passive: true});

  heroControls.hidden = false;
  setHeroRotation(heroIsPlaying);
}

const hero = document.querySelector(".hero");
if (hero) initializeHeroCarousel(hero);
