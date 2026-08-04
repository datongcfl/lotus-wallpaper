# Engineering

The wallpaper is a static web package so it can run in a browser, Lively Wallpaper,
or another web-wallpaper host without a build step.

- `src/shaders.js`: GLSL source only.
- `src/app.js`: WebGL setup, geometry, animation, and resize handling.
- `index.html`: full-screen canvas entry point.
- `_logs/renders/`: generated validation images, excluded from git.

Quality order: silhouette, petal layering, material response, motion, then bloom polish.

