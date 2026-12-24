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
