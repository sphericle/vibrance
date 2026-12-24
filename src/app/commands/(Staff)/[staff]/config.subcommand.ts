import { type CommandData } from "commandkit";
import { ApplicationCommandOptionType } from "discord.js";

export const command: CommandData = {
  name: "config",
  description: "Change server settings",
  options: [
    {
      name: "colors_enabled",
      type: ApplicationCommandOptionType.Boolean,
      description: "Enable/disable editing role colors",
    },
    {
      name: "role_below_colors",
      type: ApplicationCommandOptionType.Role,
      description: "The role all color roles will be created above",
    },
    {
      name: "required_role",
      type: ApplicationCommandOptionType.Role,
      description: "The role required to use staff commands (defaults to none)",
    },
    {
      name: "remove_required_role",
      type: ApplicationCommandOptionType.Boolean,
      description: "Remove the role required to use staff commands",
    },
  ],
};

export { chatInput } from "./_handler";
