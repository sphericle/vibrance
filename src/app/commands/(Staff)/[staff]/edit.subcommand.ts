import { type CommandData } from "commandkit";
import { ApplicationCommandOptionType } from "discord.js";

export const command: CommandData = {
  name: "edit",
  description: "Edit a role as a staff member",
  options: [
    {
      name: "role",
      type: ApplicationCommandOptionType.Role,
      description: "The role to edit",
      required: true,
    },
    {
      name: "locked",
      type: ApplicationCommandOptionType.Boolean,
      description:
        "Whether this role should be unable to be edited by its members.",
    },
  ],
};

export { chatInput } from "./_handler";
