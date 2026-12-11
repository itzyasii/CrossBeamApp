const {
  AndroidConfig,
  withAppBuildGradle,
  withAndroidManifest,
  withAndroidStyles,
} = require("expo/config-plugins");

const REMOVE_PERMISSIONS = new Set([
  "android.permission.READ_MEDIA_AUDIO",
  "android.permission.READ_MEDIA_IMAGES",
  "android.permission.READ_MEDIA_VIDEO",
  "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
]);

const intentFilterKey = (filter) =>
  JSON.stringify({
    actions: (filter.action ?? [])
      .map((item) => item.$?.["android:name"])
      .filter(Boolean)
      .sort(),
    categories: (filter.category ?? [])
      .map((item) => item.$?.["android:name"])
      .filter(Boolean)
      .sort(),
    data: (filter.data ?? [])
      .map((item) => item.$ ?? {})
      .sort((left, right) =>
        JSON.stringify(left).localeCompare(JSON.stringify(right)),
      ),
  });

const withAndroidReleaseConfig = (config) => {
  config = withAppBuildGradle(config, (gradleConfig) => {
    const versionCode =
      /^(\s*)versionCode (?:1|\(findProperty\('crossbeamVersionCode'\) \?: '1'\)\.toInteger\(\)|= \(findProperty\('crossbeamVersionCode'\) \?: '1'\)\.toInteger\(\))$/m;
    const versionName =
      /^(\s*)versionName (?:"1\.0\.0"|findProperty\('crossbeamVersionName'\) \?: "1\.0\.0"|= \(findProperty\('crossbeamVersionName'\) \?: "1\.0\.0"\)\.toString\(\))$/m;
    const contents = gradleConfig.modResults.contents;

    if (!versionCode.test(contents) || !versionName.test(contents)) {
      throw new Error("Unable to configure Android version overrides.");
    }

    gradleConfig.modResults.contents = contents
      .replace(
        versionCode,
        "$1versionCode = (findProperty('crossbeamVersionCode') ?: '1').toInteger()",
      )
      .replace(
        versionName,
        "$1versionName = (findProperty('crossbeamVersionName') ?: \"1.0.0\").toString()",
      );

    return gradleConfig;
  });

  config = withAndroidManifest(config, (manifestConfig) => {
    const manifest = manifestConfig.modResults.manifest;
    const permissions = manifest["uses-permission"] ?? [];

    manifest["uses-permission"] = permissions
      .filter(
        (permission) => !REMOVE_PERMISSIONS.has(permission.$?.["android:name"]),
      )
      .map((permission) => {
        const name = permission.$?.["android:name"];
        if (
          name === "android.permission.ACCESS_COARSE_LOCATION" ||
          name === "android.permission.ACCESS_FINE_LOCATION"
        ) {
          permission.$["android:maxSdkVersion"] = "32";
        }
        if (
          name === "android.permission.BLUETOOTH" ||
          name === "android.permission.BLUETOOTH_ADMIN"
        ) {
          permission.$["android:maxSdkVersion"] = "30";
        }
        if (
          name === "android.permission.BLUETOOTH_SCAN" ||
          name === "android.permission.NEARBY_WIFI_DEVICES"
        ) {
          permission.$["android:usesPermissionFlags"] = "neverForLocation";
        }
        return permission;
      });

    const application = manifest.application?.[0];
    if (application?.$) {
      application.$["android:allowBackup"] = "false";
      application.$["android:fullBackupContent"] = "false";
      application.$["android:requestLegacyExternalStorage"] = "false";

      const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(
        manifestConfig.modResults,
      );
      // Shares belong to the dedicated native Quick Share Activity, not React Native MainActivity.
      mainActivity["intent-filter"] = (mainActivity["intent-filter"] ?? []).filter((filter) => {
        const actions = (filter.action ?? []).map((item) => item.$?.["android:name"]);
        return !actions.includes("android.intent.action.SEND") &&
          !actions.includes("android.intent.action.SEND_MULTIPLE");
      });
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(
        mainActivity,
        "android.app.shortcuts",
        "@xml/crossbeam_shortcuts",
        "resource",
      );

      for (const activity of application.activity ?? []) {
        const seenFilters = new Set();
        activity["intent-filter"] = (activity["intent-filter"] ?? []).filter(
          (filter) => {
            const key = intentFilterKey(filter);
            if (seenFilters.has(key)) return false;
            seenFilters.add(key);
            return true;
          },
        );
      }
    }

    return manifestConfig;
  });

  return withAndroidStyles(config, (stylesConfig) => {
    stylesConfig.modResults = AndroidConfig.Styles.assignStylesValue(
      stylesConfig.modResults,
      {
        add: true,
        name: "android:windowSplashScreenBehavior",
        value: "icon_preferred",
        targetApi: "33",
        parent: {
          name: "Theme.App.SplashScreen",
          parent: "Theme.SplashScreen",
        },
      },
    );
    stylesConfig.modResults = AndroidConfig.Styles.assignStylesValue(
      stylesConfig.modResults,
      {
        add: true,
        name: "windowSplashScreenAnimatedIcon",
        value: "@mipmap/ic_launcher",
        parent: {
          name: "Theme.App.SplashScreen",
          parent: "Theme.SplashScreen",
        },
      },
    );
    return stylesConfig;
  });
};

module.exports = withAndroidReleaseConfig;
