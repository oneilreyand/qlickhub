/*
 * ADR-060: replaces the brand lime with a calm blue in the generated CSS, in both themes.
 * Class names in components stay the same (bg-[#B1E743] renders blue). Status colors are untouched.
 * To undo it: delete this file and its entry in postcss.config.js.
 */
const blueFor = {
  // Fills, solid borders, dark-mode text (charcoal text on top: 8.5:1)
  '#b1e743': '#8db4da',
  '#a9c46c': '#8db4da',
  '#a3e635': '#8db4da',
  '#bef264': '#a9c8e6',
  // Hover and active
  '#9ed434': '#7aa5cf',
  '#9ed336': '#7aa5cf',
  '#9ed438': '#7aa5cf',
  '#98b35c': '#7aa5cf',
  '#8cc026': '#6896c4',
  '#84cc16': '#6896c4',
  '#7cb518': '#4a86be',
  // Light-mode text
  '#3f6212': '#1f4e79',
  '#4d7c0f': '#1f4e79',
  '#365314': '#1f4e79',
  '#166534': '#1f4e79',
  // Tints
  '#f7fee7': '#f3f8fd',
  '#f7fbea': '#f3f8fd',
  '#f1f9dc': '#e8f1fa',
  '#ecfccb': '#e8f1fa',
  '#ecf9c8': '#e0ecf8',
  '#e6f3c2': '#d8e7f5',
  '#d9f99d': '#c9dff2',
  '#d5eaa6': '#c3d9ee',
  '#3a4a1b': '#24405a',
  '#253014': '#17293b',
  '#1a2e05': '#10202f',
};

const channels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const blueByChannels = new Map(
  Object.entries(blueFor).map(([lime, blue]) => [
    channels(lime).join(' '),
    channels(blue).join(' '),
  ]),
);

const toBlue = (value) =>
  value
    .replace(/#[0-9a-f]{6}\b/gi, (hex) => blueFor[hex.toLowerCase()] ?? hex)
    .replace(
      /rgb\((\d+) (\d+) (\d+)/g,
      (match, r, g, b) => `rgb(${blueByChannels.get(`${r} ${g} ${b}`) ?? `${r} ${g} ${b}`}`,
    );

export default {
  postcssPlugin: 'calm-blue',
  OnceExit(root) {
    root.walkDecls((declaration) => {
      const value = toBlue(declaration.value);
      if (value !== declaration.value) declaration.value = value;
    });
  },
};
