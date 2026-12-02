# Rumor Rail - GameDistribution listing copy

Title: **Rumor Rail** (10 chars). Category: Dress-up. Sub Type: Javascript.
Game ID: PLACEHOLDER (no portal entry yet; substitute the real HEX Game ID
from the portal Upload tab and rebuild before upload).

## Description (limit 500 chars)
Rumor Rail is a rainy Moroccan market dress-up game. You are a tailor at
your stall, and the market rumor tells you the look each client wants.
Dress the client from the rumor before it rots in the rain, and before
the rival tailor across the lane copies your outfit and steals the
client. Match color and style in all five slots, then deliver the look.

## Instructions (limit 500 chars)
Tap a garment to dress the client, tap it again to take it off. Match
the rumor card: every slot needs the right color and the right style.
Clues rot in the rain, so work fast or tap ASK AGAIN to refresh them.
The rival copy meter grows while you wait; at 100 the client is stolen.
Deliver when the look is ready. P pauses, M mutes, A runs the autoplay
bot.

## Long description (reference only)
Rumor Rail is a dress-up game set in a rainy market in Morocco. You are
a tailor at your stall; across the lane, a rival tailor watches your
every stitch. Clients arrive wanting a look, and the market rumor tells
you what it is: five clues, one for each slot, hat, top, bottoms, shoes
and bag, each naming a color and a style.

The rumor rots while you wait. Every few seconds in the rain, one clue
goes stale: its color flips to a wrong one and a rain stain marks it.
The true look never changes, only what the rumor says about it. Work
fast, trust the fresh clues, or tap ASK AGAIN to hear the rumor anew;
asking costs you time, because the rival copy meter climbs while you
dither, and at 100 the rival finishes the copy and steals your client.

Each level shows three garments per slot: exactly one matches the true
color and style, the others are half right. Score up to 500 for the
outfit plus a speed bonus for delivering while the rival meter is low.
Twelve markets ramp up from Spice Lane to the Grand Bazaar, with faster
rot, a faster rival and fewer asks, each with its own mission: beat a
score target, deliver before any clue rots, or win without asking again.
Earn up to three stars per market, save your progress, then keep serving
clients in endless mode, where three stolen or failed clients end the run.

All art is hand drawn in code and all sound is synthesized, with original
music and effects. Mouse, touch and keyboard controls, and a gentle first
market that teaches the rumor rules before the rain gets heavy.

## Tags (all 5 verified to exist in the GD portal tag picker)
arcade, logic, thinking, relaxing, matching

## Activation values
- Language: English
- Age Group: all five (Kids 0-12, Teens 13-17, Young Adults 18-25, Adults 26-54, Seniors 55+)
- Intended Target Audience: Male + Female
- Version Name: 1.0.0
- Change Log: Initial release of Rumor Rail with 12 markets, rotting rumor clues, rival copy meter, missions, and endless mode.

## Antialgorithm rationale
The default pick was a princess-doll / theme-match dress-up ("Fashion
Show" / "Dress Up Studio": pick clothes to match a theme). Also rejected:
another memory-rebuild dress-up (Second Glance did that) and another
fighting-dress-codes dress-up (Pigeon Post did that). The move kept the
rainy Moroccan market, two rival tailors, the rumor, and the water tank /
rain barrel, and dropped theme-matching and memory: the game is COPYING
a look from a rumor that ROTS. The rumor tells you the look the client
wants but gets worse when you wait (clues rot one by one), and the rival
tailor copies your outfit while you dither. The seed's constraint (it
gets worse when you wait) IS the game, so the rotting rumor, not a theme,
is the mechanic.

## Pack contents (dist/gd-upload/)
- `Rumor Rail-gd-upload.zip` (3,615,593 bytes, index.html at root, testzip clean)
- 5 thumbnails from real gameplay screenshots (512x384, 512x512,
  200x120, 1280x720, 1280x550; bold outlined "RUMOR RAIL" on the main
  sizes, no text or buttons on 200x120 and 1280x550)
- description.txt / description-long.txt /
  instructions.txt / tags.txt / activation.txt
- Zero em-dashes in all listing copy.
