import { type CommandData } from "commandkit";
import { ApplicationCommandOptionType } from "discord.js";

export const command: CommandData = {
  name: "copy",
  description: "Create a new role with an existing role's colors",
  options: [
    {
      name: "role",
      type: ApplicationCommandOptionType.Role,
      description: "The role to copy colors from.",
      required: true,
    },
  ],
};

export { chatInput } from "./_handler";
