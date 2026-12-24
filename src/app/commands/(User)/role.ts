import { errorEmbed, successEmbed } from "@/util/embeds";
import { getGuild } from "@/util/guild";
import { getMemberCustomRoles } from "@/util/member";
import { formatRoleColors } from "@/util/colors";
import { parseColorModal, promptRoleColors } from "@/util/colorModal";
import { type ChatInputCommand, type CommandData } from "commandkit";
import {
  ApplicationCommandOptionType,
  DiscordAPIError,
  Guild,
  GuildMember,
  type InteractionEditReplyOptions,
  MessageFlags,
} from "discord.js";

export const command: CommandData = {
  name: "role",
  description: "Manage your roles.",
  options: [
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: "create",
      description: "Create a new custom role.",
    },
    {
      type: ApplicationCommandOptionType.Subcommand,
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
    },
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: "edit",
      description: "Edit your existing custom role.",
    },
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: "hex",
      description: "Show the hex codes of your custom role's colors.",
    },
  ],
};

export const chatInput: ChatInputCommand = async ({ interaction }) => {
  const subcommand = interaction.options.getSubcommand();
  // Create and edit open a modal, which has to be the first response
  if (subcommand === "copy" || subcommand === "hex") {
    await interaction.deferReply();
  }
  const respond = (
    options: Pick<InteractionEditReplyOptions, "components"> & {
      flags: [MessageFlags.IsComponentsV2];
    },
  ) =>
    interaction.deferred
      ? interaction.editReply(options)
      : interaction.reply(options);

  if (!interaction.guild) {
    return await respond({
      components: [
        errorEmbed(":x: This command can only be used in a server."),
      ],
      flags: [MessageFlags.IsComponentsV2],
    });
  }
  const { prisma } = await import("@/lib/prisma");
  if (!(interaction.member instanceof GuildMember)) {
    return await respond({
      flags: [MessageFlags.IsComponentsV2],
      components: [errorEmbed(":x: Invalid guild")],
    });
  }

  // Only reads the role, so it skips the checks for editing below
  if (subcommand === "hex") {
    const [dbRole] = await getMemberCustomRoles(
      interaction.guild as unknown as Guild,
      interaction.user.id,
      prisma,
    );
    const role = dbRole && interaction.guild.roles.cache.get(dbRole.id);
    if (!role) {
      return await respond({
        flags: [MessageFlags.IsComponentsV2],
        components: [errorEmbed(":x: You do not have any custom roles!")],
      });
    }

    const hexCodes = formatRoleColors(role.colors);
    return await respond({
      flags: [MessageFlags.IsComponentsV2],
      components: [
        hexCodes
          ? successEmbed(hexCodes, "Your role's colors")
          : errorEmbed(":x: Your custom role doesn't have a color."),
      ],
    });
  }

  const dbGuild = await getGuild(interaction.guild.id, prisma);
  if (!dbGuild.colorsEnabled) {
    return await respond({
      flags: [MessageFlags.IsComponentsV2],
      components: [errorEmbed(":x: Role colors are disabled in this server")],
    });
  }
  if (
    dbGuild.requiredRoleToEdit &&
    !interaction.member.permissions.has("ManageRoles") &&
    !interaction.member.permissions.has("ManageGuild") &&
    !interaction.member.roles.cache.has(dbGuild.requiredRoleToEdit)
  ) {
    return await respond({
      flags: [MessageFlags.IsComponentsV2],
      components: [errorEmbed(":x: You do not have permission to edit roles.")],
    });
  }

  if (subcommand === "create") {
    const { guild, user } = interaction;
    const hasCustomRole = async () =>
      (await getMemberCustomRoles(guild as unknown as Guild, user.id, prisma))
        .length >= 1;

    if (await hasCustomRole()) {
      return await respond({
        components: [errorEmbed(":x: You already have a custom role.")],
        flags: [MessageFlags.IsComponentsV2],
      });
    }

    const submission = await promptRoleColors(interaction, {
      title: "Create your role",
      enhanced: guild.features.includes("ENHANCED_ROLE_COLORS"),
    });
    if (!submission) return;
    await submission.deferReply();

    const colors = parseColorModal(submission.fields);
    if (!colors) {
      return await submission.editReply({
        components: [errorEmbed(":x: Pick a color or choose holographic.")],
        flags: [MessageFlags.IsComponentsV2],
      });
    }

    // They could have made a role while the modal was open
    if (await hasCustomRole()) {
      return await submission.editReply({
        components: [errorEmbed(":x: You already have a custom role.")],
        flags: [MessageFlags.IsComponentsV2],
      });
    }

    const position =
      (dbGuild.roleBelowColors
        ? (interaction.guild.roles.cache.get(dbGuild.roleBelowColors)
            ?.position ?? -1) + 1
        : null) ?? 0;

    const role = await interaction.guild.roles
      .create({
        name: interaction.user.username,
        position,
        colors: {
          primaryColor: colors.primaryColor,
          secondaryColor: colors.secondaryColor ?? undefined,
          tertiaryColor: colors.tertiaryColor ?? undefined,
        },
        reason: `Custom role created by ${interaction.user.username} (${interaction.user.id})`,
      })
      .catch((e) => {
        if (e instanceof DiscordAPIError && e.code === 50013) {
          console.error(e);
          return e;
        }
      });

    if (!role || role instanceof DiscordAPIError) {
      return await submission.editReply({
        flags: [MessageFlags.IsComponentsV2],
        components: [
          errorEmbed(
            ":x: I do not have permission to create roles or assign the role above the color roles.",
          ),
        ],
      });
    }

    await interaction.member.roles.add(role.id);

    await prisma.role.create({
      data: {
        id: role.id,
        guildId: role.guild.id,
      },
    });

    return await submission.editReply({
      flags: [MessageFlags.IsComponentsV2],
      components: [successEmbed(":white_check_mark: Role created!")],
    });
  } else if (subcommand === "copy") {
    if (
      (
        await getMemberCustomRoles(
          interaction.guild as unknown as Guild,
          interaction.user.id,
          prisma,
        )
      ).length >= 1
    ) {
      return await interaction.editReply({
        components: [errorEmbed(":x: You already have a custom role.")],
        flags: [MessageFlags.IsComponentsV2],
      });
    }

    const roleToCopy = interaction.options.getRole("role", true);
    if (!("primaryColor" in roleToCopy.colors)) {
      return await interaction.editReply({
        components: [
          errorEmbed(":x: That role doesn't have any colors to copy."),
        ],
        flags: [MessageFlags.IsComponentsV2],
      });
    }

    const position =
      (dbGuild.roleBelowColors
        ? (interaction.guild.roles.cache.get(dbGuild.roleBelowColors)
            ?.position ?? -1) + 1
        : null) ?? 0;

    const role = await interaction.guild.roles
      .create({
        name: interaction.user.username,
        position,
        colors: {
          primaryColor: roleToCopy.colors.primaryColor!,
          ...(interaction.guild.features.includes("ENHANCED_ROLE_COLORS") && {
            secondaryColor: roleToCopy.colors.secondaryColor ?? undefined,
            tertiaryColor: roleToCopy.colors.tertiaryColor ?? undefined,
          }),
        },
        reason: `Custom role created by ${interaction.user.username} (${interaction.user.id})`,
      })
      .catch((e) => {
        if (e instanceof DiscordAPIError && e.code === 50013) {
          console.error(e);
          return e;
        }
      });

    if (!role || role instanceof DiscordAPIError) {
      return await interaction.editReply({
        flags: [MessageFlags.IsComponentsV2],
        components: [
          errorEmbed(
            ":x: I do not have permission to create roles or assign the role above the color roles.",
          ),
        ],
      });
    }

    await interaction.member.roles.add(role.id);

    await prisma.role.create({
      data: {
        id: role.id,
        guildId: role.guild.id,
      },
    });

    return await interaction.editReply({
      flags: [MessageFlags.IsComponentsV2],
      components: [successEmbed(":white_check_mark: Role created!")],
    });
  } else if (subcommand === "edit") {
    const { guild, member } = interaction;
    const findEditableRole = async () => {
      const [dbRole] = await getMemberCustomRoles(
        guild as unknown as Guild,
        member.id,
        prisma,
      );
      if (!dbRole) return ":x: You do not have any custom roles!";
      if (dbRole.locked) return ":x: This role is locked and cannot be edited.";

      const role = guild.roles.cache.get(dbRole.id);
      if (!role) return ":x: Could not find your custom role!";
      if (!role.editable) return ":x: Role is not editable";
      return role;
    };

    const current = await findEditableRole();
    if (typeof current === "string") {
      return await respond({
        flags: [MessageFlags.IsComponentsV2],
        components: [errorEmbed(current)],
      });
    }

    const submission = await promptRoleColors(interaction, {
      title: "Edit your role",
      enhanced: guild.features.includes("ENHANCED_ROLE_COLORS"),
      current: current.colors,
    });
    if (!submission) return;
    await submission.deferReply();

    const colors = parseColorModal(submission.fields);
    if (!colors) {
      return await submission.editReply({
        flags: [MessageFlags.IsComponentsV2],
        components: [errorEmbed(":x: Pick a color or choose holographic.")],
      });
    }

    // The role could have been locked or deleted while the modal was open
    const role = await findEditableRole();
    if (typeof role === "string") {
      return await submission.editReply({
        flags: [MessageFlags.IsComponentsV2],
        components: [errorEmbed(role)],
      });
    }

    await role.edit({ colors });

    return await submission.editReply({
      flags: [MessageFlags.IsComponentsV2],
      components: [successEmbed(":white_check_mark: Edited role!")],
    });
  }
};
