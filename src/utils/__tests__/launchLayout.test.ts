import { getLaunchLayout } from "../launchLayout";

test("fills the recorded Galaxy display without cropping the central branding", () => {
  expect(getLaunchLayout(720, 1600, 9 / 16).useArtwork).toBe(true);
});
test("fills a standard TV viewport", () => {
  expect(getLaunchLayout(1280, 720, 16 / 9).useArtwork).toBe(true);
});
test("uses independent branding rather than cropping on extreme aspect ratios", () => {
  expect(getLaunchLayout(320, 1000, 9 / 16).useArtwork).toBe(false);
  expect(getLaunchLayout(2400, 720, 16 / 9).useArtwork).toBe(false);
});
