import { expect, test } from "vitest";
import { parsePortal, runPortalBoot } from "./portal.ts";

test("portal selection accepts the three builds and treats other values as standalone", () => {
  expect(parsePortal("itch")).toBe("itch");
  expect(parsePortal("crazygames")).toBe("crazygames");
  expect(parsePortal("standalone")).toBe("standalone");
  expect(parsePortal(undefined)).toBe("standalone");
  expect(parsePortal(null)).toBe("standalone");
  expect(parsePortal("")).toBe("standalone");
  expect(parsePortal(" ")).toBe("standalone");
  expect(parsePortal("CrazyGames")).toBe("standalone");
  expect(parsePortal("itch ")).toBe("standalone");
  expect(parsePortal("phone")).toBe("standalone");
  expect(parsePortal(0)).toBe("standalone");
  expect(parsePortal({ portal: "crazygames" })).toBe("standalone");
});

test("only the crazygames portal asks the SDK boot to run", async () => {
  const asked: string[] = [];
  const bootCrazyGames = (): Promise<void> => {
    asked.push("crazygames");
    return Promise.resolve();
  };
  await runPortalBoot({ portal: "itch", bootCrazyGames });
  await runPortalBoot({ portal: "standalone", bootCrazyGames });
  await runPortalBoot({ portal: undefined, bootCrazyGames });
  await runPortalBoot({ portal: "", bootCrazyGames });
  await runPortalBoot({ portal: "phone", bootCrazyGames });
  expect(asked).toEqual([]);
  await runPortalBoot({ portal: "crazygames", bootCrazyGames });
  expect(asked).toEqual(["crazygames"]);
});
