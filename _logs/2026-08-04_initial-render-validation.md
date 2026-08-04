# Initial Render Validation

## Scope

- Project: `F:\projects\lotus-wallpaper`
- Version: `0.1.0`
- Target: 16:9 desktop procedural-art wallpaper
- Excluded: audio, installer, and host-specific packaging

## Evidence

- JavaScript syntax checks passed for `src/shaders.js` and `src/app.js`.
- WebGL2 context created successfully; browser console reported no errors.
- Live Chrome session reported approximately 120 FPS.
- Rendered at 1920x1080 for loop times 0, 5, and 10 seconds.
- Rendered at 1366x768 to check responsive framing.
- Lotus rose-pixel bounds at 1920x1080: x=425..1526, y=308..1037.
- Changed-pixel coverage from time 0 to time 10: 12.9% at a 3/255 threshold.
- Time 0 and time 20 maximum loop-end channel difference: 2/255.
- No pixels exceeded 0.92 luminance in the measured frames.

Generated screenshots are stored under `_logs/renders/` and excluded from git.

## Residual Risk

- Lively Wallpaper and Wallpaper Engine host integration are not yet tested.
- Subjective visual approval remains with the user; technical checks do not replace it.
