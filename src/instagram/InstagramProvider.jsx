import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchPosts } from "./data";
import { hasMedia } from "./utils";
import { InstagramContext } from "./InstagramContext";

const FIRST_PAGE = 40;
const NEXT_PAGE = 40; // infinite scroll on the Instagram page
const FEED_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const FEED_STORAGE_KEY = "jpgvibe-feed-cache";
const Lightbox = lazy(() => import("./Lighbox.jsx"));
let firstPagePromise;
let firstPageFetchedAt = 0;

function readCachedFeed() {
  try {
    const cached = JSON.parse(
      window.localStorage.getItem(FEED_STORAGE_KEY) || "null"
    );

    if (!Array.isArray(cached?.posts)) return null;

    return {
      posts: cached.posts,
      status: cached.posts.length ? "ready" : "loading",
      after: cached.after ?? null,
      hasMore: Boolean(cached.hasMore),
    };
  } catch (error) {
    console.warn("Unable to read the cached social feed.", error);
    return null;
  }
}

function cacheFeed(res) {
  try {
    window.localStorage.setItem(
      FEED_STORAGE_KEY,
      JSON.stringify({
        posts: res.data,
        after: res.paging?.after ?? null,
        hasMore: Boolean(res.paging?.hasMore),
      })
    );
  } catch (error) {
    console.warn("Unable to cache the social feed.", error);
  }
}

async function fetchMediaPosts(limit, after = null) {
  const posts = [];
  let cursor = after;
  let hasMore = true;

  while (posts.length < limit && hasMore) {
    const page = await fetchPosts({
      limit: limit - posts.length,
      after: cursor,
    });
    const nextCursor = page.paging?.after ?? null;

    posts.push(...page.data.filter(hasMedia));
    hasMore = Boolean(page.paging?.hasMore && nextCursor);

    if (nextCursor === cursor) {
      hasMore = false;
    } else {
      cursor = nextCursor;
    }
  }

  return { data: posts, paging: { after: cursor, hasMore } };
}

function fetchFirstPage() {
  if (
    !firstPagePromise ||
    (firstPageFetchedAt > 0 &&
      Date.now() - firstPageFetchedAt >= FEED_REFRESH_INTERVAL_MS - 1000)
  ) {
    firstPageFetchedAt = 0;
    firstPagePromise = fetchMediaPosts(FIRST_PAGE)
      .then((result) => {
        firstPageFetchedAt = Date.now();
        return result;
      })
      .catch((error) => {
        firstPagePromise = null;
        firstPageFetchedAt = 0;
        throw error;
      });
  }

  return firstPagePromise;
}

export default function InstagramProvider({ children }) {
  const [feed, setFeed] = useState(
    () =>
      readCachedFeed() || {
        posts: [],
        status: "loading",
        after: null,
        hasMore: false,
      }
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [openIndex, setOpenIndex] = useState(null);
  const [lightboxRequested, setLightboxRequested] = useState(false);

  const busy = useRef(false);
  const postsLength = useRef(0);
  postsLength.current = feed.posts.length;

  const loadFirst = useCallback(async () => {
    setFeed((f) => ({
      ...f,
      status: f.posts.length ? "ready" : "loading",
    }));

    try {
      const res = await fetchFirstPage();
      cacheFeed(res);
      setFeed({
        posts: res.data,
        status: "ready",
        after: res.paging?.after ?? null,
        hasMore: Boolean(res.paging?.hasMore),
      });
    } catch {
      setFeed((f) => ({
        ...f,
        status: f.posts.length ? "ready" : "error",
      }));
    }
  }, []);

  useEffect(() => {
    let refreshTimer;
    let cancelled = false;

    const refresh = async () => {
      await loadFirst();
      if (!cancelled) {
        refreshTimer = window.setTimeout(refresh, FEED_REFRESH_INTERVAL_MS);
      }
    };

    refresh();

    return () => {
      cancelled = true;
      window.clearTimeout(refreshTimer);
    };
  }, [loadFirst]);

  const loadMore = useCallback(async () => {
    if (busy.current || feed.status !== "ready" || !feed.hasMore) return;
    busy.current = true;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const res = await fetchMediaPosts(NEXT_PAGE, feed.after);
      setFeed((f) => ({
        ...f,
        posts: [...f.posts, ...res.data],
        after: res.paging?.after ?? null,
        hasMore: Boolean(res.paging?.hasMore),
      }));
    } catch {
      setMoreError(true);
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }, [feed.status, feed.hasMore, feed.after]);

  const openLightbox = useCallback((index) => {
    setLightboxRequested(true);
    setOpenIndex(index);
  }, []);
  const closeLightbox = useCallback(() => setOpenIndex(null), []);
  const step = useCallback((delta) => {
    setOpenIndex((i) =>
      i === null
        ? i
        : (i + delta + postsLength.current) % postsLength.current
    );
  }, []);

  const value = useMemo(
    () => ({
      posts: feed.posts,
      status: feed.status,
      hasMore: feed.hasMore,
      loadMore,
      loadingMore,
      moreError,
      refetch: loadFirst,
      openIndex,
      openLightbox,
      closeLightbox,
      step,
    }),
    [feed, loadMore, loadingMore, moreError, loadFirst, openIndex, openLightbox, closeLightbox, step]
  );

  return (
    <InstagramContext.Provider value={value}>
      {children}
      {lightboxRequested && (
        <Suspense fallback={null}>
          <Lightbox />
        </Suspense>
      )}
    </InstagramContext.Provider>
  );
}