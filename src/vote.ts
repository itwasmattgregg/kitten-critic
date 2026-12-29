import "./site.css";
import snapshot from "../data/kittens.json";
import { createBallotBox, shuffled } from "./ballots";
import { adoptableTag, creditLine } from "./credits";
import { images, label, sourceOf, thumbUrl, videoUrl } from "./kittens";
import type { Kitten } from "./kittens";
import { makeSwipeable } from "./swipe";

const bench = document.querySelector<HTMLElement>("[data-bench]")!;
const stack = bench.querySelector<HTMLElement>("[data-stack]")!;
const done = bench.querySelector<HTMLElement>("[data-done]")!;
const doneText = bench.querySelector<HTMLElement>("[data-done-text]")!;
const again = bench.querySelector<HTMLButtonElement>("[data-again]")!;
const controls = bench.querySelector<HTMLElement>("[data-controls]")!;
const noButton = bench.querySelector<HTMLButtonElement>("[data-vote=no]")!;
const yesButton = bench.querySelector<HTMLButtonElement>("[data-vote=yes]")!;
const progress = bench.querySelector<HTMLElement>("[data-progress]")!;
const tally = bench.querySelector<HTMLElement>("[data-tally]")!;
const status = bench.querySelector<HTMLElement>("[data-status]")!;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EXIT_MS = reducedMotion ? 0 : 450;
// Imgur answers requests for a deleted image with this placeholder.
const REMOVED = { width: 161, height: 81 };

// The built-in list is available at once; kittens from the other sources are
// added when the page starts (see start()).
let kittens = snapshot as Kitten[];
const ballots = createBallotBox();
let queue: Kitten[] = [];
const cards = new Map<string, { el: HTMLElement; unbind: () => void }>();

function media(kitten: Kitten, onGone: () => void) {
  const frame = document.createElement("div");
  frame.className = "kc-media";

  if (kitten.kind === "video") {
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.poster = thumbUrl(kitten.id, "h");
    video.src = videoUrl(kitten.id);
    video.setAttribute("aria-label", label(kitten));
    video.addEventListener("error", onGone);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "kc-media-toggle";
    const sync = () => {
      toggle.textContent = video.paused ? "Play" : "Pause";
      toggle.setAttribute(
        "aria-label",
        video.paused ? "Play video" : "Pause video",
      );
    };
    toggle.addEventListener("click", () => {
      if (video.paused) void video.play().catch(() => {});
      else video.pause();
    });
    video.addEventListener("play", sync);
    video.addEventListener("pause", sync);
    sync();

    frame.append(video, toggle);
    return frame;
  }

  const img = document.createElement("img");
  img.alt = label(kitten);
  img.width = kitten.width;
  img.height = kitten.height;
  img.draggable = false;
  img.decoding = "async";
  const { small, large } = images(kitten);
  img.srcset = `${small} 640w, ${large} 1024w`;
  img.sizes = "(min-width: 30rem) 26rem, 92vw";
  img.src = large;
  img.addEventListener("error", onGone);
  img.addEventListener("load", () => {
    if (
      sourceOf(kitten) === "imgur" &&
      img.naturalWidth === REMOVED.width &&
      img.naturalHeight === REMOVED.height
    ) {
      onGone();
    }
  });
  frame.append(img);
  const tag = adoptableTag(kitten);
  if (tag) frame.append(tag);
  return frame;
}

function buildCard(kitten: Kitten) {
  const el = document.createElement("figure");
  el.className = "kc-card";

  const caption = document.createElement("figcaption");
  const number = document.createElement("span");
  number.className = "kc-label";
  number.textContent = `No. ${kittens.findIndex((k) => k.id === kitten.id) + 1}`;
  const title = document.createElement("span");
  title.textContent = label(kitten);
  caption.append(number, title);
  const credit = creditLine(kitten);
  if (credit) caption.append(credit);

  for (const [word, name] of [
    ["Yes", "yes"],
    ["No", "no"],
  ] as const) {
    const stamp = document.createElement("span");
    stamp.className = `kc-stamp kc-stamp-${name}`;
    stamp.setAttribute("aria-hidden", "true");
    stamp.textContent = word;
    el.append(stamp);
  }

  // A kitten whose photo has been deleted is quietly dropped, not voted on.
  el.prepend(
    media(kitten, () => skip(kitten)),
    caption,
  );
  return el;
}

function skip(kitten: Kitten) {
  if (ballots.has(kitten.id)) return;
  ballots.set(kitten.id, "skipped");
  queue = queue.filter((k) => k.id !== kitten.id);
  render();
}

