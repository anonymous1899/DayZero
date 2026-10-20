const { withSettingsGradle } = require("expo/config-plugins");

// Resolve normal plugin dependencies from their original repositories before
// relying on the Gradle Plugin Portal's forwarding endpoints.
module.exports = (config) => withSettingsGradle(config, (result) => {
  const marker = "// DayZero plugin dependency repositories";
  if (!result.modResults.contents.includes(marker)) {
    result.modResults.contents = result.modResults.contents.replace(
      /pluginManagement\s*\{/,
      `pluginManagement {\n  ${marker}\n  repositories {\n    mavenCentral()\n    google()\n    gradlePluginPortal()\n  }`,
    );
  }
  return result;
});
