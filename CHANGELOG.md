# Changelog

## [1.1.0] - 2026-12-24

Loot, tile tests, trap damage and the token Hit Point bar need the LoomVTT version that comes after 3.3.9. On older versions the rest of the ruleset works without them.

### Added
- Class features now work from the sheet and the chat cards, asking the player when the rule leaves a choice. Among them:
  - Barbarian: Reckless Attack, Danger Sense, Brutal Strike, Frenzy, Relentless Rage, Persistent Rage.
  - Bard: Bardic Inspiration on the roll card, Cutting Words, Countercharm, Peerless Skill.
  - Cleric: Divine Spark, Turn and Sear Undead, Preserve Life, Blessed Strikes.
  - Druid: Elemental Fury, Wild Resurgence, Archdruid.
  - Fighter: Second Wind, Action Surge, Tactical Mind, Tactical Master, Indomitable, Studied Attacks, Survivor, wider critical range for the Champion.
  - Monk: Flurry of Blows, Patient Defense, Step of the Wind, Deflect Attacks, Slow Fall, Stunning Strike, Empowered Strikes, Evasion, Uncanny Metabolism, Superior Defense.
  - Paladin: Lay on Hands, Restoring Touch, Aura of Protection, Sacred Weapon, Abjure Foes.
  - Ranger: Tireless, Precise Hunter, Feral Senses.
  - Rogue: Sneak Attack, Cunning Strike, Cunning Action, Steady Aim, Uncanny Dodge, Evasion, Stroke of Luck.
  - Sorcerer: Font of Magic, Metamagic, Innate Sorcery, Sorcerous Restoration.
  - Warlock: Magical Cunning, Eldritch Master, Dark One's Own Luck.
  - Wizard: Potent Cantrip, Overchannel.
- Species: Dragonborn Breath Weapon, Dwarf Stonecunning, Orc Adrenaline Rush, Goliath Powerful Build and Aasimar Healing Hands.
- Extra Attack and reactions are counted per turn.
- Magic items apply their bonuses. Magic weapons are made from an ordinary weapon you pick, with their extra damage, and items that let you choose a resistance ask for it.
- Spells with several rays or darts (Scorching Ray, Eldritch Blast, Magic Missile) spread them over the marked targets.
- Creature actions can be used from the NPC sheet, with a Recharge roll.
- Loot: chests and fallen creatures use the ruleset's items and coins, and locks open with a roll to pick or force them.
- Subclass features and always-prepared spells are granted for addon subclasses.

### Changed
- The ruleset is now called SRD5E everywhere, and the repository moved to sammore2/srd5e.
- Group sheet: a list of the items the group holds in common. Loot can be sent to the group from the loot window, and each item given to a member from the sheet.
- Pushes move the token on square-grid maps: the Push weapon mastery (5 or 10 feet), Shove and the Barbarian's Forceful Blow. The token stops before a wall, another creature or the map edge.
- Circle of the Land Druids can cast one Circle Spell without a slot per Long Rest with Natural Recovery.
- Active tiles can ask for a saving throw, a skill, an ability check or a passive score, rolled with the character's own numbers.

### Fixed
- Spells with an effect (Bless, Aid, Haste) now reach every marked target up to the slot's limit; before, the effect always went to the caster. Effects that need a failed save (Hold Person, Bane) are applied from a button on the cast card.
- Effects of a concentration spell leave every target when the caster's Concentration ends.
- Aid raises current Hit Points too, also on monsters. Delayed Blast Fireball adds 1d6 at the end of each of the caster's turns.
- Upcasting: Aid, False Life and Magic Weapon now follow the slot level; the cast card shows extra targets and other gains of a higher slot.
- Spells: Spiritual Weapon, Flame Blade, Arcane Sword and Conjure Fey add the spellcasting modifier to their damage, and Spiritual Weapon rolls its damage again.
- Short Rest: a Circle of the Land Druid can now recover spell slots with Natural Recovery.
- Sorcerers of level 2 and higher now get their Sorcery Points on the sheet without setting them up by hand.
- Group rest: each member is now asked about Hit Dice, slot recovery, Sorcery Points and spell or weapon changes, as on their own sheet.
- Weapon Mastery: the Club counts as a Light weapon, so it can lead into a Nick attack.
- Map tiles: damage and healing from a trap change the real Hit Points and follow the rules for temporary Hit Points, resistances and Concentration.
- Tokens: the Hit Point bar follows damage, healing and rests, and loot knows when a monster is down.
- Roll cards: the "target succeeded on save" and knock out boxes can be checked again.
- Roll cards: buttons line up side by side with the same size. "Apply falling damage" no longer shows on attacks.

