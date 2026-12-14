# Layer Dependency Map

When the user edits a completed layer, changes can cascade into dependent layers. This
reference defines which layers depend on which, so Claude knows what to re-validate and
potentially regenerate after a retroactive edit.

## Dependency Graph

```
Layer 1: Geography
  └─→ Layer 2: Resources (resource locations depend on geography)
  └─→ Layer 3: Peoples (settlement patterns depend on geography)
  └─→ Layer 4: Politics (borders follow geographic features)
  └─→ Layer 6: Economy (trade routes follow geography)
  └─→ Layer 7: Military (fortifications, naval bases depend on geography)

Layer 2: Resources
  └─→ Layer 4: Politics (resource control shapes borders and power)
  └─→ Layer 6: Economy (trade is driven by resource distribution)
  └─→ Layer 7: Military (weapons, supply chains depend on materials)
  └─→ Layer 9: Technology (available materials constrain tech development)
  └─→ Layer 11: Tensions (resource scarcity drives conflict)

Layer 3: Peoples
  └─→ Layer 4: Politics (nations form around ethnic/cultural groups)
  └─→ Layer 5: Government (governance reflects the people governed)
  └─→ Layer 8: Culture (culture belongs to peoples)
  └─→ Layer 10: History (migration, conflict between peoples)

Layer 4: Politics
  └─→ Layer 5: Government (government belongs to political entities)
  └─→ Layer 6: Economy (trade agreements, tariffs are political)
  └─→ Layer 7: Military (armies belong to political entities)
  └─→ Layer 11: Tensions (political rivalries drive tensions)
  └─→ Layer 12: NPCs (rulers/officials belong to political entities)

Layer 5: Government
  └─→ Layer 6: Economy (taxation, regulation)
  └─→ Layer 7: Military (recruitment, chain of command)
  └─→ Layer 12: NPCs (titles, positions, succession)

Layer 6: Economy
  └─→ Layer 7: Military (funding, supply chains)
  └─→ Layer 11: Tensions (economic pressures)
  └─→ Layer 12: NPCs (merchant houses, economic power players)

Layer 7: Military
  └─→ Layer 11: Tensions (military balance, ongoing conflicts)
  └─→ Layer 12: NPCs (generals, commanders)

Layer 8: Culture
  └─→ Layer 11: Tensions (cultural friction, religious conflict)
  └─→ Layer 12: NPCs (religious leaders, cultural figures)

Layer 9: Technology
  └─→ Layer 6: Economy (tech enables trade methods)
  └─→ Layer 7: Military (tech determines weapons and tactics)

Layer 10: History
  └─→ Layer 11: Tensions (historical grudges drive current conflict)
  └─→ Layer 12: NPCs (NPC ages must align with historical events)

Layer 11: Tensions
  └─→ Layer 12: NPCs (NPCs are involved in tensions)
  └─→ Layer 13: Secrets (hidden aspects of tensions)

Layer 12: NPCs
  └─→ Layer 13: Secrets (NPC secret motives and agendas)
```

## How to Use This Map

When the user requests a change to Layer N:

1. **Apply the change to Layer N**
2. **Identify all downstream layers** using the graph above
3. **For each downstream layer, assess impact:**
   - **No impact**: the change doesn't affect this downstream layer. Skip it.
   - **Minor adjustment**: a few details need updating (e.g., a renamed city). Fix inline.
   - **Significant revision**: the change invalidates key assumptions in this layer. Flag it
     to the user and regenerate the affected sections.
4. **Present the cascade to the user** before making changes:
   "Changing [X] in Layer [N] will affect:
   - Layer [A]: [specific impact, minor/significant]
   - Layer [B]: [specific impact, minor/significant]
   Do you want me to proceed and update all affected layers?"
5. **After all cascading changes are made**, re-run the consistency audit on affected layers
6. **Re-save** all modified layer JSON files

## Common Edit Scenarios

**Moving or removing a geographic feature (Layer 1)**
Cascade: trade routes may need rerouting (Layer 6), cities may need relocating (Layer 4),
resource deposits may need moving (Layer 2), military fortifications may need repositioning
(Layer 7). This is the highest-cascade edit. Warn the user that geography changes are
expensive.

**Adding or removing a political entity (Layer 4)**
Cascade: needs government (Layer 5), economy adjustments (Layer 6), military (Layer 7),
new NPCs or removed NPCs (Layer 12), updated tensions (Layer 11). Moderate cascade.

**Changing a ruler or major NPC (Layer 12)**
Cascade: usually contained. May affect tensions (Layer 11) and secrets (Layer 13) if the
NPC was central to a conspiracy or conflict. Low cascade.

**Changing the tech level or adding/removing magic (Layer 9)**
Cascade: affects military equipment and tactics (Layer 7), economic possibilities (Layer 6),
and potentially culture (Layer 8). Moderate cascade.

**Adjusting resource distribution (Layer 2)**
Cascade: affects economy and trade (Layer 6), military supply (Layer 7), political power
dynamics (Layer 4), and tensions (Layer 11). High cascade.
