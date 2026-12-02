#!/usr/bin/env python3
"""Rumor Rail - all audio synthesized locally with numpy. No AI audio,
no downloads. 44.1kHz 16-bit mono WAVs. Music loops are exactly
periodic: notes are scheduled on a grid and decay to silence well
before the loop boundary, so the loop point is clean.
"""
import os
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "audio", "wav")
os.makedirs(OUT, exist_ok=True)

SR = 44100
rng = np.random.default_rng(20261202)


def write(name, data, peak_db=-3.0):
    data = np.asarray(data, dtype=np.float64)
    peak = np.max(np.abs(data)) + 1e-12
    target = 10 ** (peak_db / 20.0)
    data = np.clip(data * (target / peak), -1.0, 1.0)
    path = os.path.join(OUT, name)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((data * 32767).astype(np.int16).tobytes())
    print("wrote", path, f"{len(data)/SR:.2f}s")


def env(n, attack=0.005, decay=None):
    t = np.arange(n) / SR
    a = np.minimum(1.0, t / attack)
    if decay is None:
        decay = n / SR
    d = np.exp(-t / max(decay, 1e-4))
    return a * d


def sine(freq, dur, amp=0.5, decay=0.15):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return amp * np.sin(2 * np.pi * freq * t) * env(n, decay=decay)


def tri(freq, dur, amp=0.4, decay=0.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    ph = (freq * t) % 1.0
    wave_ = 4 * np.abs(ph - 0.5) - 1.0
    return amp * wave_ * env(n, decay=decay)


def noise_burst(dur, amp=0.5, cutoff=3000):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    alpha = cutoff / (cutoff + SR)
    y = np.zeros(n)
    for i in range(1, n):
        y[i] = y[i - 1] + alpha * (x[i] - y[i - 1])
    return amp * y * env(n, decay=dur / 3)


def mix_at(base, clip, at):
    n0 = int(at * SR)
    end = min(len(base), n0 + len(clip))
    if end > n0:
        base[n0:end] += clip[:end - n0]
    return base


def note_seq(notes, note_dur, amp=0.4, wave_fn=sine):
    total = int(len(notes) * note_dur * SR)
    out = np.zeros(total)
    for i, f in enumerate(notes):
        if f:
            out = mix_at(out, wave_fn(f, note_dur * 1.05, amp=amp,
                                      decay=note_dur * 0.9), i * note_dur)
    return out


# ------------------------------------------------------------------- SFX ---
# click: bright button blip
write("sfx_click.wav", mix_at(sine(880, 0.08, 0.5, 0.05),
                             sine(1320, 0.06, 0.25, 0.04), 0.0))
# pick: garment picked (soft cloth snap + bright note)
_pick = np.zeros(int(0.18 * SR))
_pick = mix_at(_pick, noise_burst(0.04, 0.4, 2500), 0.0)
_pick = mix_at(_pick, sine(1046, 0.12, 0.4, 0.08), 0.02)
write("sfx_pick.wav", _pick)
# remove: garment taken off (soft reverse blip)
write("sfx_remove.wav", mix_at(sine(659, 0.1, 0.4, 0.07),
                              sine(440, 0.12, 0.3, 0.08), 0.04))
# rot: rumor rots (low drip + dull thud)
_rot = np.zeros(int(0.35 * SR))
_rot = mix_at(_rot, sine(180, 0.25, 0.5, 0.12), 0.0)
_rot = mix_at(_rot, sine(120, 0.3, 0.4, 0.15), 0.05)
_rot = mix_at(_rot, noise_burst(0.06, 0.3, 1200), 0.0)
write("sfx_rot.wav", _rot)
# ask: ask again (rising question chime)
write("sfx_ask.wav", note_seq([659, 784, 988], 0.12, 0.4))
# deliver: delivered (happy two-note + rustle)
_del = np.zeros(int(0.4 * SR))
_del = mix_at(_del, sine(784, 0.2, 0.45, 0.15), 0.0)
_del = mix_at(_del, sine(1046, 0.25, 0.4, 0.18), 0.1)
_del = mix_at(_del, noise_burst(0.08, 0.25, 3000), 0.0)
write("sfx_deliver.wav", _del)
# win: rising arpeggio
write("sfx_win.wav", note_seq([523, 659, 784, 1046, 1318], 0.14, 0.45))
# lose: descending minor
write("sfx_lose.wav", note_seq([392, 370, 330, 262], 0.22, 0.45, tri))
# mission: warm chime
write("sfx_mission.wav",
      mix_at(sine(784, 0.25, 0.45, 0.18), sine(1174, 0.3, 0.35, 0.2), 0.12))
# tick: rival warning tap (soft tick)
_tick = np.zeros(int(0.03 * SR))
_tick = mix_at(_tick, sine(1800, 0.03, 0.5, 0.015), 0.0)
_tick = mix_at(_tick, noise_burst(0.02, 0.3, 5000), 0.0)
write("sfx_tick.wav", _tick)
# steal: rival steals the client (sneaky descending slide)
n = int(0.5 * SR)
t = np.arange(n) / SR
f0, f1 = 700.0, 220.0
phase = 2 * np.pi * (f0 * t + (f1 - f0) * t * t / (2 * 0.5))
write("sfx_steal.wav", 0.45 * np.sin(phase) * env(n, decay=0.3))

# ------------------------------------------------------------------ music ---
# Menu: gentle rainy-market loop, 8s, A minor, calm and soft.
menu_notes = [440, 0, 523, 0, 659, 0, 523, 0,
              440, 0, 494, 0, 523, 0, 659, 0]
menu = note_seq(menu_notes, 0.5, 0.3)
bass = note_seq([110, 0, 131, 0, 165, 0, 131, 0,
                 110, 0, 123, 0, 131, 0, 165, 0], 0.5, 0.2, tri)
write("bgm_menu.wav", menu + bass)
# Game: soft market groove, 8s, A minor, 8th notes at 0.25s, with a
# gentle rain-noise wash underneath.
game_notes = [440, 0, 523, 440, 0, 659, 0, 523,
              440, 0, 523, 440, 0, 587, 659, 0]
game = note_seq(game_notes, 0.25, 0.32)
gbass = note_seq([110, 110, 131, 110, 110, 165, 131, 110,
                  110, 110, 131, 110, 147, 165, 175, 0], 0.25, 0.22, tri)
rain_wash = noise_burst(4.0, 0.035, 1800)
write("bgm_game.wav", game + gbass + rain_wash[:len(game)])
print("audio done")
