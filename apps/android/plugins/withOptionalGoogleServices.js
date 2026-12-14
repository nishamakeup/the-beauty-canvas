const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

/**
 * Automatically wires com.google.gms.google-services when apps/android/google-services.json exists,
 * while allowing clean local builds before Firebase is configured.
 */
module.exports = function withOptionalGoogleServices(config) {
  const gsSrc = path.resolve(__dirname, '../google-services.json');
  if (!fs.existsSync(gsSrc)) {
    return config;
  }

  config = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('com.google.gms:google-services')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n        classpath('com.google.gms:google-services:4.4.2')`
      );
    }
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    const appGsDst = path.resolve(
      cfg.modRequest.platformProjectRoot,
      'app/google-services.json'
    );
    fs.copyFileSync(gsSrc, appGsDst);

    if (!cfg.modResults.contents.includes('com.google.gms.google-services')) {
      cfg.modResults.contents += `\napply plugin: 'com.google.gms.google-services'\n`;
    }
    return cfg;
  });

  return config;
};
