import { readFileSync } from "node:fs";
import { parseLauncherAction } from "@/utils/launcherActions";

describe("Android launcher and widget actions", () => {
  it("routes all published Android shortcut URLs", () => {
    const shortcuts = readFileSync(
      "modules/crossbeam-native/android/src/main/res/xml/crossbeam_shortcuts.xml",
      "utf8",
    );
    const urls = Array.from(
      shortcuts.matchAll(/android:data="([^"]+)"/g),
      (match) => match[1],
    );
    expect(urls.map(parseLauncherAction)).toEqual([
      "send",
      "receive",
      "history",
    ]);
  });

  it("routes the Scan QR Code widget URL", () => {
    expect(parseLauncherAction("crossbeamapp://action/scan")).toBe("scan");
  });

  it.each([
    "crossbeamapp://action/send?uri=content://files/1",
    "crossbeamapp://action/show",
    "crossbeamapp://action/history/",
    "https://crossbeam.app/action/send",
  ])("ignores unsupported URL %s", (url) => {
    expect(parseLauncherAction(url)).toBeNull();
  });
});
