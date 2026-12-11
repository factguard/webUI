import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // R2 증분 캐시가 필요한 경우 @opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache를 연결하세요.
});
