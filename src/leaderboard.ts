import "./site.css";
import { label, thumbUrl } from "./kittens";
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

  const anchor = document.createElement("a");
  anchor.href = `https://imgur.com/${kitten.id}`;
  anchor.rel = "noopener noreferrer";
  anchor.target = "_blank";

  const rank = document.createElement("span");
  rank.className = "kc-rank-num";
  rank.setAttribute("aria-hidden", "true");
  rank.textContent = String(index + 1);

  const photo = document.createElement("div");
  photo.className = "kc-rank-photo";
  const img = document.createElement("img");
  // the winner's tile is twice the size, so it gets the larger thumbnail
  const [small, large] =
    index === 0 ? (["l", "h"] as const) : (["m", "l"] as const);
  img.src = thumbUrl(kitten.id, small);
  img.srcset = `${thumbUrl(kitten.id, small)} 1x, ${thumbUrl(kitten.id, large)} 2x`;
  img.alt = label(kitten);
  img.width = 4;
  img.height = 5;
  img.decoding = "async";
  if (index > 5) img.loading = "lazy";
  photo.append(img);
  if (kitten.kind === "video") {
    const tag = document.createElement("span");
    tag.className = "kc-rank-tag kc-label";
    tag.textContent = "Video";
    photo.append(tag);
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

  const hidden = document.createElement("span");
  hidden.className = "sr-only";
  hidden.textContent = `Number ${index + 1}: `;
  const external = document.createElement("span");
  external.className = "sr-only";
  external.textContent = " (opens on Imgur in a new tab)";

  anchor.append(hidden, photo, caption, external);
  item.append(rank, anchor);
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
