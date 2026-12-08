export function track(event: string, props?: Record<string, string | number | boolean>): void {
  if (import.meta.env.DEV) {
    console.debug(event, props);
  }
}
