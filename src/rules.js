// Every number and switch that shapes how the game plays lives here.
// "manual"  = stated in the original game's official manual.
// "guess"   = our own choice, because the manual does not say. Easy to change.
export const RULES = {
  tickMs: 130,            // guess: length of one step of the mine
  lives: 3,               // guess: number of lives (the manual says lives exist)
  heroFalls: false,       // manual: the hero flies freely in normal levels
  exitDoor: true,         // guess: a door opens after the last gem (false = win at once)
  rollOffWalls: true,     // manual: stones and gems slide off walls and off each other,
                          //         but not when they rest on the ground
  // The action button plus a direction pushes a stone at once if the cell behind it is
  // free (asked for by fawaz). While a fireball is carried, it lights the stone instead (manual).
  pushTicks: 2,           // guess: steps of walking into a stone before it moves
  ghostTicks: 2,          // guess: steps per ghost move
  ghostFollowsWall: true, // guess: ghosts keep a wall on their left (false = back and forth)
  boomTicks: 4,           // guess: how long an explosion burns
  clockSeconds: 30,       // guess: value of the extra-time bonus
  points: { gem: 10, ghost: 50, second: 1 }, // guess
};
