import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicLinkResponse } from "../../../../packages/contracts/src/index";
import { PREVIEW_POLL_MS } from "../constants/workspace";
import { previewApi } from "../services/preview.service";
export function usePreviewSession(token: string) {
  const [metadata, setMetadata] = useState<PublicLinkResponse>(),
    [buffer, setBuffer] = useState<ArrayBuffer>(),
    [error, setError] = useState(""),
    [remaining, setRemaining] = useState(0);
  const end = useRef<(message: string) => void>(() => {});
  const fail = useCallback((message: string) => end.current(message), []);
  useEffect(() => {
    let ended = false,
      inFlight = false,
      loaded = false,
      deadline = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const clear = (message: string) => {
      if (ended) return;
      ended = true;
      controller.abort();
      clearTimeout(timeout);
      setMetadata(undefined);
      setBuffer(undefined);
      setRemaining(0);
      setError(message);
    };
    end.current = clear;
    const check = async () => {
      if (ended || inFlight) return;
      inFlight = true;
      try {
        const start = performance.now(),
          metadata = await previewApi.metadata(token, controller.signal);
        if (ended) return;
        deadline =
          performance.now() +
          Math.max(0, metadata.remainingMs - (performance.now() - start));
        clearTimeout(timeout);
        timeout = setTimeout(
          () => clear("Link expired"),
          Math.max(0, deadline - performance.now()),
        );
        setRemaining(
          Math.max(0, Math.ceil((deadline - performance.now()) / 1000)),
        );
        setMetadata(metadata);
        if (!loaded) {
          loaded = true;
          const bytes = await previewApi.content(token, controller.signal);
          if (!ended) setBuffer(bytes);
        }
      } catch (error) {
        if (!ended)
          clear(
            error instanceof Error ? error.message : "Unable to verify link",
          );
      } finally {
        inFlight = false;
      }
    };
    void check();
    const poll = setInterval(() => void check(), PREVIEW_POLL_MS),
      clock = setInterval(() => {
        if (!ended && deadline)
          setRemaining(
            Math.max(0, Math.ceil((deadline - performance.now()) / 1000)),
          );
      }, 1000);
    const focus = () => {
      if (!document.hidden) void check();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      ended = true;
      controller.abort();
      clearTimeout(timeout);
      clearInterval(poll);
      clearInterval(clock);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
      end.current = () => {};
    };
  }, [token]);
  return { metadata, buffer, error, remaining, fail };
}
