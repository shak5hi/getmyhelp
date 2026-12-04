import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

/**
 * Device-local user blocking for community content.
 *
 * Google Play's UGC policy expects users to be able to block abusive users.
 * There is no backend endpoint for this yet, so blocked author ids are kept in
 * AsyncStorage and their posts/replies are filtered out client-side. Reporting
 * (which does reach the backend) remains the moderation path.
 */
const STORAGE_KEY = "blocked_community_authors";

let cache: Set<string> | null = null;
const listeners = new Set<(ids: Set<string>) => void>();

/** Author id of a forum post or reply — the same spellings forum-thread's
 *  isMine() reads, plus the post-level ones. Empty string when unknown. */
export const authorIdOf = (item: any): string =>
  String(
    item?.author_id ??
      item?.replied_by_customer_id ??
      item?.posted_by_customer_id ??
      item?.customer_id ??
      item?.author?.id ??
      item?.created_by?.id ??
      ""
  );

const load = async (): Promise<Set<string>> => {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cache = new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    cache = new Set();
  }
  return cache;
};

export const blockAuthor = async (authorId: string): Promise<void> => {
  if (!authorId) return;
  const next = new Set(await load());
  next.add(authorId);
  cache = next;
  listeners.forEach((l) => l(next));
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {}
};

export function useBlockedAuthors() {
  const [blocked, setBlocked] = useState<Set<string>>(cache ?? new Set());

  useEffect(() => {
    let mounted = true;
    load().then((ids) => mounted && setBlocked(ids));
    listeners.add(setBlocked);
    return () => {
      mounted = false;
      listeners.delete(setBlocked);
    };
  }, []);

  const isBlocked = useCallback(
    (item: any) => {
      const id = authorIdOf(item);
      return !!id && blocked.has(id);
    },
    [blocked]
  );

  return { isBlocked };
}
