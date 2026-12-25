const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withCameraPermission(config) {
  return withAndroidManifest(config, (config) => {
    // Older generated projects retain the image picker's camera permission block.
    const blockedCamera = config.modResults.manifest['uses-permission']?.find(
      ({ $ }) => $['android:name'] === 'android.permission.CAMERA' && $['tools:node'] === 'remove',
    );
    if (blockedCamera) delete blockedCamera.$['tools:node'];
    return config;
  });
};
