# Cat & Kappa: Pond Dash (3D Mini-Game)

Hosted at **https://3d.kopipeng.online**

A Three.js 3D arcade mini-game starring the two animal models inside `/home/ubuntu/3d/models/`:
- `models/cute_cat.glb` — **Cute Cat** (loves Golden Fish)
- `models/kappa.glb` — **Kappa** (loves Fresh Cucumbers)

## How to Play

1. Choose **Cute Cat** or **Kappa** on the start screen (the other becomes your AI rival).
2. Move with **WASD / Arrow Keys**, jump with **Space**, and dash with **Shift / E** (or use the on-screen touch controls on mobile).
3. Collect snacks around the Koi Pond Shrine Island in 60 seconds:
   - Your favorite snack gives **+2**, regular snacks give **+1**, and Rainbow Star Orbs give **+3**.
   - Chain quick pickups for a **Streak Bonus (+1)**, or **Dash into your rival** to **Boop (+2)** them!

## Model Folder & Inspector

- Drop or manage 3D assets in `/home/ubuntu/3d/models/` (kept intact and served at `/models/<file>` with gzip compression and browser caching).
- Open **https://3d.kopipeng.online/viewer** at any time to inspect raw models in `models/`.

## Development

```bash
docker compose up -d --build
```
