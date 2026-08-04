# Progress

## Completed

- WebGL2 scene with 45 independent procedural petals and pollen.
- Shader material with veins, backlight, rim light, and post-process bloom.
- Seamless 24-second staged bud, bloom, hold, and closing loop with pointer parallax.
- Direct-file execution without a build step or CDN dependency.
- Replaced square dust cells with small circular soft motes.
- Replaced faceted fragment normals with smooth finite-difference petal normals.
- Added ring-delayed opening, bud geometry, bloom hold, closing motion, and pollen reveal.
- v0.4.0: 13-second unhurried opening with 4.8-second closing, per-petal timing jitter, base-first tip lag, dual-harmonic breathing.
- v0.4.0: convex per-ring opening curve (outer shallow bowl, inner cup) and 7 continuous rings (76 petals).

## Validated

- No browser console errors.
- Live render measured about 95 FPS after smooth-normal refinement.
- Nonblank 1920x1080 frames at 0, 5, and 10 seconds.
- Correct framing at 1920x1080 and 1366x768.
- Loop endpoints differ by at most 2/255 per color channel.
- Version 0.3.0 loop endpoints at 0 and 24 seconds are pixel-identical.
- Lotus width grows from 330 pixels in bud state to 1104 pixels at full bloom in 1920x1080 renders.
- Live staged animation measured about 144 FPS in the current Chrome session.
- v0.4.0 loop endpoints byte-identical at 0 and 24 seconds after all motion changes.
- User approved v0.4.0 structure, pacing and motion via live review (2026-08-04).

## Pending

- v0.5 silk filament petal texture, micro crinkle, and petal-edge frill (in progress).
- Host-specific packaging after choosing Lively Wallpaper or Wallpaper Engine.
