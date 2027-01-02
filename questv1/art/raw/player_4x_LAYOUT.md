# Player sprite layout (4x art)

- File: `player_4x.png`
- Cell size: **128 × 128 px** (4× the original 32 × 32 logical cell)
- Sheet size: **768 × 1152 px** (6 columns × 9 rows)
- Format: PNG, RGBA with transparent background
- Facing direction: right
- Anchor: feet aligned to the bottom of each cell
- Unused cells in shorter rows are transparent.
- Filtering: nearest-neighbour; do not smooth or resample.

Rows (zero-based; frames advance left to right):
| Row | Animation | Frames |
|---:|---|---:|
| 0 | Idle | 4 |
| 1 | Run | 6 |
| 2 | Jump / rise | 2 |
| 3 | Fall | 2 |
| 4 | Attack 1 / sword | 4 |
| 5 | Attack 2 / purple spell | 4 |
| 6 | Block | 2 |
| 7 | Hit reaction | 2 |
| 8 | Death | 4 |

Source: extracted from the original player concept sheet supplied/generated in this conversation. The sheet has been separated into cells and the checkerboard preview background removed. Inspect frame edges and timing in-engine before final animation tuning.
