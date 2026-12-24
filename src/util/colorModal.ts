import type { ChatInputCommand } from "commandkit";
import {
  CheckboxBuilder,
  ColorPickerBuilder,
  DiscordjsError,
  DiscordjsErrorCodes,
  LabelBuilder,
  ModalBuilder,
  type RoleColors,
} from "discord.js";
import { HOLOGRAPHIC_COLORS, isHolographic, toRoleColor } from "@/util/colors";

// CommandKit resolves its own copy of the discord.js types, so derive ours from it
type CommandInteraction = Parameters<ChatInputCommand>[0]["interaction"];
type SubmittedFields = Awaited<
  ReturnType<CommandInteraction["awaitModalSubmit"]>
>["fields"];

// Interaction tokens last 15 minutes, so there's no point waiting longer than this
const MODAL_TIMEOUT = 14 * 60 * 1000;

const Field = {
  Color: "color",
  SecondColor: "second_color",
  RemoveGradient: "remove_gradient",
  Holographic: "holographic",
} as const;

interface ColorModalOptions {
  title: string;
  /** Whether the server supports gradient and holographic roles. */
  enhanced: boolean;
  /** The role's existing colors, used to prefill the modal. */
  current?: RoleColors;
}

export const buildColorModal = (
  customId: string,
  { title, enhanced, current }: ColorModalOptions,
) => {
  const holographic = enhanced && !!current && isHolographic(current);

  const color = new ColorPickerBuilder()
    .setCustomId(Field.Color)
    // Holographic roles don't need a color, so this is checked on submit instead
    .setRequired(!enhanced);
  if (current?.primaryColor && !holographic) {
    color.setDefaultColor(current.primaryColor);
  }

  const colorLabel = new LabelBuilder()
    .setLabel("Color")
    .setColorPickerComponent(color);
  if (enhanced) {
    colorLabel.setDescription("Required unless you choose holographic.");
  }

  const modal = new ModalBuilder()
    .setCustomId(customId)
    .setTitle(title)
    .addLabelComponents(colorLabel);
  if (!enhanced) return modal;

  const secondColor = new ColorPickerBuilder()
    .setCustomId(Field.SecondColor)
    .setRequired(false);
  const hasGradient = !holographic && typeof current?.secondaryColor === "number";
  if (hasGradient) secondColor.setDefaultColor(current!.secondaryColor!);

  modal.addLabelComponents(
    new LabelBuilder()
      .setLabel("Second color")
      .setDescription("Pick one to make a gradient.")
      .setColorPickerComponent(secondColor),
  );

  if (hasGradient) {
    modal.addLabelComponents(
      new LabelBuilder()
        .setLabel("Remove gradient")
        .setDescription("Ignore the second color and use a single color.")
        .setCheckboxComponent(
          new CheckboxBuilder().setCustomId(Field.RemoveGradient),
        ),
    );
  }

  return modal.addLabelComponents(
    new LabelBuilder()
      .setLabel("Holographic")
      .setDescription("Use Discord's holographic style instead of your colors.")
      .setCheckboxComponent(
        new CheckboxBuilder()
          .setCustomId(Field.Holographic)
          .setDefault(holographic),
      ),
  );
};

/** Reads the submitted colors, or returns null if no color was chosen. */
export const parseColorModal = (fields: SubmittedFields): RoleColors | null => {
  // Some fields are only shown in certain cases
  const has = (id: string) => fields.fields.has(id);

  if (has(Field.Holographic) && fields.getCheckbox(Field.Holographic)) {
    return HOLOGRAPHIC_COLORS;
  }

  const color = fields.getPickedColor(Field.Color);
  if (color === null) return null;

  const removeGradient =
    has(Field.RemoveGradient) && fields.getCheckbox(Field.RemoveGradient);
  const secondColor =
    has(Field.SecondColor) && !removeGradient
      ? fields.getPickedColor(Field.SecondColor)
      : null;

  return {
    primaryColor: toRoleColor(color),
    secondaryColor: secondColor === null ? null : toRoleColor(secondColor),
    tertiaryColor: null,
  };
};

/**
 * Shows the color modal and waits for it to be submitted.
 * Must be the first response to the interaction. Returns null on timeout.
 */
export const promptRoleColors = async (
  interaction: CommandInteraction,
  options: ColorModalOptions,
) => {
  // Unique per command use, so a dismissed modal can't pick up a later submission
  const customId = `role-colors:${interaction.id}`;
  await interaction.showModal(buildColorModal(customId, options));

  try {
    return await interaction.awaitModalSubmit({
      filter: (submission) => submission.customId === customId,
      time: MODAL_TIMEOUT,
    });
  } catch (e) {
    if (
      e instanceof DiscordjsError &&
      e.code === DiscordjsErrorCodes.InteractionCollectorError
    ) {
      return null;
    }
    throw e;
  }
};
