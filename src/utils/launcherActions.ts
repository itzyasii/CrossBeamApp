export type LauncherAction = "send" | "receive" | "history";

export function parseLauncherAction(url: string): LauncherAction | null {
  const match = /^crossbeamapp:\/\/action\/(send|receive|history)$/.exec(url);
  return match ? match[1] as LauncherAction : null;
}
