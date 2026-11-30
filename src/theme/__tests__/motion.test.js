import React from "react";
import { AccessibilityInfo, Text } from "react-native";
import { act, create } from "react-test-renderer";
import { MotionProvider, useMotion } from "../motion";

function MotionPreference() {
  const { reduceMotion, resolved } = useMotion();
  return <Text>{resolved ? String(reduceMotion) : "pending"}</Text>;
}

it("keeps a live reduced-motion change when the initial read finishes late", async () => {
  let readPreference;
  let changePreference;
  const remove = jest.fn();
  const read = jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          readPreference = resolve;
        }),
    );
  const subscribe = jest
    .spyOn(AccessibilityInfo, "addEventListener")
    .mockImplementation((_, listener) => {
      changePreference = listener;
      return { remove };
    });
  let screen;
  try {
    await act(async () => {
      screen = create(
        <MotionProvider>
          <MotionPreference />
        </MotionProvider>,
      );
    });
    const preference = () => screen.root.findByType(Text).props.children;
    expect(preference()).toBe("pending");

    await act(async () => changePreference(true));
    await act(async () => readPreference(false));
    expect(preference()).toBe("true");

    await act(async () => changePreference(false));
    expect(preference()).toBe("false");
  } finally {
    if (screen) await act(async () => screen.unmount());
    read.mockRestore();
    subscribe.mockRestore();
  }
  expect(remove).toHaveBeenCalledTimes(1);
});
