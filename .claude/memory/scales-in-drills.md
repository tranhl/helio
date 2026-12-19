---
name: scales-in-drills
description: Drills plays scale boxes beside the spider walk, built to the design the user approved (G2); which parts were the user's calls, which were mine, and the rules old saved data depends on
metadata:
  type: project
---

Drills plays a scale box as well as the spider walk, built on 2026-12-14 to the design the user approved the day before ("G2 looks good. Let's get this built."). The boards are on the design canvas titled "Helio: scales in Drills"; find it with the artifacts tools. `docs/guide.md` describes the page.

The user's calls, on 2026-12-13 unless dated:

- The scale is a second exercise beside the spider walk.
- Nothing in Drills is locked behind lesson progress. Every box is open. My reading: this covers the key too, and a box points to its lesson with a link instead of a lock.
- The layout follows the Chords page: a panel for the spider walk and one for the scale in the right column, and the tempo ladder under the stage in a panel of its own.
- What both exercises share sits in a card of its own, outside the ladder's panel.
- There is no exercise switch. Selecting a spider walk pattern or a scale switches by itself; the user called a separate toggle less elegant.
- The scale's stage looks the same as the spider walk's and shares its parts (`WalkNeck`): no note strip. It had no finger names either until 2026-12-18, when the user asked for them; see [[drills-finger-names]]. From 2026-12-15 both stages have the run as tab and a map as well, the scale's at the user's request ("Also add the tab view to the scales as well"); see [[drills-tab-strip]].
- Preview is one button in the stage, at its bottom right in line with Start, for whatever is on the stage. The user asked for that on 2026-12-14, after G2 was built with a Preview at the foot of each panel, and left the desktop placement to me: Start stays in the middle there. On a phone held upright Start takes the rest of the line, and with the phone on its side Preview sits at the foot of the column under Start. Those two are mine.

- A box's number stays its fingering, the same in every key. On 2026-12-15 the user read C major's boxes as out of order ("Box 1 starts on fret 7 while box 5 starts on fret 5... the boxes should move up the fret"). Told that a number names a fingering, slid to the key's root and played an octave lower when it would start past fret 12, they chose to keep the numbers and have the Scale panel list a key's boxes lowest first, each with its frets. Numbering the boxes up the neck in each key was the other choice put to them and not taken: it would break the Any key lesson's rule that box 1 has the root under the middle finger on the low E string, and change what saved ladders and runs in nine keys point at.
- In the Scale panel the key comes first and the box second ("Make the key selector first, the box second", 2026-12-16).
- In both panels a control's label sits over it, not beside it. The user marked the scale's Key and the walk's Index finger on, on 2026-12-16: "Instead of side by side, have the label sitting above." The editor's Order was the third row laid out that way; moving it too was mine.
- The scale's Pattern is a list, beside Key ("Use a dropdown instead, move it next to the key dropdown", 2026-12-16). Under 146 px each they come one under the other, which is mine: on a 320 px phone "Up and back" would be cut short side by side.

Mine, approved only as part of G2 as a whole, so open to change:

- Shared means Notes to a click and Tempo, and each exercise remembers its own values.
- How a box's frets are shown: under its number as a range (2–6), with "frets, lowest first" beside the Box label, and "Box 4, frets 2 to 6" as the button's name. The range under the number is `note` on a `Segmented` option.
- Pressing anything in a panel counts as selecting, the pick it already has included; the idle panel shows its picks outlined so that reads as doing something. The playing panel says "On the stage".
- A scale's square shows the note's number in the scale. The user took C major box 1's first square, a 7, for a finger ("I don't even have 7 fingers!", 2026-12-17), then asked for both. The square kept its number and the fingers went under the neck: [[drills-finger-names]].
- A ladder per box, pattern, key and note value, as the walk has one per fret.
- The Today badge marks every scale ladder Today can climb (G major, a learned box, in eighths, or in triplets for threes since 2026-12-19: see [[scale-groups-on-the-click]]), not only today's.

**Why:** the user said they were "not a fan of it being locked behind lesson progress", and steered each round of the design towards the Chords page's structure and fewer controls.

**How to apply:**

- Saved data from before must keep reading back. A scale in G major in eighths keeps the ladder key `scale:<box>:<pattern>`, which Today shares for every pattern but threes. Picks saved flat are the spider walk's. A history record with no `kind` is a spider walk.
- Only a spider walk played in Drills can finish Today's Drills block (`today.walked()`); a scale run there must not.
- Don't gate a scale option on lessons, and don't add an exercise switch.
- Don't renumber boxes by where they lie in a key. Where a box's place matters to the reader, show its frets (`boxesIn` in `src/learn/scale/scale.ts` gives a key's boxes up the neck). Only G, A♭ and F♯ run 1 to 5.
- A reader new to keys takes the wrap for a bug. When a scale screen shows boxes in a key other than G, say where each one sits.
