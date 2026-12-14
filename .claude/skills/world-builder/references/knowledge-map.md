# Knowledge Distribution Map

This document defines how to generate the knowledge distribution map after all 13 layers are
complete. The knowledge map is the bridge between Claude's full world data and the player's
limited perspective. It is generated once, stored as a JSON file, and
used by the roleplay skill to filter what the player perceives.

## When to Generate

After all 13 layers are validated and the consistency audit is complete. The knowledge map
is the last data artifact generated before handing off to the roleplay skill.

## How to Generate

Work through each layer (1-12, skip 13 since it's entirely hidden) and for each major
category of information, assign distribution rules. Don't tag individual facts. Work at the
**category level**: "city-level grain prices" is a category, not "grain costs 2 deben per
hekat in Memphis."

For each category, answer:
1. Who knows this with precision? (specific roles + specific locations)
2. Who knows a vague version? (broader groups who'd have impressions)
3. Who has no access at all? (everyone else)
4. Is any of the "common knowledge" version actually wrong? (propaganda, myth, outdated)

## Structure

The knowledge map is organized by layer, then by information category within each layer.

```json
{
  "worldId": "",
  "generatedAt": "",

  "geography": {
    "local_terrain": {
      "precise": { "scope": "lived_region", "who": "any_inhabitant" },
      "vague": { "scope": "neighboring_regions", "who": "any_inhabitant" },
      "none": { "scope": "distant_regions" },
      "notes": "People know their own landscape intimately. Neighboring regions are known by travelers and traders. Distant geography is rumor and legend."
    },
    "sea_routes": {
      "precise": { "scope": "routes_personally_sailed", "who": "sailors, merchants_maritime" },
      "vague": { "scope": "major_routes_in_region", "who": "coastal_inhabitants" },
      "none": { "scope": "foreign_sea_routes" },
      "notes": "A sailor knows his own routes. Coastal people know ships come and go. Inland people may not know sea routes exist."
    },
    "strategic_chokepoints": {
      "precise": { "scope": "local_chokepoint", "who": "military_officers, local_traders" },
      "vague": { "scope": "famous_chokepoints", "who": "merchants, military, educated_elite" },
      "none": { "scope": "most_people" }
    }
  },

  "resources": {
    "local_resource_production": {
      "precise": { "scope": "own_city_or_region", "who": "producers, local_merchants, administrators" },
      "vague": { "scope": "own_nation", "who": "general_population" },
      "none": { "scope": "foreign_production" }
    },
    "commodity_prices": {
      "precise": { "scope": "markets_personally_traded_in", "who": "merchants_of_that_commodity" },
      "vague": { "scope": "general_price_trends_locally", "who": "local_merchants_any_commodity" },
      "none": { "scope": "prices_in_unvisited_markets, prices_of_untraded_commodities" },
      "notes": "A copper merchant knows copper prices at his ports. He does NOT know grain prices at those same ports unless he has a personal reason to. General 'things are getting more expensive' is common knowledge locally."
    },
    "resource_dependencies": {
      "precise": { "scope": "own_supply_chain", "who": "merchants_in_that_chain, palace_trade_officials" },
      "vague": { "scope": "famous_dependencies", "who": "educated_elite, experienced_merchants" },
      "none": { "scope": "systemic_view_of_all_dependencies" },
      "notes": "Nobody has the full picture of the resource web. Even kings only understand their own dependencies clearly."
    }
  },

  "peoples": {
    "own_people_culture": {
      "precise": { "scope": "own_ethnicity_and_region", "who": "any_inhabitant" },
      "vague": { "scope": "neighboring_peoples", "who": "border_inhabitants, traders, soldiers" },
      "none": { "scope": "distant_peoples" },
      "wrong_knowledge": "Every culture has stereotypes and misconceptions about neighbors. These should be generated per-culture and included in the rumor pool."
    },
    "population_numbers": {
      "precise": { "scope": "none", "who": "nobody" },
      "vague": { "scope": "own_city", "who": "administrators" },
      "none": { "scope": "everyone_else" },
      "notes": "Nobody takes censuses in the modern sense. Even administrators have rough estimates at best."
    },
    "migration_movements": {
      "precise": { "scope": "local_migrations_witnessed", "who": "border_inhabitants, military" },
      "vague": { "scope": "regional_migration_pressure", "who": "anyone_near_affected_areas" },
      "none": { "scope": "distant_migrations" }
    }
  },

  "politics": {
    "own_ruler_identity": {
      "precise": { "scope": "own_nation", "who": "any_inhabitant" },
      "vague": { "scope": "neighboring_nations", "who": "traders, diplomats, educated" },
      "none": { "scope": "distant_nations" }
    },
    "internal_politics": {
      "precise": { "scope": "own_faction_own_level", "who": "nobility, palace_officials" },
      "vague": { "scope": "own_nation_general", "who": "urban_commoners" },
      "none": { "scope": "foreign_internal_politics" },
      "notes": "A noble knows court intrigue at their level. A commoner knows who the powerful families are but not what they're scheming."
    },
    "foreign_relations": {
      "precise": { "scope": "own_nation_diplomatic_status", "who": "diplomats, senior_officials, ruler" },
      "vague": { "scope": "major_alliances_and_wars", "who": "educated_elite, merchants" },
      "none": { "scope": "secret_treaties, detailed_foreign_diplomacy" }
    }
  },

  "government": {
    "own_government_structure": {
      "precise": { "scope": "own_nation_own_level", "who": "officials, nobility, educated_elite" },
      "vague": { "scope": "own_nation_general", "who": "any_inhabitant" },
      "none": { "scope": "foreign_government_details" },
      "notes": "A commoner knows who rules and roughly how (there's a king, he has lords). They don't know the succession rules, the bureaucratic structure, or the legal code in detail. An official knows the machinery of their own government. Nobody knows how a foreign government actually works internally unless they've lived there or studied it."
    },
    "laws_and_legal_system": {
      "precise": { "scope": "own_jurisdiction_own_profession", "who": "legal_officials, merchants_re_trade_law, military_re_military_law" },
      "vague": { "scope": "own_nation_major_laws", "who": "any_urban_inhabitant" },
      "none": { "scope": "foreign_legal_systems, obscure_legal_precedents" },
      "notes": "Everyone knows you can't murder. A merchant knows trade law. A soldier knows military law. The specific penalties, procedural rules, and legal precedents are known to legal specialists only."
    },
    "succession_and_power_structure": {
      "precise": { "scope": "own_nation", "who": "nobility, senior_officials, court_insiders" },
      "vague": { "scope": "own_nation_general", "who": "educated_urban_inhabitants" },
      "none": { "scope": "foreign_succession_rules, hidden_power_dynamics" },
      "notes": "Common people know who the heir is. They don't know the succession rules well enough to predict a disputed succession. Court insiders know the real power dynamics behind the official structure."
    }
  },

  "economy": {
    "local_economy": {
      "precise": { "scope": "own_city_own_profession", "who": "practitioners" },
      "vague": { "scope": "own_city_general", "who": "any_urban_inhabitant" },
      "none": { "scope": "foreign_economies" }
    },
    "production_sites": {
      "precise": { "scope": "sites_worked_at_or_administered", "who": "workers, mine_operators, estate_owners, local_administrators" },
      "vague": { "scope": "own_region_famous_production", "who": "any_local_inhabitant" },
      "none": { "scope": "foreign_production_sites, output_volumes_for_unrelated_industries" },
      "notes": "Everyone near a mining town knows 'there are mines in the hills.' Only the people who work or manage them know output levels, depletion rates, or labor conditions. A farmer knows nothing about mine output even if the mine is nearby, and a miner knows nothing about crop yields. Production knowledge is both geographically AND professionally restricted. On the map: production site icons only appear for sites the character knows about. Famous regional production (an island known for copper) shows as a single icon in heard-of zones."
    },
    "trade_routes": {
      "precise": { "scope": "routes_personally_used", "who": "merchants_on_that_route, caravan_leaders" },
      "vague": { "scope": "major_routes_in_region", "who": "port_city_inhabitants, educated" },
      "none": { "scope": "routes_outside_personal_experience" }
    },
    "taxation_and_finance": {
      "precise": { "scope": "own_tax_obligations", "who": "any_taxpayer" },
      "vague": { "scope": "own_nation_tax_system", "who": "merchants, administrators" },
      "none": { "scope": "foreign_fiscal_systems, treasury_reserves" }
    }
  },

  "military": {
    "own_unit": {
      "precise": { "scope": "own_garrison_or_unit", "who": "soldiers, officers" },
      "vague": { "scope": "own_nation_military_reputation", "who": "any_inhabitant" },
      "none": { "scope": "foreign_military_details" }
    },
    "fortifications": {
      "precise": { "scope": "local_fortifications", "who": "soldiers, local_inhabitants" },
      "vague": { "scope": "famous_fortresses", "who": "soldiers, travelers" },
      "none": { "scope": "foreign_fortification_details" }
    },
    "ongoing_conflicts": {
      "precise": { "scope": "conflicts_personally_involved_in", "who": "soldiers, frontier_inhabitants" },
      "vague": { "scope": "major_wars_in_region", "who": "general_population" },
      "none": { "scope": "distant_conflicts, secret_military_plans" }
    }
  },

  "culture": {
    "own_religion": {
      "precise": { "scope": "own_temple_own_tradition", "who": "clergy, devout_practitioners" },
      "vague": { "scope": "own_culture_general_religion", "who": "any_inhabitant" },
      "none": { "scope": "foreign_religious_details" },
      "wrong_knowledge": "Every culture misunderstands foreign religions. Generate specific misconceptions per culture-pair."
    },
    "customs_and_norms": {
      "precise": { "scope": "own_culture", "who": "any_inhabitant" },
      "vague": { "scope": "cultures_personally_encountered", "who": "travelers, traders" },
      "none": { "scope": "distant_cultures" }
    }
  },

  "technology": {
    "own_craft_knowledge": {
      "precise": { "scope": "own_craft_own_workshop", "who": "practitioners" },
      "vague": { "scope": "general_tech_level_locally", "who": "any_inhabitant" },
      "none": { "scope": "foreign_technical_innovations, secret_techniques" }
    }
  },

  "history": {
    "recent_events": {
      "precise": { "scope": "events_witnessed_or_local", "who": "anyone_who_was_there" },
      "vague": { "scope": "major_events_in_living_memory", "who": "general_population" },
      "none": { "scope": "events_before_living_memory_unless_educated" },
      "wrong_knowledge": "History is told by the winners. Each culture's version of shared events will differ. Generate per-culture narrative variations for major events."
    }
  },

  "tensions": {
    "local_tensions": {
      "precise": { "scope": "own_city_own_region", "who": "any_local_inhabitant" },
      "vague": { "scope": "regional_tensions", "who": "travelers, merchants, military" },
      "none": { "scope": "distant_tensions, structural_pressures_invisible_to_contemporaries" }
    }
  },

  "npcs": {
    "personal_acquaintances": {
      "precise": { "scope": "people_personally_known", "who": "character_specific" },
      "vague": { "scope": "famous_figures_by_reputation", "who": "general_population" },
      "none": { "scope": "unknown_figures, figures_in_distant_regions" }
    }
  }
}
```

## Generation Process

1. Start with the template above as a skeleton
2. For each layer, review the actual world data generated and adjust the categories to match.
   Add categories if the world has information types not covered by the template (e.g., a
   magic system would need its own knowledge distribution rules).
3. For each category, fill in the specific roles, locations, and scopes that apply to THIS
   world. The template uses generic terms like "merchants" — replace with the actual
   professions and social roles that exist in the generated world.
4. Generate the `wrong_knowledge` entries: for each major culture in the world, list 3-5
   specific misconceptions they hold about other cultures, historical events, or the state
   of the world. These become part of the rumor pool for characters from that culture.
5. Validate: for every "precise" access rule, verify that the world data actually contains
   information at that level of detail. If the knowledge map promises city-level commodity
   prices but the economy layer only has regional-level data, either expand the economy layer
   or reduce the knowledge map's granularity promise.

## How the Roleplay Skill Uses It

When a character is created, the roleplay skill builds a knowledge profile by:

1. Reading the character's location (lived, visited, corresponded, heard-of regions)
2. Reading the character's profession and social class
3. For each category in the knowledge map, evaluating whether the character meets the
   "precise," "vague," or "none" criteria
4. Filtering the world data accordingly:
   - "precise" → show the actual data from the GM layer
   - "vague" → show a qualitative impression or rumor version
   - "none" → hide entirely or show as "unknown"
5. Generating the rumor pool by pulling from "vague" knowledge + cultural wrong_knowledge
   entries + a few random true/distorted/false items from other categories

## Updating During Roleplay

The knowledge profile is not static. During roleplay, the roleplay skill updates it:
- Player visits a new city → move from "heard_of" to "visited" for that city's knowledge
- Player talks to a merchant → potentially learn commodity prices for that merchant's goods
- Player gains an NPC's trust → potentially learn elite or secret information from them
- Player witnesses an event → firsthand knowledge added

The roleplay skill writes updates to `world:{worldId}:player-know` after each session.
