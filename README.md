# Procedural Lotus Wallpaper

A dependency-free WebGL2 lotus wallpaper built for 16:9 desktop displays. The scene
uses procedural petal geometry, shader-based translucent material, layered motion,
and a post-process glow pass. Its seamless 24-second timeline moves through a bud,
staggered bloom, full-bloom hold, and a smooth return to the bud.

Open `index.html` directly, or serve the folder locally:

```powershell
python -m http.server 8765
```

Then open `http://127.0.0.1:8765/`. Use the URL as a web wallpaper in Lively,
or package the same folder as a web scene in Wallpaper Engine.
