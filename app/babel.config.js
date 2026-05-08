module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // Buffer polyfill for @solana/web3.js
      ["module-resolver", {
        alias: { buffer: "buffer" }
      }]
    ],
  };
};
