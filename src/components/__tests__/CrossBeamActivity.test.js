import React from "react";
import { act, create } from "react-test-renderer";
import { Animated, Image } from "react-native";
import { useMotion } from "@/theme/motion";
import {
  CrossBeamActivity,
  TransferActivity,
  crossBeamActivityMark,
} from "../CrossBeamActivity";

jest.mock("@/theme/motion", () => ({ useMotion: jest.fn() }));

let view;

async function render(element) {
  await act(async () => {
    view = create(element);
  });
  return view.root;
}

afterEach(async () => {
  if (view) await act(async () => view.unmount());
  jest.restoreAllMocks();
});

test("reduce motion keeps the original mark and starts no animation", async () => {
  useMotion.mockReturnValue({ reduceMotion: true, resolved: true });
  const timing = jest.spyOn(Animated, "timing");
  const screen = await render(<CrossBeamActivity />);

  expect(screen.findByType(Image).props.source).toBe(crossBeamActivityMark);
  expect(timing).not.toHaveBeenCalled();
});

test("a loading loop stops when the indicator leaves the screen", async () => {
  useMotion.mockReturnValue({ reduceMotion: false, resolved: true });
  const loop = { start: jest.fn(), stop: jest.fn() };
  jest.spyOn(Animated, "loop").mockReturnValue(loop);
  await render(<CrossBeamActivity />);
  expect(loop.start).toHaveBeenCalledTimes(1);

  await act(async () => view.unmount());
  view = undefined;
  expect(loop.stop).toHaveBeenCalledTimes(1);
});

test("transfer activity uses direction only when files are moving", async () => {
  useMotion.mockReturnValue({ reduceMotion: true, resolved: true });
  const sending = {
    status: "in-progress",
    toDeviceName: "Receiver",
    totalBytes: 20,
    bytesTransferred: 10,
  };
  const screen = await render(<TransferActivity job={sending} />);
  expect(screen.findByType(CrossBeamActivity).props.mode).toBe("sending");

  await act(async () =>
    view.update(
      <TransferActivity job={{ ...sending, toDeviceName: "This Device" }} />,
    ),
  );
  expect(screen.findByType(CrossBeamActivity).props.mode).toBe("receiving");

  await act(async () =>
    view.update(
      <TransferActivity job={{ ...sending, phase: "waiting-for-approval" }} />,
    ),
  );
  expect(screen.findByType(CrossBeamActivity).props.mode).toBe("waiting");

  await act(async () =>
    view.update(<TransferActivity job={{ ...sending, status: "paused" }} />),
  );
  expect(screen.findByType(CrossBeamActivity).props.active).toBe(false);
});
