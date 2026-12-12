import { useCallback, useEffect, useRef, useState } from "react";
import type { DocumentSummary } from "../../../../packages/contracts/src/index";
import { SEARCH_DEBOUNCE_MS } from "../constants/workspace";
import { documentsApi } from "../services/documents.service";
import { isAbort } from "../services/http";
import type { Tab } from "../types/workspace";
export function useDocuments(tab: Tab, report: (error: unknown) => void) {
  const [items, setItems] = useState<DocumentSummary[]>([]),
    [total, setTotal] = useState(0),
    [next, setNext] = useState(""),
    [q, setQ] = useState(""),
    [type, setType] = useState(""),
    [cursor, setCursor] = useState(""),
    [loading, setLoading] = useState(false);
  const request = useRef<{ id: number; controller?: AbortController }>({
    id: 0,
  });
  const load = useCallback(async () => {
    request.current.controller?.abort();
    const controller = new AbortController(),
      id = ++request.current.id;
    request.current.controller = controller;
    setLoading(true);
    try {
      const query = new URLSearchParams({
        q,
        status: tab === "trash" ? "trash" : "all",
        limit: "20",
        ...(type ? { type } : {}),
        ...(cursor ? { cursor } : {}),
      });
      const result = await documentsApi.list(query, controller.signal);
      if (id !== request.current.id || controller.signal.aborted) return;
      setItems(result.items);
      setTotal(result.total);
      setNext(result.nextCursor ?? "");
    } catch (error) {
      if (!isAbort(error) && id === request.current.id) report(error);
    } finally {
      if (id === request.current.id) setLoading(false);
    }
  }, [q, type, cursor, tab, report]);
  useEffect(() => {
    const active = request.current;
    const timer = setTimeout(() => {
      if (tab !== "admin") void load();
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      active.controller?.abort();
    };
  }, [load, tab]);
  return {
    items,
    total,
    next,
    q,
    type,
    cursor,
    loading,
    load,
    search: (value: string) => {
      setQ(value);
      setCursor("");
    },
    filter: (value: string) => {
      setType(value);
      setCursor("");
    },
    setCursor,
  };
}
