export type Portal = "itch" | "crazygames" | "standalone";

export function parsePortal(value: unknown): Portal {
  if (value === "itch" || value === "crazygames" || value === "standalone") return value;
  return "standalone";
}

export async function runPortalBoot(input: {
  portal: unknown;
  bootCrazyGames: () => Promise<void>;
}): Promise<void> {
  if (parsePortal(input.portal) !== "crazygames") return;
  await input.bootCrazyGames();
}
