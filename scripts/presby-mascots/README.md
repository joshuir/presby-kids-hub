# The 12 Children's Service mascots

Each animal is made on its own; nothing here ever renders two animals together.

| Step | File | What it does |
|---|---|---|
| 1 | `cut.py` | Cuts one animal at a time out of the supplied sheet and sharpens it 4× (`esr.py` prepares the upscaler) |
| 2 | `dress.py` | Takes the old branding off, changes the kit to Children's Service colours, adds the church crest (`logo.py`: the crest from Site settings, cleanly cut out, never redrawn) → `<id>-main` |
| 3 | `zoo.py` (+ `animals.py`, `kit.py`, `sdf.py`) | The 3D model of each animal: shape, face, fur, outfit |
| 4 | `poses.py`, `run.py`, `stage.py` | Poses and expressions, exact framing, Blender (Cycles) render with a transparent background |
| 5 | `glb.py` | One `.glb` per animal |
| 6 | `pack.py` | Checks every picture (transparent, whole, one animal, same size), writes the master folders and the website copies |

Needs: `pip install bpy scikit-image opencv-python-headless scipy onnxruntime onnx`, the models in `dl/` (rembg isnet-anime and
isnet-general-use, Real-ESRGAN x4plus_anime_6B) and the supplied sheet. Render one: `python3 run.py lion wave 1000 1250 16 out`.
Add a pose: a line in `poses.py`, then its name in `pack.py` and in `src/lib/presbyMascots.ts`.
