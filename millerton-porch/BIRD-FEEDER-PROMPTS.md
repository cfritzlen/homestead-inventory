# Bird feeder: prompts for the paintings

Written 2026-12-21. These are for ChatGPT's image generation, in the same form as the earlier porch prompts (`porch-prompts.md`).

## How to use this

1. Start one ChatGPT conversation and attach `porch-art/cardinal-perched.png` and `porch-art/juncos-strip.png`, so the new birds match the ones already on the porch. Say: "Match the painting style, light and level of detail of these two."
2. Paste one prompt at a time. Each makes one image.
3. Save each image with the file name given above its prompt, into `millerton-porch/porch-art/`.
4. If a bird comes back with the wrong markings, say which marking is wrong and ask for the same sheet again. The markings are listed in each prompt because that is where image generators slip.

There are 13 images: the feeder twice (plain and with snow) and 11 birds. If you want to try it before making all of them, the feeder and the first three birds are enough for me to build and show you the whole thing working.

## What each bird sheet is

Every bird is one image holding four poses of the same bird in a 2 by 2 grid, like the junco sheet:

| Cell | Pose |
|---|---|
| top left | perched, alert |
| top right | perched, head turned toward us |
| bottom left | leaning down to take a seed |
| bottom right | fluffed up and settled |

The program shows one pose at a time and changes it now and then, so the bird seems alive without moving much. That keeps the picture frame cool.

Rules kept from the porch: daylight only (the program makes night itself, and the feeder is empty at night), no text, nothing holiday-themed.

---

## The feeder

### `feeder.png`

Detailed realistic softly painted traditional storybook gouache and colored pencil, gentle even daylight. Clean transparent PNG. No background ground shadows text labels borders lines or cropping. One single isolated cutout, portrait. A small weathered cedar hopper bird feeder with a little pitched shingle roof, clear side panels showing black sunflower seed inside, a wooden seed tray around the base with a short round wooden perch sticking out to the left and another to the right. It hangs from a short length of antique brass chain with a brass hook at the top, chain fully visible. Seen straight on from the front, slightly from below. Warm wood tones matching a rustic timber porch. Nothing perched on it. Generous empty margin all round.

### `feeder-snow.png`

Exactly the same feeder, same size, same position, same chain, as the previous image. The only change: a soft rounded cap of fresh snow lying on the roof and a little snow along the edges of the seed tray. Clean transparent PNG, nothing else changed.

---

## The birds

Paste this opening before each bird's own lines (it is the same every time):

> Detailed realistic softly painted traditional storybook gouache and colored pencil, gentle even daylight. Clean transparent PNG. Invisible equal grid cells with generous margins. No background ground shadows text labels borders lines or cropping. 2x2 animation contact sheet with exactly four cells. Each cell shows the same single small bird in side profile facing left, feet gripping as if on a thin round perch, but no perch drawn. Same scale and aligned feet in every cell, full bird with complete tail and feet. A little storybook charm: slightly larger warm eye, soft rounded shape, but correct real markings. Successive poses: top left standing alert; top right same stance with head turned toward the viewer; bottom left leaning forward and down to take a seed; bottom right fluffed up round and settled. The bird is:

### `bird-chickadee.png`

a black-capped chickadee: black cap and black bib, bright white cheeks, soft grey back, buff sides, small short black beak.

### `bird-titmouse.png`

a tufted titmouse: soft grey with a pointed grey crest, large black eye, small black patch just above the beak, white underside with a peach wash on the flanks.

### `bird-nuthatch.png`

a white-breasted nuthatch: blue-grey back, black cap and nape, clean white face and breast, long thin slightly upturned beak, short tail. In the top left cell only, pose it clinging head-downward, as nuthatches do.

### `bird-downy.png`

a male downy woodpecker: black and white checkered wings, white back stripe, white underside, black and white striped face, a small red patch on the back of the head, short straight beak.

### `bird-bluejay.png`

a blue jay: blue crest, blue back, wings and tail barred with black and white, white face and underside, black necklace across the throat. Noticeably larger than a sparrow.

### `bird-goldfinch.png`

a male American goldfinch in summer plumage: bright lemon yellow body, black cap on the forehead, black wings with white bars, short pink-orange conical beak.

### `bird-housefinch.png`

a male house finch: rosy red head, throat and upper breast, brown streaked back and wings, pale underside with brown streaks on the flanks, short thick beak.

### `bird-redbellied.png`

a male red-bellied woodpecker: red cap running from the beak over the crown to the nape, pale buff-grey face and underside, back and wings finely barred black and white, long straight beak. Larger than a sparrow.

### `bird-grosbeak.png`

a male rose-breasted grosbeak: black head and back, bright rose-red triangle on the breast, white underside, black wings with white patches, large pale thick beak.

### `bird-whitethroat.png`

a white-throated sparrow: crisp white throat patch, black and white striped crown, a small yellow spot between the eye and the beak, grey breast, warm brown streaked back.

### `bird-bluebird.png`

a male eastern bluebird: vivid blue head, back, wings and tail, warm rusty orange throat and breast, white belly, thin dark beak.

---

## The Santa (for the Christmas music)

He is not a bird, but he is painted the same way and goes in the same folder. She taps him to start the music and taps him again to stop it. Two images, so he can look different while the music plays.

### `santa.png`

Detailed realistic softly painted traditional storybook gouache and colored pencil, gentle even daylight. Clean transparent PNG. No background ground shadows text labels borders lines or cropping. One single isolated cutout, portrait. A small old-fashioned hand-carved and hand-painted wooden Santa Claus figure, the kind kept on a shelf, about as tall as a lantern. Round and friendly, long white beard, rosy cheeks, kind eyes, deep red coat and hat with cream fur trim, black boots, a small brown sack over one shoulder. Standing still, facing the viewer, hands at rest. Slightly worn paint as if loved for many years. Full figure including boots, standing on a small flat wooden base. Generous empty margin all round.

### `santa-singing.png`

Exactly the same wooden Santa figure, same size, same position, same base, as the previous image. The only changes: his mouth is open in song, his eyes are happily closed, and one mittened hand is raised as if conducting. Clean transparent PNG, nothing else changed.

---

## When each bird would visit

This is my plan for the daily pick; say if you want it changed. All of these really come to feeders around Millerton.

| Bird | Months |
|---|---|
| Chickadee, titmouse, nuthatch, downy woodpecker, blue jay, house finch, red-bellied woodpecker | all year |
| White-throated sparrow | October to April |
| Bluebird | March to October |
| Goldfinch (in yellow) | April to September |
| Rose-breasted grosbeak | May to September |

One bird is chosen for the day from those in season, a different one from the day before, and its name is shown in small type by the feeder. It comes and goes through the day like a real bird. At night, in rain and in storms the feeder hangs empty. The juncos keep their place on the rail, and the cardinal stays the messenger, so neither is on this list.

## What I do once the paintings are in `porch-art/`

1. Cut each sheet into its four poses and make the day and night versions, with the same script that made the other animals (`porch/art/build-art.py`).
2. Hang the feeder on the porch itself, not over the view. I will pick the spot once I can see the painting against the scene, and show you before settling it.
3. Add the daily bird, its name, and the comings and goings.
