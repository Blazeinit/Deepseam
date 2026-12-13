// Deepseam — in-world transformation recipes (data, not if/else chains).
//
// `zone`   — the trigger volume the input must rest in (see physics triggers)
// `input`  — prop kind + state that qualifies
// `output` — the state it becomes
// `duration` seconds of uninterrupted time in the zone (progress is kept if moved)
//
// Session 1 uses the cooking recipe. The vitriol recipe is here so Session 3 can
// wire the Foundry vat the same way.

export const RECIPES = [
  {
    id: 'cook_meat',
    zone: 'firepit',
    input: { kind: 'meat', state: 'raw' },
    output: { state: 'cooked', item: 'cooked_meat' },
    duration: 2.5,
    sfx: 'sizzle',
    message: 'The meat sizzles and turns brown. Cooked.',
  },
  {
    id: 'brew_vitriol',
    zone: 'vat',
    inputs: ['sulfur_powder', 'brine_jar'],   // inventory items consumed together
    output: { item: 'vitriol_flask' },
    duration: 4,
    sfx: 'bubble',
    requires: { flag: 'knowsVitriolRecipe' },
    forbiddenNear: 'oil_spill',               // "Do NOT ignite near oil spills."
    message: 'The mixture fumes yellow. Concentrated vitriol.',
  },
];

export function recipeFor(zone, kind, state) {
  return RECIPES.find((r) => r.zone === zone && r.input && r.input.kind === kind && r.input.state === state) || null;
}
