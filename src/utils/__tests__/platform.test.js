import { getDefaultDeviceName } from "../platform";

jest.mock("expo-device", () => ({
  __esModule: true,
  deviceName: null,
  modelName: null,
}));

const expoDevice = jest.requireMock("expo-device");

describe("getDefaultDeviceName", () => {
  it.each([
    [" Yasir's Samsung A52 ", "Galaxy A52", "Yasir's Samsung A52"],
    [null, "Galaxy A52", "Galaxy A52"],
    [" ", " Galaxy A52 ", "Galaxy A52"],
    [null, " ", "This device"],
  ])(
    "uses the available device name for %p and %p",
    (name, model, expected) => {
      expoDevice.deviceName = name;
      expoDevice.modelName = model;

      expect(getDefaultDeviceName()).toBe(expected);
    },
  );
});
