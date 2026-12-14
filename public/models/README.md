# Models for the Character Studio (creator.html)

Drop your own `.glb` / `.gltf` files here. Nothing is downloaded by the build.

Works out of the box with these file names (KayKit Adventurers, Quaternius):

    Knight.glb  Barbarian.glb  Mage.glb  Rogue.glb  Rogue_Hooded.glb
    sword_1handed.gltf  dagger.gltf  staff.gltf  axe_1handed.gltf  shield_round.gltf  lantern.glb

(`.gltf` files need their `.bin` and textures next to them.) Anything else: add a `manifest.json`:

    {
      "pack": "kaykit",
      "characters": [ { "file": "Rogue_Hooded.glb", "name": "Rogue (hooded)" } ],
      "weapons": { "sword": "sword_1handed.gltf", "dagger": "dagger.gltf", "staff": "staff.gltf",
                   "pick": "axe_1handed.gltf", "shield": "shield_round.gltf", "lantern": "lantern.glb" }
    }

The studio finds hand / head bones (`handslot.r`, `Hand_R`, `mixamorigRightHand`, `Head`, ...),
toggles helmet / hood / cape sub-meshes by name, tints cloned materials, scales spine / arm /
thigh bones for height and build, and plays Idle / Walk / Attack / Celebrate clips if the model
has them. With no models here, Deepseam's procedural figure stands in.
