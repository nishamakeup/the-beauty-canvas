const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.projectRoot = projectRoot;
config.server = {
  ...config.server,
  unstable_serverRoot: projectRoot,
};
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Force every package in the monorepo to resolve the exact same single React instance
const singleReactDir = path.dirname(
  require.resolve('react/package.json', { paths: [projectRoot, workspaceRoot] })
);
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'react' || moduleName.startsWith('react/')) {
    const subPath = moduleName === 'react' ? '' : moduleName.slice('react/'.length);
    const redirected = subPath ? path.join(singleReactDir, subPath) : singleReactDir;
    if (defaultResolveRequest) {
      return defaultResolveRequest(context, redirected, platform);
    }
    return context.resolveRequest(context, redirected, platform);
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
