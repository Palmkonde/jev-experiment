"""Does the order of the foods change the scores? The 20 foods of one search, listed in reverse and back again, with the
scores that OpenThai-SystemOne and Jev gave them, then the averages over the 25 searches of the main comparison (negation left out). Every score is measured.

Render: manimgx render figures/order-effect.py -o figures/order-effect.mp4
"""

import json
from pathlib import Path

import manimgx as m

m.config.background_color = "#ffffff"

INK = "#1a2233"
MUTED = "#55606e"
AMBER = "#b45309"
# The models' colours in doc-charts.js.
JEV, D1, SYSTEMONE = "#2f6fde", "#be185d", "#22b492"

QUERY = "ก๋วยเตี๋ยว"
DRINK = "น้ำเก๊กฮวย"
saved = json.loads((Path(__file__).parent / "../intent-search/bge-m3-vs-jev/systemone-base.json").read_text(encoding="utf-8"))
first, again = [run["relatedness"] for run in saved["top20Runs"][QUERY][:2]]
reverse = saved["top20Reversed"][QUERY]["relatedness"]
FOODS = list(first)
# Per food in FOODS' order: its scores in the original order, reversed, and the original order again.
SYSTEMONE_SCORES = [(first[f], reverse[f], again[f]) for f in FOODS]
jev = json.loads((Path(__file__).parent / "../intent-search/bge-m3-vs-jev/jev-order.json").read_text(encoding="utf-8"))["queries"][QUERY]
JEV_SCORES = [tuple(jev[run]["relatedness"][f] for run in ("original", "reversed", "again")) for f in FOODS]
assert len(FOODS) == 20
# Over the 25 searches without negation, 500 scores: model, colour, average change in the same order, average change reversed, share that crossed 0.5 reversed,
# runs in the original order. Each model had 1 run reversed.
AVERAGES = [
    ("Jev", JEV, 0.010, 0.011, "1%", 2),
    ("d1-2B", D1, 0, 0.112, "17%", 3),
    ("OpenThai-SystemOne", SYSTEMONE, 0, 0.206, "28%", 3),
]

ROW_TOP, ROW_STEP = 1.75, 0.262
NAME_X, BAR_WIDTH = -6.3, 3.2
PANELS = [("OpenThai-SystemOne", SYSTEMONE, SYSTEMONE_SCORES, -1.9), ("Jev", JEV, JEV_SCORES, 2.9)]


def label(text, size=24, color=INK, bold=False):
    return m.Text(text, font="Noto Sans", font_size=size, color=color, weight="BOLD" if bold else "NORMAL")


def left_at(mob, x, y):
    return mob.move_to([x + mob.width / 2, y, 0])


def on_row(text, x, y, **style):
    """The text with its letters on the row's line: Thai marks above and below must not move it. Placed by a first ก, then removed."""
    mob = label("ก" + text, **style)
    mob.shift([x - mob[1:].get_left()[0], y - mob[0].get_center()[1], 0])
    return m.VGroup(*mob[1:])


def row_y(place):
    return ROW_TOP - place * ROW_STEP


