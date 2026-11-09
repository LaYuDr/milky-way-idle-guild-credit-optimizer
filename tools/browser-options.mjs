export function browserLaunchOptions(channel = process.env.MWI_BROWSER_CHANNEL || "chromium") {
  if (!["chromium", "chrome", "msedge"].includes(channel)) throw new Error(`不支持的浏览器：${channel}`);
  return { headless: true, ...(channel === "chromium" ? {} : { channel }) };
}
