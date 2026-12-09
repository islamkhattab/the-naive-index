
## Operator and hub decisions, review round 1 (2026-12-09)
- **Never-read signal** (operator): left out. Score `null`, not in the counts, the index rescales the remaining weights. No scored value at all fails the build. Spec FR-003 and PRD §6 amended. This replaces the earlier "throw on a never-read human signal" path: the board builds, and the tile shows "not read yet".
- **Overrides** (operator): an override is a hand-entered value in place of the source reading, scored through the normal bands or rules. Status and Improving follow from it. Not allowed on human-read signals. `OverridesConfig.signals` is now `{ value, inputs?, display, setAt, expiresAt, note? }`. CR5-override is answered by this: no special case.
- **SF6** (hub): `HumanReadings` now rejects a reading whose `signal` differs from its slot. Done on mvp.
- **SF7** (hub): enforce in `buildBoard`, not the schema (the schema can't see the signal config): for a bands signal whose reading carries `inputs`, the scored input must equal `value`, else throw.
