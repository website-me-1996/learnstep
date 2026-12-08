// Preserve fluid type and scale old pixel-based interface typography too.
module.exports = {
  plugins: [{
    postcssPlugin: "learnstep-font-size-preference",
    Declaration: {
      "font-size"(declaration) {
        if (!/\dpx\b/.test(declaration.value) || declaration.value.includes("--site-font-scale")) return;
        declaration.value = `calc(${declaration.value} * var(--site-font-scale, 1))`;
      },
      font(declaration) {
        if (declaration.value.includes("--site-font-scale")) return;
        declaration.value = declaration.value.replace(/(?:\d*\.)?\d+px(?=\s|\/|$)/, size =>
          `calc(${size} * var(--site-font-scale, 1))`);
      }
    }
  }]
};
