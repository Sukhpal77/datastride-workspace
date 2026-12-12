import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DocumentSummary,
  GrantSummary,
  LinkSummary,
  VersionSummary,
} from "../../../../packages/contracts/src/index";
import { documentsApi } from "../services/documents.service";
import { sharingApi } from "../services/sharing.service";
export function useDocumentDetails() {
  const [selected, setSelected] = useState<DocumentSummary>(),
    [versions, setVersions] = useState<VersionSummary[]>([]),
    [nextBefore, setNextBefore] = useState<number | null>(null),
    [grants, setGrants] = useState<GrantSummary[]>([]),
    [links, setLinks] = useState<LinkSummary[]>([]),
    [newLink, setNewLink] = useState(""),
    [loading, setLoading] = useState(false);
  const request = useRef<{ id: number; controller?: AbortController }>({
    id: 0,
  });
  const close = useCallback(() => {
    request.current.id++;
    request.current.controller?.abort();
    setSelected(undefined);
    setNewLink("");
    setLoading(false);
  }, []);
  useEffect(
    () => () => {
      request.current.id++;
      request.current.controller?.abort();
    },
    [],
  );
  const open = useCallback(
    async (id: string) => {
      request.current.controller?.abort();
      const controller = new AbortController(),
        generation = ++request.current.id;
      request.current.controller = controller;
      setLoading(true);
      setNewLink("");
      setVersions([]);
      setGrants([]);
      setLinks([]);
      setNextBefore(null);
      try {
        const doc = await documentsApi.details(id, controller.signal);
        if (controller.signal.aborted || generation !== request.current.id)
          return;
        setSelected(doc);
        const [versions, grants, links] = await Promise.all([
          doc.capabilities?.readHistory
            ? documentsApi.versions(id, undefined, controller.signal)
            : undefined,
          doc.capabilities?.manageGrants
            ? sharingApi.grants(id, controller.signal)
            : undefined,
          doc.capabilities?.manageLinks
            ? sharingApi.links(id, controller.signal)
            : undefined,
        ]);
        if (controller.signal.aborted || generation !== request.current.id)
          return;
        setVersions(versions?.items ?? []);
        setNextBefore(versions?.nextBefore ?? null);
        setGrants(grants?.items ?? []);
        setLinks(links?.items ?? []);
      } catch (error) {
        if (generation === request.current.id) close();
        throw error;
      } finally {
        if (generation === request.current.id) setLoading(false);
      }
    },
    [close],
  );
  const earlier = useCallback(async () => {
    if (!selected || !nextBefore) return;
    const id = request.current.id,
      signal = request.current.controller?.signal;
    const result = await documentsApi.versions(selected.id, nextBefore, signal);
    if (id === request.current.id && !signal?.aborted) {
      setVersions((previous) => [...previous, ...result.items]);
      setNextBefore(result.nextBefore);
    }
  }, [selected, nextBefore]);
  return {
    selected,
    versions,
    nextBefore,
    grants,
    links,
    newLink,
    setNewLink,
    loading,
    open,
    close,
    earlier,
  };
}
