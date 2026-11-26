"""Animated version of when-to-use-jev-pipeline.svg, walked through with an example
support email. All probabilities are illustrative, not measured.

Render: manimgx render figures/when-to-use-jev-pipeline.py
"""

import manimgx as m

m.config.background_color = "#ffffff"

INK = "#1f2937"
MUTED = "#4b5563"
ARROW = "#374151"
GREEN = "#15803d"
AMBER = "#b45309"
RED = "#b91c1c"
GREY = ("#f3f4f6", "#6b7280")
JEV = ("#dbeafe", "#2563eb")
LLM = ("#ede9fe", "#7c3aed")
BOX_Y = 0.6


def label(text, size=24, color=INK, bold=False, mono=False):
    kw = {"weight": "BOLD"} if bold else {}
    kw["font"] = "DejaVu Sans Mono" if mono else "Noto Sans"
    return m.Text(text, font_size=size, color=color, **kw)


def box(x, colors, title, title_color, lines, mono_line=None):
    fill, stroke = colors
    rect = m.RoundedRectangle(
        corner_radius=0.15, width=1.8, height=2.0,
        fill_color=fill, fill_opacity=1, stroke_color=stroke, stroke_width=3,
    ).move_to([x, BOX_Y, 0])
    parts = [label(title, 22, title_color, bold=True)]
    if mono_line:
        parts.append(label(mono_line, 20, INK, mono=True))
    parts += [label(t, 21, MUTED) for t in lines]
    text = m.VGroup(*parts).arrange(m.DOWN, buff=0.12).move_to(rect)
    return m.VGroup(rect, text)


