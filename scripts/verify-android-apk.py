"""Validate the packaged Android test APK and its merged manifest."""

from pathlib import Path
from sys import argv
from xml.etree import ElementTree
from zipfile import ZipFile

ANDROID = "{http://schemas.android.com/apk/res/android}"


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def has_filter(component, action, category, mime_type=None):
    for intent_filter in component.findall("intent-filter"):
        actions = {item.get(ANDROID + "name") for item in intent_filter.findall("action")}
        categories = {item.get(ANDROID + "name") for item in intent_filter.findall("category")}
        mime_types = {item.get(ANDROID + "mimeType") for item in intent_filter.findall("data")}
        if action in actions and category in categories and (mime_type is None or mime_type in mime_types):
            return True
    return False


def main(apk_path, manifest_path, expected_abis, expected_version_code, expected_version_name):
    with ZipFile(apk_path) as apk:
        names = apk.namelist()
        bundled_abis = {
            name.split("/")[1] for name in names if name.startswith("lib/") and name.endswith("/libreactnative.so")
        }
        require(bundled_abis == set(expected_abis.split(",")), f"Unexpected APK architectures: {sorted(bundled_abis)}")
        require("assets/index.android.bundle" in names, "The APK requires Metro because its JS bundle is missing")

    manifest = ElementTree.parse(manifest_path).getroot()
    require(manifest.get("package") == "com.crossbeam.app", "Unexpected APK package ID")
    require(manifest.get(ANDROID + "versionCode") == expected_version_code, "Unexpected APK version code")
    require(manifest.get(ANDROID + "versionName") == expected_version_name, "Unexpected APK version name")
    application = manifest.find("application")
    require(application is not None, "The APK is missing its application declaration")
    require(application.get(ANDROID + "debuggable", "false") != "true", "Expected a non-debuggable standalone APK")
    permissions = {item.get(ANDROID + "name") for item in manifest.findall("uses-permission")}
    for permission in ("INTERNET", "ACCESS_NETWORK_STATE", "CHANGE_WIFI_MULTICAST_STATE",
                       "NEARBY_WIFI_DEVICES", "POST_NOTIFICATIONS", "FOREGROUND_SERVICE",
                       "FOREGROUND_SERVICE_CONNECTED_DEVICE", "RECEIVE_BOOT_COMPLETED"):
        require("android.permission." + permission in permissions, f"Missing permission: {permission}")
    for service_name, service_type in (("AlwaysReadyService", "connectedDevice"),
                                       ("CrossBeamTransferService", "dataSync")):
        service = next((item for item in application.findall("service")
                        if item.get(ANDROID + "name", "").endswith("." + service_name)), None)
        require(service is not None, f"Missing native service: {service_name}")
        actual_type = service.get(ANDROID + "foregroundServiceType", "")
        # apkanalyzer may print a decoded flag name or its numeric value.
        numeric_type = {"connectedDevice": 16, "dataSync": 1}[service_type]
        require(service_type in actual_type.split("|") or actual_type in (str(numeric_type), hex(numeric_type)),
                f"Incorrect foreground service type for {service_name}: {actual_type}")
        require(service.get(ANDROID + "exported") == "false", f"Unexpected exported service: {service_name}")
        if service_name == "AlwaysReadyService":
            require(service.get(ANDROID + "stopWithTask", "false") == "false", "Always Ready stops with UI task")
    boot_receiver = next((item for item in application.findall("receiver")
                          if item.get(ANDROID + "name", "").endswith(".AlwaysReadyBootReceiver")), None)
    require(boot_receiver is not None and any(
        action.get(ANDROID + "name") == "android.intent.action.BOOT_COMPLETED"
        for action in boot_receiver.findall("intent-filter/action")), "Missing Always Ready boot receiver")
    require(any(item.get(ANDROID + "name", "").endswith(".NotificationActionReceiver")
                and item.get(ANDROID + "exported") == "false"
                for item in application.findall("receiver")), "Missing private notification action receiver")
    main_activity = next((item for item in application.findall("activity")
                          if item.get(ANDROID + "name", "").endswith(".MainActivity")), None)
    require(main_activity is not None, "The APK is missing MainActivity")
    for action in ("SEND", "SEND_MULTIPLE"):
        require(has_filter(main_activity, f"android.intent.action.{action}", "android.intent.category.DEFAULT", "*/*"),
                f"MainActivity does not handle {action}")
    require(any(item.get(ANDROID + "name") == "android.app.shortcuts" for item in main_activity.findall("meta-data")),
            "The launcher shortcuts are missing from MainActivity")
    require(any(has_filter(item, "android.intent.action.MAIN", "android.intent.category.LEANBACK_LAUNCHER")
                for item in application.findall("activity-alias")), "The Android TV launcher entry is missing")
    for provider in ("CrossBeamQuickWidgetProvider", "CrossBeamScanWidgetProvider"):
        widget = next((item for item in application.findall("receiver")
                       if item.get(ANDROID + "name", "").endswith("." + provider)), None)
        require(widget is not None and any(item.get(ANDROID + "name") == "android.appwidget.provider"
                                            for item in widget.findall("meta-data")), f"Missing widget provider: {provider}")
    print(f"Verified {Path(apk_path).name} for {', '.join(sorted(bundled_abis))}")


if __name__ == "__main__":
    main(*argv[1:])
