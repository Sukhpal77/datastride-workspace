import { lazy, Suspense } from "react";
import { LoadingState } from "../components/ui/Feedback";
import { LoginPage } from "../pages/LoginPage";
import { WorkspacePage } from "../pages/WorkspacePage";
import { SessionProvider, useSession } from "../state/SessionProvider";
const PublicPreviewPage = lazy(() =>
  import("../pages/PublicPreviewPage").then((module) => ({
    default: module.PublicPreviewPage,
  })),
);
function AuthenticatedApp() {
  const { boot, user } = useSession();
  if (boot)
    return (
      <main className="login">
        <LoadingState>Opening your workspace…</LoadingState>
      </main>
    );
  return user ? <WorkspacePage user={user} key={user.id} /> : <LoginPage />;
}
export function App() {
  const match = window.location.pathname.match(/^\/share\/([\w-]+)$/);
  return (
    <Suspense
      fallback={
        <main className="public">
          <LoadingState>Loading preview…</LoadingState>
        </main>
      }
    >
      {match ? (
        <PublicPreviewPage token={match[1]} />
      ) : (
        <SessionProvider>
          <AuthenticatedApp />
        </SessionProvider>
      )}
    </Suspense>
  );
}