## [1.0.1] - 2026-12-19

### Fixed
- Character creation: restored starting equipment packages for the additional localized and Ravenloft backgrounds, including Artist.

## [1.0.0] - 2026-12-19

### Fixed
- Character creation: unknown background tool choices now show a readable label instead of an untranslated system key.

## [0.10.3] - 2026-12-19

### Fixed
- Character sheet: dropping an item from the compendium now adds it through the actor's embedded item route, keeping it out of the global Items sidebar.
- Character sheet: addon tabs are mounted before the SRD5E tab bar is moved, so Loom Achievement tabs join the sheet navigation.
- Compendiums: descriptions longer than 1,000 characters across classes, equipment, features, magic items, races, spells, and subclasses are summarized; the complete text is kept in the SRD5E Journal and linked from each entry.


All notable changes to this project are documented here.
Each release tag `vX.Y.Z` publishes the section headed `## [X.Y.Z]` as its release notes.

## [0.10.2] - 2026-12-19

### Added
- Character creation: click any step to go straight to it. Steps with something missing are marked, and the final list says which step each missing choice is in.

### Changed
- Character creation: an option already picked in one list no longer shows in the other lists (languages, cantrips, proficiencies, abilities and signature spells).
- Chat cards and picture picking use the Loom's own chat and file picker. Needs LoomVTT 3.3.8 or newer.

## [0.10.1] - 2026-12-15

### Fixed
- Character creation: picks that open another choice now show it right away (Rogue extra language, Bard instrument, Monk tool, holy symbol for Cleric, Paladin and Acolyte, background and Ability Score Improvement abilities). Before, the field stayed hidden and Finish was blocked.
- Level Up: choosing the Ability Score Improvement abilities now enables Finish right away.

## [0.10.0] - 2026-12-14

### Added
- Character sheet settings tab (gear icon, last tab): choose the header banner from presets or any image, its framing, darkness and tint; the tab the sheet opens on and whether it opens unlocked; the default roll visibility and an option to roll d20s straight to chat without the roll dialog.

### Fixed
- Encounter, group and vehicle sheets handled every drop twice.

## [0.9.0] - 2026-12-12

### Added
- Shop: category tabs (Weapons, Armor, Consumables, Tools, Gear, Containers, Valuables, Magic Items) and a rich tooltip card for each item.
- Encounters: drop NPCs straight from a compendium onto the encounter; they are imported into the world. The encounter name is now the sheet title.
- Encounters: Place Tokens uses each creature's art with the portrait editor's default ring and puts the tokens on free cells around the centre of your view.
- Vehicles: click the helm emblem to set the vehicle's portrait; crew and passengers show their portraits.

### Fixed
- Encounter and group members show their portraits again.
- Character sheet: the header banner, the ability and AC shields and the Actions tab layout are back after a stylesheet rebuild had dropped them.

## [0.8.0] - 2026-12-11

### Added
- Merchants: tick Merchant on an NPC, drag items from the compendium onto it and set stock and cash. Players click the purse over its token (2D or 3D), or the shop card the GM posts with Announce, to buy and sell; the GM client runs each trade, with change in coins and a chat card. Selling pays half for equipment and full value for valuables, as in SRD 5.2.
- The NPC Config tab stays editable while the sheet is locked; dropping an item a merchant already stocks adds to its quantity.
- Equipment compendium: every SRD 5.2 weapon, armor, tool, adventuring gear, ammunition, focus, tack and food item with its price, weight and its own icon.
- Magic items carry their SRD 5.2 value by rarity (consumables half, Spell Scrolls twice the scribing cost).

