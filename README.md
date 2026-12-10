# 3D — Asset Hub & Three.js Game Sandbox

Hosted at **https://3d.kopipeng.online**

## Drop Your 3D Models Here

Place any 3D model files (`.glb`, `.gltf`, `.fbx`, `.obj`, `.stl`, `.ply`) inside:

```
/home/ubuntu/3d/models/
```

The `models/` folder is mounted directly into the running container, so newly added files are **immediately available** without rebuilding:
- View & inspect in the browser at `https://3d.kopipeng.online`
- Fetch directly in Three.js game code from `https://3d.kopipeng.online/models/<filename>`
- List all models programmatically via `GET https://3d.kopipeng.online/api/models`

## Structure

- `models/` — Drop folder for 3D models and textures (subfolders supported)
- `public/` — Three.js web frontend (currently an interactive model inspector / sandbox)
- `server.js` — Express server providing static hosting, MIME types, and `/api/models`
- `docker-compose.yml` — Runs `3d-app` on port `3020` on `kopipeng-net`

## Local Development

```bash
npm install
npm start
# or with Docker:
docker compose up -d --build
```
