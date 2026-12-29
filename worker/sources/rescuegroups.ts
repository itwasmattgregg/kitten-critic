import type { Kitten } from "../../src/kittens";
import { cleanTitle, httpsUrl } from "./shared";
import type { SourceLoader } from "./shared";

/**
 * Kittens that are up for adoption, from the RescueGroups.org API (v5).
 * https://api.rescuegroups.org/v5/public/docs
 *
 * Their terms ask for three things this file and the pages take care of:
 * refresh cached listings at least daily, show the rescue's name with every
 * animal, and be able to drop a rescue's animals on request (see
 * ADOPTABLE_BLOCKED_ORGS).
 */
type Env = {
  RESCUEGROUPS_API_KEY?: string;
  RESCUEGROUPS_API_BASE?: string;
  /** Comma-separated RescueGroups organisation ids to leave out. */
  ADOPTABLE_BLOCKED_ORGS?: string;
};

const LIMIT = 100;
const IMAGE_HOSTS = ["rescuegroups.org"];

type Resource = {
  type?: string;
  id?: string | number;
  attributes?: Record<string, unknown>;
  relationships?: Record<
    string,
    { data?: { type?: string; id?: string | number }[] }
  >;
};

/** Any https address; used for links (never for images). */
function httpsLink(value: unknown) {
  if (typeof value !== "string" || value.length > 2000) return undefined;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    url.protocol = "https:";
    return url.hostname.includes(".") ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Pictures come as { url, resolutionX, resolutionY } objects, or plain URLs. */
function picture(value: unknown) {
  const raw = typeof value === "string" ? { url: value } : value;
  const { url, resolutionX, resolutionY } = (raw ?? {}) as Record<
    string,
    unknown
  >;
  const parsed = httpsUrl(url, IMAGE_HOSTS);
  if (!parsed) return null;
  return {
    url: parsed.toString(),
    width: Number(resolutionX) || 0,
    height: Number(resolutionY) || 0,
  };
}

export function parseRescueGroups(
  body: unknown,
  blockedOrgs: ReadonlySet<string> = new Set(),
): Kitten[] {
  const { data, included } = (body ?? {}) as {
    data?: unknown;
    included?: unknown;
  };
  if (!Array.isArray(data)) throw new Error("Unexpected RescueGroups response");

  const lookup = new Map<string, Resource>();
  for (const item of Array.isArray(included) ? (included as Resource[]) : []) {
    if (item?.type && item.id !== undefined) {
      lookup.set(`${item.type}:${item.id}`, item);
    }
  }
  const related = (animal: Resource, type: string) =>
    (animal.relationships?.[type]?.data ?? [])
      .map((ref) => lookup.get(`${type}:${ref.id}`))
      .filter((item): item is Resource => Boolean(item));

  const kittens: Kitten[] = [];
  for (const animal of data as Resource[]) {
    const id = String(animal?.id ?? "");
    const attributes = animal?.attributes ?? {};
    if (!/^\d{1,12}$/.test(id)) continue;
    // belt and braces: the search already asks for kittens only
    if (attributes.ageGroup !== undefined && attributes.ageGroup !== "Baby")
      continue;

    const org = related(animal, "orgs")[0];
    const orgName = cleanTitle(org?.attributes?.name);
    if (!org || !orgName || blockedOrgs.has(String(org.id))) continue;

    const pictures = related(animal, "pictures")[0]?.attributes ?? {};
    const large = picture(pictures.large) ?? picture(pictures.original);
    const small =
      picture(pictures.small) ?? picture(attributes.pictureThumbnailUrl);
    const main = large ?? small;
    if (!main) continue;

    const place =
      related(animal, "locations")[0]?.attributes ?? org.attributes ?? {};
    const location = [place.city, place.state]
      .filter(
        (part): part is string =>
          typeof part === "string" && part.trim() !== "",
      )
      .map((part) => part.trim())
      .join(", ");

    const orgUrl = httpsLink(org.attributes?.url);
    const listing = httpsLink(attributes.url) ?? orgUrl;
    if (!listing) continue; // nowhere to send someone who wants to adopt

    kittens.push({
      id: `a_${id}`,
      source: "adoptable",
      title: cleanTitle(attributes.name, "A kitten"),
      kind: "image",
      width: main.width || 600,
      height: main.height || 800,
      image: { small: (small ?? main).url, large: main.url },
      page: listing,
      adoptable: {
        org: orgName,
        ...(orgUrl ? { orgUrl } : {}),
        ...(location ? { location } : {}),
      },
    });
  }
  return kittens;
}

export const rescueGroups: SourceLoader<Env> = {
  name: "adoptable",
  enabled: (env) => Boolean(env.RESCUEGROUPS_API_KEY),
  async load(env, fetcher) {
    const base = env.RESCUEGROUPS_API_BASE ?? "https://api.rescuegroups.org/v5";
    const query = new URLSearchParams({
      limit: String(LIMIT),
      include: "orgs,pictures,locations",
      sort: "-animals.updatedDate",
    });
    const response = await fetcher(
      `${base}/public/animals/search/available/cats/?${query}`,
      {
        method: "POST",
        headers: {
          Authorization: env.RESCUEGROUPS_API_KEY ?? "",
          "Content-Type": "application/vnd.api+json",
        },
        body: JSON.stringify({
          data: {
            filters: [
              {
                fieldName: "animals.ageGroup",
                operation: "equal",
                criteria: "Baby",
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) {
      throw new Error(`RescueGroups responded ${response.status}`);
    }

    const blocked = new Set(
      (env.ADOPTABLE_BLOCKED_ORGS ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    );
    return parseRescueGroups(await response.json(), blocked);
  },
};
