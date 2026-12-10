import { Platform, PermissionsAndroid } from "react-native";
import { configureAlwaysReady } from "../useAlwaysReady";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { initDatabase } from "@/store/database";

jest.mock("@/native/crossbeamNative", () => ({
  nativeCrossBeam: { setAlwaysReady: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock("@/store/database", () => ({
  initDatabase: jest.fn().mockResolvedValue({
    databasePath: "/data/user/0/com.crossbeam.app/files/SQLite/crossbeam.db",
  }),
}));

const original = Object.getOwnPropertyDescriptor(Platform, "isTV");
const originalOS = Object.getOwnPropertyDescriptor(Platform, "OS");
const setTV = (value) =>
  Object.defineProperty(Platform, "isTV", { configurable: true, value });
beforeEach(() => {
  jest.clearAllMocks();
  Object.defineProperty(Platform, "OS", {
    configurable: true,
    value: "android",
  });
  setTV(true);
});
afterEach(() => {
  if (originalOS) Object.defineProperty(Platform, "OS", originalOS);
  else delete Platform.OS;
  if (original) Object.defineProperty(Platform, "isTV", original);
  else delete Platform.isTV;
  jest.restoreAllMocks();
});

test("never enables the TV receiver on a phone", async () => {
  setTV(false);
  await configureAlwaysReady(true, false);
  expect(initDatabase).not.toHaveBeenCalled();
  expect(nativeCrossBeam.setAlwaysReady).not.toHaveBeenCalled();
});

test("initializes the shared database before enabling the TV receiver", async () => {
  const check = jest.spyOn(PermissionsAndroid, "check");
  await configureAlwaysReady(true, false);
  expect(check).not.toHaveBeenCalled();
  expect(nativeCrossBeam.setAlwaysReady).toHaveBeenCalledWith(
    true,
    expect.stringContaining("crossbeam.db"),
  );
  expect(initDatabase.mock.invocationCallOrder[0]).toBeLessThan(
    nativeCrossBeam.setAlwaysReady.mock.invocationCallOrder[0],
  );
});

test("disables the receiver without opening the database", async () => {
  await configureAlwaysReady(false);
  expect(initDatabase).not.toHaveBeenCalled();
  expect(nativeCrossBeam.setAlwaysReady).toHaveBeenCalledWith(false, "");
});

test("does not start native receiving when database initialization fails", async () => {
  initDatabase.mockRejectedValueOnce(new Error("database is locked"));
  await expect(configureAlwaysReady(true, false)).rejects.toThrow(
    "database is locked",
  );
  expect(nativeCrossBeam.setAlwaysReady).not.toHaveBeenCalled();
});
