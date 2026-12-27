# Primary 3D Architectural Modeling Rule — Parametric Metric CAD Engine

Whenever auditing, transferring, or modifying architectural or interior floor plans (basement, ground floor, 1st floor, attic, vestibule, stairs) in this 3D Digital Twin project:

1. **ALWAYS read and follow the `parametric-metric-cad` skill** (`~/.gemini/config/skills/parametric-metric-cad/SKILL.md`) as the primary design & verification workflow.
2. **Single Source of Truth:** Never scatter hardcoded room/furniture coordinates across builders. Define metric dimension chains in `src/data/interior<Floor>PlanSpec.js` anchored to `src/data/houseSpec.js`, and verify 0.0 mm CAD compliance + 0 AABB overlaps via `JavaScriptCore` (`jsc`) before committing.
3. **Self-Improvement Loop:** Whenever any geometric, alignment, door-swing, window-sill (`hp`), or rendering bug is found, immediately add a concise preventive rule to Section 3 (`Self-Improvement Log`) of `~/.gemini/config/skills/parametric-metric-cad/SKILL.md`.
