import "./site.css";
import { adoptableTag, creditLine } from "./credits";
import { images, label, pageUrl, SOURCE_NAMES, sourceOf } from "./kittens";
import type { Kitten } from "./kittens";

type Ranked = Kitten & { up: number; down: number };

const board = document.querySelector<HTMLElement>("[data-board]")!;

function notice(...children: (string | Node)[]) {
  const box = document.createElement("div");
  box.className = "kc-notice";
  box.append(...children);
  return box;
}

function paragraph(text: string, className = "") {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  return p;
}

function link(text: string, href: string) {
  const a = document.createElement("a");
  a.className = "kc-link";
  a.href = href;
  a.textContent = text;
  return a;
}

function tile(kitten: Ranked, index: number) {
  const item = document.createElement("li");
  item.className = "kc-rank";
  item.style.setProperty("--i", String(index));

  const rank = document.createElement("span");
  rank.className = "kc-rank-num";
  rank.setAttribute("aria-hidden", "true");
  rank.textContent = String(index + 1);

  const card = document.createElement("div");
  card.className = "kc-rank-card";

  // the photo links to its own page on the site it came from
  const anchor = document.createElement("a");
  anchor.className = "kc-rank-photo";
  anchor.href = pageUrl(kitten);
  anchor.rel = "noopener noreferrer";
  anchor.target = "_blank";
  const img = document.createElement("img");
  // the winner's tile is twice the size, so it gets the larger thumbnail
  const { small, large } =
    index === 0 ? images(kitten, "l", "h") : images(kitten, "m", "l");
  img.src = small;
  img.srcset = `${small} 1x, ${large} 2x`;
  const destination = kitten.adoptable
    ? "adoption listing, opens in a new tab"
    : `opens on ${SOURCE_NAMES[sourceOf(kitten)]} in a new tab`;
  img.alt = `Number ${index + 1}: ${label(kitten)} (${destination})`;
  img.width = 4;
  img.height = 5;
  img.decoding = "async";
  if (index > 5) img.loading = "lazy";
  anchor.append(img);
  const adoptable = adoptableTag(kitten);
  if (adoptable) anchor.append(adoptable);
  if (kitten.kind === "video") {
    const tag = document.createElement("span");
    tag.className = "kc-rank-tag kc-label";
    tag.textContent = "Video";
    anchor.append(tag);
  }

  const caption = document.createElement("div");
  caption.className = "kc-rank-caption";
  const title = paragraph(label(kitten), "kc-rank-title");
  const votes = document.createElement("p");
  votes.className = "kc-rank-votes kc-label";
  const yes = document.createElement("b");
  yes.textContent = `${kitten.up} yes`;
  votes.append(yes, ` · ${kitten.down} no`);
  caption.append(title, votes);
  const credit = creditLine(kitten);
  if (credit) caption.append(credit);

  card.append(anchor, caption);
  item.append(rank, card);
  return item;
}

async function load() {
  board.setAttribute("aria-busy", "true");
  try {
    const response = await fetch("/api/leaderboard");
    if (!response.ok) throw new Error(`status ${response.status}`);
    const { kittens } = (await response.json()) as { kittens: Ranked[] };

    if (kittens.length === 0) {
      board.replaceChildren(
        notice(
          paragraph("Nothing on the record yet.", "kc-display"),
          paragraph("Nobody has said yes to a kitten. That can't be right. "),
          link("Go and rate some kittens", "/kittens"),
        ),
      );
      return;
    }

    const list = document.createElement("ol");
    list.className = "kc-ranks";
    list.append(...kittens.map(tile));
    board.replaceChildren(list);
  } catch {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "kc-btn kc-btn-ghost";
    retry.textContent = "Try again";
    retry.addEventListener("click", () => void load());
    board.replaceChildren(
      notice(
        paragraph("The count is unavailable.", "kc-display"),
        paragraph("We couldn't load the leaderboard just now."),
        retry,
      ),
    );
  } finally {
    board.setAttribute("aria-busy", "false");
  }
}

void load();
