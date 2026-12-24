import { errorEmbed, successEmbed } from "@/util/embeds";
import { type ChatInputCommand } from "commandkit";
import {
  GuildMember,
  MessageFlags,
} from "discord.js";

import { getGuild } from "@/util/guild";

// Shared by every subcommand in this folder. CommandKit ignores files starting with "_".
export const chatInput: ChatInputCommand = async ({ interaction }) => {
  await interaction.deferReply();
  if (!interaction.guild) {
    return await interaction.reply({
      components: [errorEmbed("This command can only be used in a server.")],
      flags: [MessageFlags.IsComponentsV2],
    });
  }
  if (!(interaction.member instanceof GuildMember)) {
    return await interaction.reply({
      flags: [MessageFlags.IsComponentsV2],
      components: [errorEmbed("Invalid guild")],
    });
  }

  const subcommand = interaction.options.getSubcommand();

  const { prisma } = await import("@/lib/prisma");

  /* const dbGuild = */ await getGuild(interaction.guild.id, prisma);

  if (subcommand === "edit") {
    const role = interaction.options.getRole("role", true);
    const locked = interaction.options.getBoolean("locked");

    const dbRole = await prisma.role.findUnique({
      where: { id: role.id, guildId: interaction.guild.id },
    })
    if (!dbRole) {
      return await interaction.editReply({
        flags: [MessageFlags.IsComponentsV2],
        components: [errorEmbed("This role is not managed by the bot.")],
      });
    }
    
    if (locked !== null) {
      await prisma.role.update({
        where: { id: role.id, guildId: interaction.guild.id },
        data: { locked },
      });
    }

    return await interaction.editReply({
      flags: [MessageFlags.IsComponentsV2],
      components: [successEmbed("Updated role!")],
    });
  } else if (subcommand === "config") {
    const colorsEnabled = interaction.options.getBoolean("colors_enabled");
    const roleBelowColors = interaction.options.getRole("role_below_colors");
    const requiredRole = interaction.options.getRole("required_role");
    const removeRequiredRole = interaction.options.getBoolean("remove_required_role");

    const updateData: Record<string, any> = {};

    if (colorsEnabled !== null) updateData.colorsEnabled = colorsEnabled;
    if (roleBelowColors) {
      const botRole = interaction.guild.members.me?.roles.highest;
      if (!botRole) {
        return await interaction.editReply({
          flags: [MessageFlags.IsComponentsV2],
          components: [errorEmbed("Could not determine bot's highest role.")],
        });
      }
      if (roleBelowColors.position >= botRole.position) {
        return await interaction.editReply({
          flags: [MessageFlags.IsComponentsV2],
          components: [errorEmbed("The role below colors must be below the bot's highest role.")],
        });
      }
      updateData.roleBelowColors = roleBelowColors.id
    };
    if (removeRequiredRole) {
      updateData.requiredRoleToEdit = null;
    } else if (requiredRole) {
      updateData.requiredRoleToEdit = requiredRole.id;
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.guild.update({
        where: { id: interaction.guild.id },
        data: updateData,
      });
    }

    return await interaction.editReply({
      flags: [MessageFlags.IsComponentsV2],
      components: [successEmbed("Updated config!")],
    });
  }
};
