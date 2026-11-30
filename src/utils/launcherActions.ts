export type LauncherAction = "send" | "receive" | "history" | "scan";

export function parseLauncherAction(url: string): LauncherAction | null {
  const match = /^crossbeamapp:\/\/action\/(send|receive|history|scan)$/.exec(
    url,
  );
  return match ? (match[1] as LauncherAction) : null;
}