### Fixed
- Shop window: the Buy and Sell item lists now scroll inside their tab instead of overflowing without a scrollbar.

## [0.7.0] - 2026-12-11

### Added
- Magic items cast their spells as in SRD 5.2: a Cast button on the sheet, charges with extra charges to upcast, the item's own save DC or attack bonus when it sets one, and charges regained at dawn on a Long Rest with the last-charge roll. Spell Scrolls hold their spell and follow the scroll rule.
- Character creation and level-up cover the class and subclass choices for every level, the SRD 5.2 ability score methods, and Spell Mastery and Signature Spells for Wizards created at 18 or 20.
- Every spell, feat, feature, magic item, species, subclass and vehicle has its own icon, and items created on a sheet keep it. Every creature in the compendium has art.
- NPC sheet: creature spells use N/Day uses, Add Action creates a creature action, the floating + opens a menu, and skills can take Expertise. Creature action attack, damage and save can be edited on the item sheet.

### Fixed
- Casting a spell from the sheet threw an error; seven other undefined names were fixed too, and a test now guards against them.
- Character creation: Apply to Sheet says what is still missing and opens the sheet with the result; a Human can take a second Magic Initiate with another list; class skills already granted by the background or species are left out; Weapon Mastery, Expertise and multiclass pickers stop at their limit; class spells are grouped into cantrips and spell levels.
- Consumables: empty items no longer refill by themselves, and Elixir of Health and the Potions of Vitality, Longevity and Invulnerability are used up.
- The side tab bar no longer flickers when the sheet updates.
- The Long Rest prepare-spells window lists spells by level with their icons and a prepared counter, and names the class.
- The Weapon Mastery Long Rest window and 16 other messages showed raw text keys instead of text; a test now checks every key the code uses.
- Names in sheet lists no longer break mid-word, and feature rows use the full width.
- A dropped item is created once; item sheet tabs scroll; subclass features and Fiend and Draconic spells are granted.

## [0.6.1] - 2026-12-10

### Fixed
- Long Features and Actions lists scroll instead of being cut off, on the NPC and character sheets.
- The NPC Roll column showed +0 for creature actions; it shows the stat block attack bonus or save DC again.
- Creature attacks count as attacks for the Frightened condition.

## [0.6.0] - 2026-12-10

### Added
- All 330 creatures carry their full SRD 5.2 stat block: traits, actions, bonus actions, reactions, legendary actions and spellcasting.
- Creature attacks roll with the stat block attack bonus and damage; saving throw actions show their DC; uses and Recharge are tracked.
- A world NPC gets its stat block as items the first time the GM opens its sheet, and its spells are copied from the spell compendium.

### Fixed
- Creature AC showed 10 and Initiative added Dexterity twice; both now match the stat block.

### Changed
- NPC AC is the total shown on the sheet; Dexterity is no longer added on top of it.

## [0.5.3] - 2026-12-10

### Fixed
- NPC portrait Token fallback no longer uses an inline handler, which the page security policy blocked.
- Opening a creature from the compendium no longer floods the console with "Actor not found".
- Deleting an NPC feature that was already removed no longer errors, and the row leaves the sheet at once.

## [0.5.2] - 2026-12-10

### Fixed
- NPC portrait: the Token button shows the token image saved by the portrait editor, and falls back to the art when there is none.
- NPC header: long names are no longer cut off; the rest, XP, proficiency and CR buttons move below the name when it needs the room.
- NPC features and actions can be deleted again (the sheet reported "Item not found").

## [0.5.1] - 2026-12-10

### Fixed
- Creatures and vehicles open from the compendium again; the actor sheets no longer reported "Actor not found".
- NPC portrait: the Token button now shows the actor's token image instead of the art.
- NPC skills can be removed with the × button while the sheet is unlocked.
- Feat icons in the compendium load again (the path was missing the ruleset folder).

## [0.5.0] - 2026-12-10

### Added
- 3D cast effects now get the spell range and the `itemUsed` hook.
- Manifest declares the fantasy theme, the peasant starter outfit and which actor types stay out of character select.