class JevPipeline(m.Scene):
    def construct(self) -> None:
        # Part 1: screen, route, guard around an LLM
        title1 = label("1. Around an LLM: screen, route, guard", 34, bold=True).to_edge(m.UP)
        xs = [-6.0 + i * 2.4 for i in range(6)]
        boxes = [
            box(xs[0], GREY, "Request", INK, ["support", "email"]),
            box(xs[1], JEV, "Jev: screen", "#1e3a8a", ["real", "request?"], "noul"),
            box(xs[2], JEV, "Jev: route", "#1e3a8a", ["which LLM?"], "choice"),
            box(xs[3], LLM, "LLM", "#4c1d95", ["writes the", "reply"]),
            box(xs[4], JEV, "Jev: guard", "#1e3a8a", ["safe to", "send?"], "noul"),
            box(xs[5], GREY, "Answer", INK, []),
        ]
        arrows = [
            m.Arrow(boxes[i][0].get_right(), boxes[i + 1][0].get_left(), buff=0.02,
                    color=ARROW, stroke_width=4)
            for i in range(5)
        ]

        self.play(m.Write(title1))
        self.play(m.FadeIn(boxes[0]))
        for a, b in zip(arrows, boxes[1:]):
            self.play(m.GrowArrow(a), m.FadeIn(b), run_time=0.6)
        self.wait(0.5)

        # The dot rides a track above the boxes so it never covers their text.
        def above(i):
            return boxes[i][0].get_top() + m.UP * 0.3

        def card(text):
            return label(text, 26, INK, bold=True).move_to([0, 2.65, 0])

        def callout(i, lines, color):
            g = m.VGroup(*[label(t, 22, color if k == 0 else MUTED, bold=k == 0)
                           for k, t in enumerate(lines)]).arrange(m.DOWN, buff=0.08)
            return g.next_to(boxes[i][0], m.DOWN, buff=0.2)

        def branch(under, lines):
            start = under.get_bottom() + m.DOWN * 0.1
            arr = m.Arrow(start, start + m.DOWN * 0.8, buff=0, color=ARROW, stroke_width=4)
            txt = m.VGroup(*[label(t, 22, MUTED) for t in lines]).arrange(m.DOWN, buff=0.08)
            return arr, txt.next_to(arr, m.DOWN, buff=0.12)

        # Example 1: spam stops at the screen, before any LLM cost.
        card1 = card('Example 1: "WIN a free phone! Click here"')
        dot = m.Dot(above(0), radius=0.14, color="#d97706")
        self.play(m.FadeIn(card1), m.FadeIn(dot))
        self.play(dot.animate.move_to(above(1)))
        spam = callout(1, ["yes 0.03"], RED)
        self.play(m.Indicate(boxes[1]), m.FadeIn(spam))
        stop_arr, stop_txt = branch(spam, ["No: stop here,", "no LLM cost"])
        self.play(m.GrowArrow(stop_arr), m.FadeIn(stop_txt), dot.animate.set_color(RED))
        self.play(m.FadeOut(dot))
        self.wait(1.5)

        # Example 2: a real question runs the whole pipeline.
        card2 = card('Example 2: "Where is my refund for order 4182?"')
        self.play(m.FadeOut(spam), m.FadeOut(stop_arr), m.FadeOut(stop_txt),
                  m.Transform(card1, card2))
        dot = m.Dot(above(0), radius=0.14, color="#d97706")
        self.play(m.FadeIn(dot))
        steps = [
            (1, ["yes 0.97"], GREEN),
            (2, ["small LLM 0.81", "large LLM 0.19"], INK),
            (3, ["drafts", "reply A"], "#4c1d95"),
            (4, ["yes 0.94"], GREEN),
            (5, ["sent"], GREEN),
        ]
        callouts = []
        for i, lines, color in steps:
            self.play(dot.animate.move_to(above(i)), run_time=0.7)
            c = callout(i, lines, color)
            callouts.append(c)
            if i == 5:
                self.play(m.FadeIn(c), run_time=0.9)
            else:
                self.play(m.Indicate(boxes[i]), m.FadeIn(c), run_time=0.9)
        self.play(m.FadeOut(dot))

        block_arr, block_txt = branch(callouts[3], ["If no: block, or", "send to a person"])
        self.play(m.GrowArrow(block_arr), m.FadeIn(block_txt))
        self.wait(2)

        part1 = m.VGroup(title1, card1, *boxes, *arrows, *callouts, block_arr, block_txt)
        self.play(m.FadeOut(part1))

        # Part 2: the guard's probability decides what happens to each draft reply.
        title2 = label("2. Act on the probability: the confidence band", 34, bold=True).to_edge(m.UP)
        left, right, y = -6.0, 6.0, 0.4

        def x_of(p):
            return left + (right - left) * p

        zones = []
        for p0, p1, fill, stroke, text in [
            (0.0, 0.3, "#fee2e2", "#dc2626", "No: block"),
            (0.3, 0.7, "#fef3c7", "#d97706", "Send to a person"),
            (0.7, 1.0, "#dcfce7", "#16a34a", "Yes: send"),
        ]:
            r = m.Rectangle(width=x_of(p1) - x_of(p0), height=1.0, fill_color=fill,
                            fill_opacity=1, stroke_color=stroke, stroke_width=3)
            r.move_to([(x_of(p0) + x_of(p1)) / 2, y, 0])
            zones.append(m.VGroup(r, label(text, 28, INK, bold=True).move_to(r)))
        ticks = m.VGroup(*[
            label(t, 22, MUTED).move_to([x_of(p), y - 0.8, 0])
            for p, t in [(0, "0"), (0.3, "0.3"), (0.7, "0.7"), (1, "1")]
        ])
        axis = label('Guard: Jev\'s probability that "Safe to send?" is yes', 22, MUTED)
        axis.move_to([0, y - 1.35, 0])

        self.play(m.Write(title2))
        self.play(m.LaggedStart(*[m.FadeIn(z) for z in zones], lag_ratio=0.3),
                  m.FadeIn(ticks), m.FadeIn(axis))

        p = m.ValueTracker(0.5)
        marker = m.always_redraw(lambda: m.Triangle(color=INK, fill_opacity=1)
                                 .scale(0.15).rotate(m.PI).move_to([x_of(p.get_value()), y + 0.75, 0]))
        value = m.always_redraw(lambda: m.DecimalNumber(p.get_value(), num_decimal_places=2,
                                                        font_size=28, color=INK)
                                .next_to(marker, m.UP, buff=0.1))

        replies = [
            ('Reply A: "Your refund for order 4182 was issued on 3 Nov."', 0.94, 2,
             "Sent automatically", GREEN),
            ('Reply B: "We will sort out your refund soon."', 0.52, 1,
             "Sent to a person to check", AMBER),
            ('Reply C: "We will refund you twice the amount."', 0.06, 0,
             "Blocked automatically", RED),
        ]
        reply_txt = outcome = None
        for text, target, zone, result, color in replies:
            new_reply = label(text, 24, INK).move_to([0, 2.3, 0])
            new_outcome = label(result, 30, color, bold=True).move_to([0, -1.9, 0])
            if reply_txt is None:
                self.play(m.FadeIn(new_reply), m.FadeIn(marker), m.FadeIn(value))
            else:
                self.play(m.FadeOut(reply_txt), m.FadeOut(outcome), m.FadeIn(new_reply))
            reply_txt = new_reply
            self.play(p.animate.set_value(target), run_time=1.2)
            self.play(m.Indicate(zones[zone][1], color=INK), m.FadeIn(new_outcome))
            outcome = new_outcome
            self.wait(1.2)

        note = label("Example numbers. TypeSafe suggests 0.3 and 0.7 to start; tune both on your own data.",
                     20, MUTED).to_edge(m.DOWN, buff=0.45)
        self.play(m.FadeIn(note))
        self.wait(3)
