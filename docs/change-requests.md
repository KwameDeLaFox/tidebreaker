# How to Request TIDEBREAKER Changes

The best method is a short, structured request for each change. State where the change applies, what happens now, what you want, what must stay the same, and how we will judge the result. This works for visual changes, mechanics changes, and bug reports.

## Copyable template

```md
## Change: [short name]
Type: Visual / Mechanics / Audio / Bug / New feature
Where: [screen, zone, element, state]
Priority: Now / Next / Later
Now: [what happens today]
Want: [what should happen instead]
Details: [numbers, colors, size, timing, animation, sound]
Keep: [what must not change]
Reference: [screenshot, image, or "none"]
Done when: [the visible result or test]
```

Skip a line when it does not apply. One clear change per block works best.

## Example: visual change

```md
## Change: Wider side spray
Type: Visual
Where: Race screen, player boat wake, all zones
Priority: Now
Now: The side spray is a thin white foam pattern under the boat.
Want: Make the side plumes 30% wider. Add a deep teal shadow layer under the foam and sparse cyan droplets above it.
Details: Animate the droplets at 12 frames per second. Keep the current white foam color.
Keep: Boat size, boat position, and 60 FPS.
Reference: First screenshot, wake around the hull.
Done when: The wake looks deeper, and the boat stays easy to see at full speed.
```

## Example: mechanics change

```md
## Change: Softer barrel hits
Type: Mechanics
Where: Race screen, barrel collision, all zones
Priority: Next
Now: A barrel hit removes 40% of current speed and shakes the screen.
Want: A hit removes 25% of current speed and pushes the boat toward the barrel side for 0.4 seconds. Keep the explosion and screen shake.
Details: Add a red flash on the speedometer. A barrel still hits only once.
Keep: The rival time at 1:41.86 and the 12 barrel positions.
Reference: None.
Done when: A hit slows the boat, but the player can recover without touching a bank.
```

## Use stable names

Use these names in every request so we refer to the same part of the game:

- **Screens:** title screen, countdown, race screen, pause screen, result screen.
- **HUD:** timer, gate counter, opponent panel, minimap, speedometer.
- **World:** player boat, ghost boat, gold gate, barrel, bank, wake, side spray, thruster flame.
- **Zones:** Old Harbor, Dock Lane, Dome Sprint.

Give a location with the zone and the nearest gate. Example: “Dock Lane, after Gate 4.” For a rare state, add the condition. Example: “during boost” or “after a missed gate.”

## How to describe visual changes

- Attach a screenshot with a circle or arrow. A marked image removes much guesswork.
- Say what to borrow from a reference image: palette, light, shape, layout, or motion.
- Give one or two target colors, sizes, or counts. Replace “wider” with “30% wider”.
- State if the art must stay original. Use reference images for direction, not exact copied pixels.
- Name the state: idle, steering, boosting, hit, paused, or finished.

## How to describe mechanics changes

- Describe the trigger, the rule, the numbers, the feedback, and the failure case.
- Use units. Write “2 seconds”, “25% speed loss”, or “0.6 seconds”.
- Say if the rival time stays at `1:41.86`. Speed, boost, gate, and penalty changes can change the race balance.
- Say if the controls, HUD, sounds, or tests must change with the rule.
- For bugs, give the steps, expected result, actual result, screenshot, and browser. Do a hard reload first with `Cmd+Shift+R`.

## Keep requests small

Send 1 to 5 related changes per round. Split a new track, a new game mode, or an AI rival into its own request. Mark each item `Now`, `Next`, or `Later`. If you have many ideas, send a numbered backlog first. I can divide it into phases and confirm the scope before edits.

## Avoid vague wording

- Vague: “Make the water more alive.”
  Better: “Add slow ripple lines and one bright glint each second in Old Harbor.”
- Vague: “The boat feels slow.”
  Better: “Raise acceleration from 28 to 34 MPH per second. Keep top speed at 155 MPH and the rival at 1:41.86.”
