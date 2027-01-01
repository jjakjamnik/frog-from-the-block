# FROG FROM THE BLOCK

Retro 90s hip-hop vertical platformer inspired by classic arcade climbing games.

## First playable prototype

The first mechanics-focused build is now in place:
- horizontal movement with keyboard and touch buttons
- gravity and automatic jump after landing on a platform
- one-way platform collision (land from above)
- vertical camera follow
- endless platform generation
- height, score and saved personal best
- fall detection and restart screen

## Controls

- **A / D** or **← / →** — move left and right
- **Space / W / ↑** — start the run
- On touch screens use the left, right and JUMP buttons.

## Current assets

- `assets/backgrounds/` — three brick wall textures, including graffiti and damaged variants
- `assets/platforms/platform_fire_escape_grate.png` — reference art for the fire-escape platform

The platform is currently drawn with simple code shapes because the supplied platform image still has a solid beige background and is not yet a clean transparent game sprite. The frog is also a temporary in-code placeholder until the approved animation sheets are added to `assets/frog/`.

## Next step

Replace the temporary frog with the approved sprite animations and prepare a clean transparent platform sprite. The mechanics should be tested before adding menus, obstacles, collectibles or extra visual effects.