/** Shows the first kitten in the queue with the next one waiting behind it. */
function render() {
  const visible = queue.slice(0, 2);

  for (const [id, card] of cards) {
    if (visible.some((k) => k.id === id) || card.el.dataset.pos === "gone") {
      continue;
    }
    card.unbind();
    card.el.remove();
    cards.delete(id);
  }

  visible.forEach((kitten, pos) => {
    let card = cards.get(kitten.id);
    if (!card) {
      card = { el: buildCard(kitten), unbind: () => {} };
      cards.set(kitten.id, card);
      stack.append(card.el);
    }
    card.el.dataset.pos = String(pos);
    card.el.toggleAttribute("aria-hidden", pos !== 0);
    card.unbind();
    card.unbind = pos === 0 ? makeSwipeable(card.el, vote) : () => {};

    const video = card.el.querySelector("video");
    if (video) {
      if (pos === 0 && !reducedMotion) void video.play().catch(() => {});
      else video.pause();
    }
  });

  const current = queue[0];
  const yes = ballots.count("yes");
  const no = ballots.count("no");
  noButton.disabled = yesButton.disabled = !current;
  controls.hidden = !current;
  done.hidden = Boolean(current);
  progress.textContent = current ? `${queue.length} to go` : "";
  tally.textContent = `${yes} yes · ${no} no`;
  doneText.textContent = `You have ruled on every kitten we have: ${yes} yes, ${no} no.`;
}

function describe(yes: boolean, counts: { up: number; down: number }) {
  const total = counts.up + counts.down;
  const agreed = yes ? counts.up : counts.down;
  const verdict = yes ? "Yes." : "No.";
  if (total <= 1) return `${verdict} You're the first to rule on that one.`;
  return `${verdict} ${agreed} of ${total} critics agree.`;
}

async function send(kitten: Kitten, yes: boolean) {
  let response: Response | undefined;
  try {
    response = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: kitten.id, up: yes }),
      keepalive: true,
    });
  } catch {
    // offline or interrupted; handled below
  }

  if (response?.ok) {
    const counts = (await response.json()) as { up: number; down: number };
    status.textContent = describe(yes, counts);
    return;
  }

  // The vote wasn't counted, so this kitten goes back to the end of the pile.
  ballots.forget(kitten.id);
  if (!queue.some((k) => k.id === kitten.id)) queue = [...queue, kitten];
  const error = document.createElement("span");
  error.className = "kc-error";
  error.textContent =
    response?.status === 429
      ? "Easy there. That vote wasn't counted; take a breath and carry on."
      : "That vote didn't go through. The kitten will come back later.";
  status.replaceChildren(error);
  render();
}

function vote(yes: boolean, fromKeyboard = false) {
  const kitten = queue[0];
  if (!kitten) return;

  ballots.set(kitten.id, yes ? "yes" : "no");
  queue = queue.slice(1);
  status.textContent = yes ? "Yes." : "No.";

  // send the card off in the direction of the verdict, then tidy it away
  const card = cards.get(kitten.id);
  if (card) {
    card.unbind();
    card.el.dataset.pos = "gone";
    card.el.dataset.verdict = yes ? "yes" : "no";
    card.el.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      card.el.remove();
      if (cards.get(kitten.id) === card) cards.delete(kitten.id);
    }, EXIT_MS);
  }

  render();
  if (!queue.length && fromKeyboard) again.focus();
  void send(kitten, yes);
}

function deal() {
  queue = shuffled(kittens, ballots.seed()).filter((k) => !ballots.has(k.id));
  render();
}

noButton.addEventListener("click", (e) => vote(false, e.detail === 0));
yesButton.addEventListener("click", (e) => vote(true, e.detail === 0));

again.addEventListener("click", () => {
  ballots.clear();
  status.textContent = "";
  deal();
  yesButton.focus();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (event.repeat || event.defaultPrevented) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target as Element | null;
  if (target?.closest("input, textarea, select, video")) return;
  if (!queue.length) return;
  event.preventDefault();
  vote(event.key === "ArrowRight", true);
});

/** Kittens the Worker has fetched from other sources, if any are set up. */
async function fetched(): Promise<Kitten[]> {
  try {
    const response = await fetch("/api/kittens", {
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { kittens?: Kitten[] };
    return Array.isArray(body.kittens) ? body.kittens : [];
  } catch {
    return []; // carry on with the built-in kittens
  }
}

async function start() {
  const known = new Set(kittens.map((k) => k.id));
  const extra = (await fetched()).filter((k) => !known.has(k.id));
  kittens = [...kittens, ...extra];
  deal();
}

void start();
