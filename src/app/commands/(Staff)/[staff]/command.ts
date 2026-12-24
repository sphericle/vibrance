import { type CommandData } from "commandkit";
import { PermissionFlagsBits, PermissionsBitField } from "discord.js";

// Each subcommand is defined in its own *.subcommand.ts file in this folder
export const command: CommandData = {
  name: "staff",
  description: "Manage your roles.",
  default_member_permissions: String(
    new PermissionsBitField([
      PermissionFlagsBits.ManageRoles,
      PermissionFlagsBits.ManageGuild,
    ]).freeze().bitfield,
  ),
};
