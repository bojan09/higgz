import { defineConfig } from "@trigger.dev/sdk"
import { additionalFiles, ffmpeg } from "@trigger.dev/build/extensions/core"

export default defineConfig({
  // Your Trigger.dev project ref, from the project's settings page.
  project: process.env.TRIGGER_PROJECT_REF ?? "proj_replace_me",
  dirs: ["./src/trigger"],
  // Max compute time per run, in seconds. Tasks set tighter limits.
  maxDuration: 3600,
  // Runs from the build directory in dev too, where the fonts are copied.
  legacyDevProcessCwdBehaviour: false,
  build: {
    extensions: [
      // Renders the shorts; sets FFMPEG_PATH and FFPROBE_PATH.
      ffmpeg(),
      // Caption fonts, read by ffmpeg's subtitles filter.
      additionalFiles({ files: ["./assets/fonts/**"] }),
    ],
  },
  retries: {
    enabledInDev: false,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10000,
      factor: 2,
      randomize: true,
    },
  },
})
