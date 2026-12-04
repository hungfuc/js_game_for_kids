# Game 15: Robot Arena

Open `index.html` to choose a version. Each game is a complete HTML file and also opens directly, without a server, packages, or internet connection.

| Version | Players | Controls | Goal |
| --- | --- | --- | --- |
| `two-player.html` | Two people on one keyboard | P1: WASD / F shoot / G transform. P2: arrows / K shoot / L transform. | Both start with 3 HP. Defeat the other player. |
| `one-player.html` | One person against three computer robots | WASD / F shoot / G transform. | You have 5 HP; each opponent has 2 HP. Defeat all three. |

Choose **Start round** before playing. Movement aims the next shot. Hold the fire key to keep trying to shoot; each robot has at most one active shot and must wait out its cooldown. Press the transform key once to switch between robot and faster rover forms. Both forms can shoot. Team colors remain the same.

The computer robots move toward your row, keep some distance, aim, and fire. They stay in robot form and cannot damage their teammates. Only energy shots cause damage. Robots pass over decorative landmarks and one another; the arena edges keep them inside.

**Pause** freezes the round; **Resume** continues it. Switching away pauses automatically. **Restart** restores positions, health, forms, and empty shots, then waits for Start round. A simultaneous final hit is a draw.

The matching lesson is `Quarto_Doc/chapters/15-robot-explorer.qmd`. It includes both complete games and follows Read → Code → Exercise. After editing these pages, run `python3 Quarto_Doc/scripts/sync-robot-arena.py` from the repository root to refresh the published copies in `Quarto_Doc/games/robot-arena/`. Keep the chapter's complete examples in sync as well.
