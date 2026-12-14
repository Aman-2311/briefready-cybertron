import type { Proposal, Row } from "./scopeContract";
import { normalizeToken as key, reverses } from "./scopeVersioning";

export const clausesOf = (message: string) =>
  message.split(/[,](?!\d)|[;\n।]|[.!](?=\s|$)|\s+(?:and|but|और|आणि|aur)\s+/i)
    .map(s => s.trim()).filter(Boolean);

const gateway = /\b(?:razorpay|stripe|paypal|online payments?|payment gateway)\b|ऑनलाइन (?:भुगतान|पेमेंट)/iu;
const condition = /\b(?:preference|prefer|policy|constraint|limit|terms|color|colour|style|font|decision|must|only|fees?|charges?|compliance|privacy|schedule|timezone|accessibility|maximum|minimum|restriction|branding)\b/i;
export function additionArea(area: Row["area"], value: string, text: string) {
  if (area !== "requirement" && area !== "deliverable") return area;
  if (condition.test(text)) return gateway.test(text) ? "unclear" : "requirement";
  if (gateway.test(text) && /\b(?:documentation|logo|mention|reference|icons?|credentials?|account|details|instructions)\b/i.test(text)) return "unclear";
  if (gateway.test(value) || /\b(?:integration|dashboard|booking system|login feature|contact form|checkout)\b/i.test(value))
    return "deliverable";
  return area === "requirement" ? "unclear" : area;
}

export function keepsExclusion(text: string, exclusion: string) {
  if (!/\b(?:keep|retain|unchanged|still|same)\b|कायम|मत बदल/i.test(text)) return false;
  return key(text).includes(key(exclusion)) ||
    (gateway.test(text) && reverses(exclusion, "online payments") &&
      /\b(?:no|excluded|exclusion|without|out of scope|nahi)\b|नहीं|नको/i.test(text));
}

export function blocked(c: Proposal["changes"][number], message: string) {
  if (c.kind === "unclear" || c.kind === "unchanged") return true;
  const clauses = clausesOf(message);
  if (c.area === "requirement" && c.kind === "modified" && gateway.test(c.proposedValue ?? "")) return true;
  if (c.proposedValue && c.kind === "added") {
    const text = clauses.find(t => t.includes(c.proposedValue!) && c.evidence.includes(t));
    if (!text || additionArea(c.area, c.proposedValue, text) !== c.area) return true;
  }
  return clauses.some(t =>
    (c.reversedExclusion && keepsExclusion(t, c.reversedExclusion.value)) ||
    (c.area === "exclusion" && c.previousValue && keepsExclusion(t, c.previousValue)) ||
    (c.proposedValue && gateway.test(c.proposedValue) && keepsExclusion(t, "No online payments")));
}

const counts = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export function websitePages(parent: string, sources: string[]) {
  const match = parent.match(/^(\w+)[ -]page website(?:\s*\(([^)]+)\))?$/i);
  if (!match) return [];
  const count = Number(match[1]) || counts.indexOf(match[1].toLowerCase());
  if (count < 2 || count > 20) return [];
  const lists = new Map<string, string[]>();
  for (const source of match[2] ? [match[2]] : sources) {
    for (const line of source.split(/[.!?;\n]/)) {
      const evidence = line.trim().replace(/\s+pages$/i, "");
      if (/\b(?:exclude|excluding|without|except|optional|maybe|not)\b/i.test(evidence)) continue;
      const list = evidence.split(/(?:\bpages?\b|\bwebsite\b|\bincluding\b|\binclude\b|\bwith\b)\s*(?:are|with|include)?\s*[:–—-]?\s*|:/i).pop()!
        .replace(/^\s*\(|\)\s*$/g, "");
      const names = list.trim().split(/\s*,\s*(?:and\s+)?|\s+and\s+/i);
      if (names.length !== count || new Set(names.map(key)).size !== count ||
          names.some(n => !/^[\p{L}\p{M}][\p{L}\p{M} &-]{0,38}$/u.test(n))) continue;
      lists.set(names.map(key).join("|"), names);
    }
  }
  return lists.size === 1 ? [...lists.values()][0] : [];
}

export function pageRequest(text: string) {
  return text.match(/^(?:please\s+)?(?:remove|delete|drop)\s+(?:the\s+)?([\p{L}\p{M} &-]+?)\s+page(?:\s+from (?:the |our )?(?:\w+[ -]page )?(?:website|site))?$/iu)?.[1];
}

export function pageTarget(rows: Row[], text: string) {
  const name = pageRequest(text);
  if (!name) return;
  return rows.find(r => r.id.startsWith("page:") && key(r.value) === key(name + " page"));
}
