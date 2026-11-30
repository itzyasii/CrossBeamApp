const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Gradle and CMake rebuild these directories while Metro watches source files.
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  /(?:^|[\\/])android[\\/](?:(?:app|expo-gradle-plugin[\\/][^\\/]+)[\\/])?(?:build|\.cxx|\.gradle|\.kotlin)(?:[\\/]|$)/,
];

module.exports = config;
