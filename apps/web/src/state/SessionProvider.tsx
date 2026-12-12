import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  SessionResponse,
  UserSummary,
} from "../../../../packages/contracts/src/index";
import { authApi } from "../services/auth.service";
import { ApiError, resetClientSession, setCsrf } from "../services/http";
interface SessionState {
  user?: UserSummary;
  boot: boolean;
  error: string;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  invalidate: () => void;
}
const SessionContext = createContext<SessionState | undefined>(undefined);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary>(),
    [boot, setBoot] = useState(true),
    [error, setError] = useState("");
  const epoch = useRef(0);
  const accept = useCallback((value: SessionResponse) => {
    setCsrf(value.csrfToken);
    setUser((previous) =>
      previous?.id === value.user.id &&
      previous.role === value.user.role &&
      previous.name === value.user.name
        ? previous
        : value.user,
    );
    setError("");
  }, []);
  const invalidate = useCallback(() => {
    epoch.current++;
    resetClientSession();
    setUser(undefined);
  }, []);
  const refresh = useCallback(async () => {
    const current = epoch.current;
    try {
      const value = await authApi.current();
      if (current === epoch.current) accept(value);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) invalidate();
      throw error;
    }
  }, [accept, invalidate]);
  useEffect(() => {
    let mounted = true;
    void refresh()
      .catch((error) => {
        if (mounted && !(error instanceof ApiError && error.status === 401))
          setError(
            error instanceof Error ? error.message : "Unable to open session",
          );
      })
      .finally(() => {
        if (mounted) setBoot(false);
      });
    return () => {
      mounted = false;
    };
  }, [refresh]);
  const login = useCallback(
    async (email: string, password: string) => {
      invalidate();
      const value = await authApi.login(email, password);
      accept(value);
    },
    [accept, invalidate],
  );
  const logout = useCallback(async () => {
    await authApi.logout();
    invalidate();
  }, [invalidate]);
  return (
    <SessionContext.Provider
      value={{ user, boot, error, refresh, login, logout, invalidate }}
    >
      {children}
    </SessionContext.Provider>
  );
}
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("SessionProvider is required");
  return session;
}
