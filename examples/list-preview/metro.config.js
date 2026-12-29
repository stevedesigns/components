const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const shared = new Set(["react", "react/jsx-runtime", "react/jsx-dev-runtime", "react-native", "react-native-web"]);
const fallback = config.resolver.resolveRequest;

// Workspace packages must share this app's React instance.
config.resolver.resolveRequest = (context, name, platform) =>
  shared.has(name) && !(name === "react-native" && platform === "web")
    ? { type: "sourceFile", filePath: require.resolve(name, { paths: [__dirname] }) }
    : (fallback ?? context.resolveRequest)(context, name, platform);

module.exports = config;
