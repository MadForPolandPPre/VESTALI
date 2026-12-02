// THE ONLY PLACE where Notizie learns a person's health topics.
//
// The rest of the section only sees the `UserTopics` shape (types.ts): topic codes from the
// fixed list in topics.ts, plus free-text words. When the real source exists (a profile field,
// a health-history table owned by another section, a "my topics" form…), change the body of
// getUserTopics() to read from it and return the same shape. Nothing else needs to change.

import { getDemoUserTopics } from "../_demo/personas"; // TEMPORARY DEMO: remove with the _demo folder.
import { isTopicCode, type TopicCode } from "./topics";
import type { UserTopics } from "./types";

export const NO_TOPICS: UserTopics = { codes: [], freeText: [] };

const MAX_FREE_TEXT = 5;
const MAX_FREE_TEXT_LENGTH = 60;

/** Cleans data from any source: unknown codes are dropped, free text is trimmed and limited. */
export function sanitizeUserTopics(raw: { codes?: unknown; freeText?: unknown }): UserTopics {
  const codes = Array.isArray(raw.codes)
    ? [...new Set(raw.codes.filter((c): c is TopicCode => typeof c === "string" && isTopicCode(c)))]
    : [];
  const freeText = Array.isArray(raw.freeText)
    ? [
        ...new Set(
          raw.freeText
            .filter((t): t is string => typeof t === "string")
            .map((t) => t.replace(/\s+/g, " ").trim().slice(0, MAX_FREE_TEXT_LENGTH))
            .filter(Boolean),
        ),
      ].slice(0, MAX_FREE_TEXT)
    : [];
  return { codes, freeText };
}

export async function getUserTopics(userId: string): Promise<UserTopics> {
  // TEMPORARY DEMO: remove these two lines with the _demo folder.
  const demo = await getDemoUserTopics();
  if (demo) return sanitizeUserTopics(demo);

  // Real source goes here, for example:
  // const { data } = await supabase.from("<table>").select("topic_codes, topic_notes").eq("user_id", userId).maybeSingle();
  // return sanitizeUserTopics({ codes: data?.topic_codes, freeText: data?.topic_notes });
  return NO_TOPICS;
}
