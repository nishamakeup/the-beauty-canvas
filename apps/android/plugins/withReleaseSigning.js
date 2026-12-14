const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Configures Android release signing from android/key.properties or environment variables.
 * Never embeds keystore passwords in source control.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('keyPropertiesFile')) {
      const helperBlock = `
def keyPropertiesFile = rootProject.file("key.properties")
def keyProperties = new Properties()
if (keyPropertiesFile.exists()) {
    keyProperties.load(new FileInputStream(keyPropertiesFile))
}
`;
      contents = helperBlock + contents;

      contents = contents.replace(
        /signingConfigs\s*\{\s*debug\s*\{[^}]*\}\s*\}/m,
        (match) => `${match.slice(0, -1)}
        release {
            def storePath = keyProperties['storeFile'] ?: System.getenv('ANDROID_KEYSTORE_PATH')
            if (storePath) {
                storeFile file(storePath)
                storePassword keyProperties['storePassword'] ?: System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias keyProperties['keyAlias'] ?: System.getenv('ANDROID_KEY_ALIAS')
                keyPassword keyProperties['keyPassword'] ?: System.getenv('ANDROID_KEY_PASSWORD')
            }
        }
    }`
      );

      contents = contents.replace(
        /release\s*\{\s*\/\/ Caution![^\n]*\n\s*\/\/ see[^\n]*\n\s*signingConfig signingConfigs\.debug/m,
        `release {
            signingConfig ((keyProperties['storeFile'] || System.getenv('ANDROID_KEYSTORE_PATH')) ? signingConfigs.release : signingConfigs.debug)`
      );
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
};
