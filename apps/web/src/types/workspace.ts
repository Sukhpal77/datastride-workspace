export type Tab = "workspace" | "trash" | "admin";
export type RunTask = (
  key: string,
  work: () => Promise<void>,
  success?: string,
) => Promise<boolean>;
