import { useCallback, useEffect, useRef, useState } from "react";
import { ZodError } from "zod";
import { ApiError, isAbort } from "../services/http";
import { useSession } from "../state/SessionProvider";
import type { RunTask } from "../types/workspace";
export function useTask() {
  const [pending, setPending] = useState<Record<string, boolean>>({}),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const active = useRef(new Set<string>()),
    mounted = useRef(true);
  const { invalidate, refresh } = useSession();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const report = useCallback(
    (error: unknown) => {
      if (isAbort(error) || !mounted.current) return;
      if (error instanceof ApiError && error.status === 401) {
        invalidate();
        return;
      }
      if (error instanceof ApiError && error.status === 403)
        void refresh().catch(() => {});
      setError(
        error instanceof ZodError
          ? (error.issues[0]?.message ?? "Check submitted values")
          : error instanceof Error
            ? error.message
            : "Request failed",
      );
    },
    [invalidate, refresh],
  );
  const run = useCallback<RunTask>(
    async (key, work, success) => {
      if (active.current.has(key)) return false;
      active.current.add(key);
      setPending((previous) => ({ ...previous, [key]: true }));
      setError("");
      setNotice("");
      try {
        await work();
        if (mounted.current && success) setNotice(success);
        return true;
      } catch (error) {
        report(error);
        return false;
      } finally {
        active.current.delete(key);
        if (mounted.current)
          setPending((previous) => ({ ...previous, [key]: false }));
      }
    },
    [report],
  );
  return {
    pending,
    error,
    notice,
    run,
    report,
    clearError: () => setError(""),
  };
}
