import { Constants, type RoleColors } from "discord.js";

const { Primary, Secondary, Tertiary } = Constants.HolographicStyle;

export const HOLOGRAPHIC_COLORS: RoleColors = {
  primaryColor: Primary,
  secondaryColor: Secondary,
  tertiaryColor: Tertiary,
};

// Only holographic roles can have a tertiary color
export const isHolographic = (colors: RoleColors) =>
  colors.tertiaryColor !== null;

// Discord treats a role color of 0 as "no color", so use the closest visible black
export const toRoleColor = (color: number) => color || 0x000001;

export const toHex = (color: number) =>
  `#${color.toString(16).padStart(6, "0").toUpperCase()}`;

/** Lists the hex code of each color a role uses, or returns null if it has none. */
export const formatRoleColors = (colors: RoleColors) => {
  const { primaryColor, secondaryColor, tertiaryColor } = colors;
  const used = [primaryColor, secondaryColor, tertiaryColor].filter(
    (color) => color !== null,
  );
  if (used.length === 1 && primaryColor === 0) return null;

  const codes = used.map((color) => `\`${toHex(color)}\``).join(" → ");
  return isHolographic(colors) ? `${codes} (holographic)` : codes;
};