class OrderEffect(m.Scene):
    def construct(self) -> None:
        self.question()
        self.one_search()
        self.all_searches()

    def question(self):
        title = label("Does the order of the foods change the scores?", 40, bold=True)
        idea = label("A model should score the food, not its place in the list.", 28, MUTED)
        test = label("Our test: send the same 20 foods again, in reverse order.", 28, MUTED)
        text = m.VGroup(title, idea, test).arrange(m.DOWN, buff=0.45)
        self.play(m.FadeIn(title))
        self.play(m.FadeIn(idea))
        self.wait(1.5)
        self.play(m.FadeIn(test))
        self.wait(2.5)
        self.play(m.FadeOut(text))

    def one_search(self):
        title = label(f"Search: {QUERY} (noodles)", 32, bold=True).move_to([0, 3.55, 0])
        step = label("1. Original order", 26, MUTED).move_to([0, 2.95, 0])
        places = m.VGroup(*[label(str(i + 1), 16, MUTED).move_to([-6.6, row_y(i), 0]) for i in range(20)])
        band = m.Rectangle(width=13.6, height=ROW_STEP, fill_color="#fde68a", fill_opacity=0.7, stroke_width=0)
        drink = next(i for i, f in enumerate(FOODS) if f.startswith(DRINK))
        band.move_to([0, row_y(drink), 0])
        # A food's tags, the last brackets, are left out.
        shown = [f.rsplit(" (", 1)[0] for f in FOODS]
        names = [on_row(n + (" = a drink" if i == drink else ""), NAME_X, row_y(i), size=18, bold=i == drink) for i, n in enumerate(shown)]

        def score(panel, food, run, place):
            _, color, scores, x = PANELS[panel]
            p = scores[food][run]
            bar = m.Rectangle(width=p * BAR_WIDTH, height=0.17, fill_color=color, fill_opacity=1, stroke_width=0)
            value = label(f"{p:.2f}", 17, bold=food == drink)
            return m.VGroup(left_at(bar, x, row_y(place)), left_at(value, x + BAR_WIDTH + 0.15, row_y(place)))

        frame = m.VGroup()
        for name, color, _, x in PANELS:
            half = x + BAR_WIDTH / 2
            frame.add(left_at(label(name, 22, color, bold=True), x, 2.4))
            frame.add(m.DashedLine([half, 1.95, 0], [half, row_y(19) - 0.15, 0], color="#98a1ab", stroke_width=2))
            frame.add(label("0.5", 16, MUTED).move_to([half, 2.07, 0]))
        axis = label("Bar = the model's probability that the food matches the search", 18, MUTED).move_to([0, -3.7, 0])
        rows = [[score(p, i, 0, i) for p in (0, 1)] for i in range(20)]

        self.play(m.FadeIn(title), m.FadeIn(step))
        self.play(m.FadeIn(places), m.LaggedStart(*[m.FadeIn(n) for n in names], lag_ratio=0.05))
        self.play(m.FadeIn(frame), m.FadeIn(axis), *[m.FadeIn(s) for row in rows for s in row])
        self.play(m.FadeIn(band.set_z_index(-1)))
        self.wait(3)

        def say(text, color=MUTED):
            return m.Transform(step, label(text, 26, color).move_to(step))

        def reorder(places_from, places_of):
            moves = []
            for i in range(20):
                for mob in (names[i], *rows[i], *([band] if i == drink else [])):
                    moves.append(mob.animate.shift(m.UP * (row_y(places_of(i)) - row_y(places_from(i)))))
            self.play(*moves, run_time=2.5)

        def answer(run, places_of):
            self.play(*[m.Transform(rows[i][p], score(p, i, run, places_of(i))) for i in range(20) for p in (0, 1)], run_time=2)

        def original(i):
            return i

        def backwards(i):
            return 19 - i

        self.play(say("2. Reverse the list. If order did not matter, every bar would stay the same length."))
        self.wait(1.5)
        reorder(original, backwards)
        self.wait(1)
        self.play(say("The real scores for the reversed list: the drink goes from 0.22 to 0.95. Jev: 0.08 to 0.09.", AMBER))
        self.wait(0.5)
        answer(1, backwards)
        self.wait(4.5)
        self.play(say("3. Original order again: OpenThai-SystemOne gives exactly its first scores."))
        reorder(backwards, original)
        answer(2, original)
        self.wait(4)
        self.play(*[m.FadeOut(mob) for mob in [title, step, places, band, frame, axis, *names, *[s for row in rows for s in row]]])

    def all_searches(self):
        title = label("25 searches: how far did a score move, on average?", 32, bold=True).move_to([0, 3.4, 0])
        self.play(m.FadeIn(title))
        x, scale = -1.9, 22
        head = label("Crossed 0.5 when reversed", 18, MUTED).move_to([5.2, 2.55, 0])
        self.play(m.FadeIn(head))
        for i, (name, color, same, reversed_, crossed, runs) in enumerate(AVERAGES):
            y = 1.75 - i * 1.45
            who = label(name, 22, color, bold=True)
            who.move_to([x - 0.9 - who.width / 2 - 0.75, y + 0.18, 0])
            ran = label(f"{runs} runs original, 1 reversed", 17, MUTED)
            ran.move_to([x - 1.65 - ran.width / 2, y - 0.22, 0])
            lines = m.VGroup()
            for dy, what, change, opacity in ((0.25, "same order", same, 0.4), (-0.25, "reversed", reversed_, 1)):
                tag = label(what, 19, MUTED)
                bar = m.Rectangle(width=max(change * scale, 0.02), height=0.36, fill_color=color, fill_opacity=opacity, stroke_width=0)
                left_at(bar, x, y + dy)
                value = label(f"{change:.2f}" if change else "0", 20, bold=dy < 0).next_to(bar, m.RIGHT, buff=0.12)
                lines.add(tag.move_to([x - 0.15 - tag.width / 2, y + dy, 0]), bar, value)
            share = label(crossed, 34, color, bold=True).move_to([5.2, y, 0])
            self.play(m.FadeIn(who), m.FadeIn(ran), m.FadeIn(lines), m.FadeIn(share))
            self.wait(0.8)
        end = label("Order changes the scores of d1-2B and OpenThai-SystemOne. For Jev, it made no clear difference.", 21, bold=True)
        limit = label("1 run = 25 searches, 20 foods each. Only one other order tested: the full reverse. The test does not show why order matters.", 17, MUTED)
        self.play(m.FadeIn(end.move_to([0, -2.85, 0])), m.FadeIn(limit.move_to([0, -3.45, 0])))
        self.wait(6)
