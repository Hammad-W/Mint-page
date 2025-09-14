const webpack = require('webpack');

module.exports = function override(config) {
  // Add polyfills for Node.js modules
  config.resolve.fallback = {
    ...config.resolve.fallback,
    "assert": require.resolve("assert"),
    "buffer": require.resolve("buffer"),
    "crypto": require.resolve("crypto-browserify"),
    "http": false,
    "https": false,
    "os": require.resolve("os-browserify/browser"),
    "path": require.resolve("path-browserify"),
    "stream": require.resolve("stream-browserify"),
    "url": false,
    "zlib": require.resolve("browserify-zlib"),
    "util": require.resolve("util"),
    "process": require.resolve("process/browser")
  };

  // Add plugins
  config.plugins = [
    ...config.plugins,
    new webpack.ProvidePlugin({
      process: 'process/browser',
      Buffer: ['buffer', 'Buffer'],
    }),
  ];

  // Ignore source map warnings for node_modules
  config.ignoreWarnings = [/Failed to parse source map/];

  return config;
};