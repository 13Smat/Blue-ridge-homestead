export function leafRushEvent(
  wasActive: boolean,
  active: boolean,
  visible: boolean,
): "brh_leaf_rush_seen" | undefined {
  if (!wasActive && active && visible) return "brh_leaf_rush_seen";
  return undefined;
}