### Fixed
- Chain Mail in the class starting kits now requires Strength 13, as in SRD 5.2.
- Parchment in the class starting kits now costs 1 SP instead of 1 CP.

### Changed
- The rules journal glossary now has all 154 SRD 5.2 glossary terms (was 39), across seven pages A–Z.

## [0.4.1] - 2026-10-28

### Fixed
- NPC sheet: the proficiency field showed up empty and the browser logged "The specified value "+3" cannot be parsed" for NPCs with proficiency 3 or more. The field now receives the plain number.

## [0.4.0] - 2026-10-28

### Added
- Combat actions tab on the character sheet, with weapons, attacks and quick features.
- Spell automation: attack and damage rolls bound to the targeted token, saving throws, and healing spells.
- Ability and AC shields on the sheet header.

### Changed
- Sheet header now carries a banner; the Active Effects integration and the character wizard were reworked.
- Item and actor type helpers (`getItemType` / `getActorType`) are kept and used by the sheets.
- Removed the movement ledger and the core action tests from the actions tab.

### Fixed
- The ruleset failed to load because of two syntax errors (a broken string in `srd5e.mjs` and a duplicated declaration in `scripts/roll-engine.mjs`), so character sheets would not open.
- Compendium entries keep their subtypes and primary types again.
- Transparent AC input, elongated ability shields and dark feature text.

## [0.3.0] - 2026-10-15

### Added
- Native LoomVTT Active Effects integration across Spells and Items (`Loom.effects.create`, `apply`, `openConfig`, `delete`).
- Item Sheet Effects tab (`EFFECTS`) with live buff listing, duration badges, and action buttons (`Add Effect`, `Config`, `Delete`).
- High-resolution illustrated icon artwork catalog (CC0 1.0 Universal) across spells, magic items, weapons, armor, and equipment.
- Arcane circle tier icons (`spell1.webp` - `spell9.webp`) for spell compendiums.
- Automated pack enrichment script (`scripts/enrich-packs.mjs`) for deterministic icon and effect mapping across all 11 SQLite packs.

### Changed
- Replaced flat unstyled monochrome SVGs with themed illustrated icons with backgrounds for all spells and items.
- Upgraded item sheet tab styles with tactical high-contrast gold hover states and subtle glow in both `srd5e.css` and `dark-tactical-sheets.css`.
- Rebuilt all 11 SQLite compendium packs from versioned JSON sources.

### Fixed
- Fixed unclosed container markup in `templates/item-sheet.hbs` that caused the Effects tab content to remain hidden.
- Fixed `pack-sources.mjs` rebuild resilience against locked SQLite handles on Windows.
- Removed third-party non-free assets and updated `LICENSE` with explicit open-source attributions (CC0 1.0, CC-BY 3.0, CC-BY 4.0, MIT).

## [0.2.0] - 2026-10-12

### Added
- Combat initiative hook: the system answers `combatInitiative` with the sheet's initiative bonus, and reports Advantage or Disadvantage by condition and health to the host.
- Wizard Scholar fallback help when the character lacks proficiency in the academic skills, plus a localized message when a spell category choice limit is reached (en and pt-BR).
- Build scripts for the stylesheets (`npm run css`, `npm run css:watch`) using Less and Gulp, with new modular Less sources under `styles/less/`.
- Helper modules for active effects, side tabs, and tooltips, and a CSS comparison script.

### Changed
- Character, NPC, group, and vehicle sheets reworked; the level-up wizard and class-feature grant flow updated; rest, roll engine, and prepare-data adjusted to match.
- Stylesheets (`srd5e.css`, `dark-tactical-sheets.css`) and the matching templates (character, NPC, group, level-up wizard) restructured.
- SRD compendium packs (races, magic items, monsters, vehicles) rebuilt from their versioned sources; contents unchanged.
- `.gitignore` now ignores `node_modules`.

### Fixed
- Pack verification now passes: compiled SQLite compendiums match their versioned sources.
- Progression and prepare-data migration tests extended to cover the updated flows.
