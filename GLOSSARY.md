# Jev evaluation

Terms used in this repo's reports on Jev, TypeSafe's typed-decision model, and on when to pick it over other models.

## Models

**Jev**:
TypeSafe's hosted model that answers typed questions with a probability for every allowed answer and never writes free text.
_Avoid_: JEV, Jev AI (except in a title)

**Typed-decision model**:
A model that answers typed questions (`noul`, `choice`, `score`) with a probability for every allowed answer and never writes free text. **Jev** is a hosted one; OpenThai-SystemOne and `LiquidAI/d1-2B` are open-weight ones.
_Avoid_: decision model, classifier, Jev-like model

**LLM**:
A large general-purpose text-generating model (Claude, GPT, Gemini).
_Avoid_: AI, chatbot

**SLM + guard**:
A small language model the team runs on its own GPU, paired with a guard model or output check that keeps its answers in the allowed format.
_Avoid_: local LLM, in-house model

## Tasks

**System One task**:
A fast, narrow decision with a fixed set of possible answers, such as yes/no, pick one label, or rate on a scale.
_Avoid_: easy task, simple task

**Question type**:
The shape of one question asked to Jev: `noul` (yes/no), `choice` (pick one option), `score` (rate on an ordered scale), or `box` (locate a region in an image).
_Avoid_: primitive, mode

## Decisions

**Confidence band**:
The range of Jev's probability between two thresholds where the answer is too unsure to act on automatically.
_Avoid_: grey zone, uncertainty zone

**Send to a person**:
Route an item whose answer falls in the confidence band to a human (or slower system) instead of acting on it.
_Avoid_: defer, escalate, human review (as a verb)
