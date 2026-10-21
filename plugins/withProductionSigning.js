const { withAppBuildGradle } = require("expo/config-plugins");
const block = `    // DayZero production signing; credentials stay outside source control.
    signingConfigs {
        production {
            if (System.getenv('DAYZERO_KEYSTORE_FILE')) {
                storeFile file(System.getenv('DAYZERO_KEYSTORE_FILE'))
                storePassword System.getenv('DAYZERO_KEYSTORE_PASSWORD')
                keyAlias System.getenv('DAYZERO_KEY_ALIAS')
                keyPassword System.getenv('DAYZERO_KEY_PASSWORD')
            }
        }
    }
`;
function patch(contents) {
  if (!contents.includes("// DayZero production signing"))
    contents = contents.replace("    buildTypes {", block + "    buildTypes {");
  contents = contents.replace(
    /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    "$1signingConfig signingConfigs.production",
  );
  return contents;
}
module.exports = (config) =>
  withAppBuildGradle(config, (result) => {
    result.modResults.contents = patch(result.modResults.contents);
    return result;
  });
module.exports.patch = patch;
