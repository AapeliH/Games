# UI and Controller Specification

## 1. Display
- Landscape 16:9.
- Controller-first.
- Classic 2D fantasy presentation.
- HUD should remain compact and leave the play area visible.

## 2. Controller mapping
| Controller | Action |
|---|---|
| Left stick / D-pad | Movement |
| A / Cross | Jump |
| X / Square | Attack 1 |
| Y / Triangle | Attack 2 |
| B / Circle | Block |
| LB / L1 | Use selected quick item |
| LT / L2 | Previous quick item |
| RT / R2 | Next quick item |
| Start / Options | Pause/menu |
| Select / Share | Character/inventory — proposed, not confirmed |

## 3. HUD layout
The bottom HUD uses a single horizontal row to save vertical space:
- Health bar on the left.
- Four quick-item slots in the center.
- Mana bar on the right.
- Health and mana bars are level/aligned with the item slots.
- Health fill grows from the outer left edge inward toward the item slots.
- Mana fill grows from the outer right edge inward toward the item slots.
- When a resource decreases, its fill retracts from the center toward its outer edge.

The bars should be horizontal bars, not orbs. The four central quick-item slots show item icons and quantities.

## 4. Quick items
- Four quick-use slots are planned.
- LB uses the currently selected slot.
- LT and RT cycle through the slots.
- Items are assigned from inventory.
- Show quantity.
- Empty slots are inactive.
- Exact assignment interaction and whether cycling wraps around remain open.

## 5. Feedback
Provide clear feedback for:
- damage taken and health loss
- mana loss and insufficient mana
- attack cooldown/unavailability
- item use and empty quick-item slots
- blocking and successful/failed interactions

Specific visual effects (screen flash, bar pulse, warning animation) are optional polish and are not confirmed requirements.
