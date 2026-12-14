"""Mixagem do reel: voz (locução), trilha sintetizada e efeitos sonoros, tudo a partir da mesma linha do tempo (content.json).
Uso: python mix.py <pasta do projeto> <pasta do Lemo-Opuscar>
Escreve <projeto>/out/mix.wav (estéreo, 48 kHz). O volume final (-14 LUFS) é ajustado depois pelo mux.sh da biblioteca.
Trilha original, sintetizada aqui (sem amostras de terceiros): graves, pad e notas curtas em escala menor, no andamento definido pelo diretor de vídeo.
"""
import sys, os, json
import numpy as np
import soundfile as sf
import soxr
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d

proj, lib = sys.argv[1], sys.argv[2]
sys.path.insert(0, os.path.join(lib, 'core', 'audio'))
import sfx  # noqa: E402

SR = sfx.SR
C = json.load(open(os.path.join(proj, 'content.json'), encoding='utf-8'))
DUR = float(C['dur'])
N = int(DUR * SR) + SR
musica = C.get('musica') or {}
bpm = float(musica.get('bpm', 100))
raiz = float(musica.get('raiz', 110.0))  # Lá 2
tem_voz = any(c.get('voz') for c in C['cenas'])

rng = np.random.default_rng(11)
mus = np.zeros(N)
beat = 60.0 / bpm
t = np.arange(N) / SR


def nota(f, d, v=1.0, harm=(1.0, 0.5, 0.25)):
    tt = np.arange(int(d * SR)) / SR
    x = sum(a * np.sin(2 * np.pi * f * (k + 1) * tt) for k, a in enumerate(harm))
    e = np.minimum(1, tt / 0.01) * np.exp(-tt / (d * 0.55))
    return x * e * v


def put(buf, x, at):
    s = int(at * SR)
    if s >= len(buf):
        return
    e = min(len(buf), s + len(x))
    buf[s:e] += x[: e - s]


# progressão em escala menor: i, VI, III, VII (graus em semitons a partir da raiz)
graus = [0, -4, 3, -2]
acordes = [(0, 3, 7), (0, 4, 7), (0, 4, 7), (0, 4, 7)]
barra = beat * 4
n_barras = int(DUR / barra) + 2
for b in range(n_barras):
    g = graus[b % 4]
    base = raiz * 2 ** (g / 12)
    t0 = b * barra
    # baixo
    for k in range(4):
        put(mus, nota(base, beat * 0.9, 0.55, (1.0, 0.35)), t0 + k * beat)
    # pad (acorde sustentado, suave)
    for semi in acordes[b % 4]:
        f = base * 4 * 2 ** (semi / 12)
        d = barra * 1.1
        tt = np.arange(int(d * SR)) / SR
        x = np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 1.004 * tt)
        x *= np.minimum(1, tt / 0.4) * np.minimum(1, (d - tt) / 0.4) * 0.07
        put(mus, x, t0)
    # notas curtas em colcheias
    for k in range(8):
        if (b * 8 + k) % 3 == 1 or k % 4 == 2:
            semi = [0, 7, 12, 10, 7, 3, 12, 15][k]
            put(mus, nota(base * 4 * 2 ** (semi / 12), beat * 0.45, 0.16, (1.0, 0.3)), t0 + k * beat / 2)
    # chimbal leve
    for k in range(8):
        h = sfx.hp(sfx.noise(0.05), 6000) * sfx.env_exp(0.05, 0.012) * (0.05 if k % 2 else 0.03)
        put(mus, h, t0 + k * beat / 2)

mus = sfx.lp(mus, 5200)

# voz
voz = np.zeros(N)
mask = np.zeros(N)
vdir = os.path.join(proj, 'voz')
for c in C['cenas']:
    v = c.get('voz')
    if not v:
        continue
    x, sr = sf.read(os.path.join(vdir, v['arquivo']))
    if x.ndim > 1:
        x = x.mean(axis=1)
    if sr != SR:
        x = soxr.resample(x, sr, SR)
    x = sfx.compress(x, thr=0.22, ratio=3.0)
    x = sfx.norm(x, 0.85)
    put(voz, x, v['t'])
    s = int(v['t'] * SR)
    mask[s : s + len(x)] = 1.0

duck = 1 - 0.62 * uniform_filter1d(mask, size=int(0.35 * SR))
mus = mus * duck
ganho_mus = 0.5 if tem_voz else 1.0
mus *= ganho_mus * min(1, 1.0)
fade_in = np.minimum(1, t / 0.6)
fade_out = np.clip((DUR - t) / 1.4, 0, 1)
mus *= fade_in * fade_out

# efeitos
fx = np.zeros((N, 2))
for k, c in enumerate(C['cenas']):
    if k > 0:
        sfx.add(fx, sfx.whoosh(0.42, 0.9), c['t0'] - 0.22, 0.42, 0.0)
        sfx.add(fx, sfx.pop(0.8), c['t0'] + 0.12, 0.4, -0.2)
    lay = (c.get('plano') or {}).get('layout')
    if k == 0:
        sfx.add(fx, sfx.thump(1.0, 62), 0.05, 0.6, 0.0)
    if lay == 'virada':
        sfx.add(fx, sfx.thump(1.0, 55), c['t0'] + 0.3, 0.6, 0.0)
    if lay == 'cta':
        sfx.add(fx, sfx.ding(0.8), c['t0'] + 2.85, 0.45, 0.1)
    # sons de interface, ligados ao movimento de cada cena (mesmos tempos do filme)
    mo = (c.get('plano') or {}).get('motion')
    t0 = c['t0']
    ui = []
    if mo == 'comparar':
        ui = [(0.05, 'pop', -0.3), (0.2, 'pop', 0.3), (1.25, 'click', 0.0), (2.25, 'ding', 0.2)]
    elif mo == 'riscar':
        ui = [(0.35, 'pop', -0.2), (0.75, 'pop', 0.0), (1.15, 'pop', 0.2), (1.0, 'swipe', -0.2), (1.5, 'swipe', 0.2), (1.75, 'ding', 0.3)]
    elif mo == 'grafico':
        ui = [(0.4, 'whoosh', 0.0), (2.7, 'ding', 0.3)]
    elif mo in ('lista', 'progresso'):
        ui = [(0.3 + i * 0.5, 'pop', 0.0) for i in range(3)] + [(0.95 + i * 0.5, 'ding', 0.2) for i in range(3)]
    elif mo in ('fluxo', 'rede', 'funil'):
        ui = [(0.15 + i * 0.5, 'pop', (i - 1.5) * 0.3) for i in range(4)] + [(1.0 + i * 0.5, 'tick', 0.0) for i in range(3)]
    elif mo == 'chat':
        ui = [(0.3, 'pop', -0.3), (1.3, 'pop', 0.3), (2.3, 'pop', -0.3)]
    elif mo == 'botao':
        ui = [(0.7 + i * 0.06, 'tick', 0.0) for i in range(11)] + [(1.45 + i * 0.06, 'tick', 0.0) for i in range(13)] + [(2.38, 'click', 0.0), (2.78, 'ding', 0.3)]
    for dt_, kind, pan in ui:
        at = t0 + dt_
        if kind == 'pop':
            sfx.add(fx, sfx.pop(0.7), at, 0.32, pan)
        elif kind == 'click':
            sfx.add(fx, sfx.click(1.0, 0.9), at, 0.5, pan)
        elif kind == 'tick':
            sfx.add(fx, sfx.click(1.6, 0.4), at, 0.16, pan)
        elif kind == 'swipe':
            sfx.add(fx, sfx.whoosh(0.18, 0.7), at, 0.28, pan)
        elif kind == 'whoosh':
            sfx.add(fx, sfx.whoosh(0.6, 0.8), at, 0.3, pan)
        elif kind == 'ding':
            sfx.add(fx, sfx.ding(0.5), at, 0.22, pan)

# efeitos abaixam quando a voz fala, para a locução mandar na mixagem
fx *= (1 - 0.5 * uniform_filter1d(mask, size=int(0.25 * SR)))[:, None]

out = np.zeros((N, 2))
out[:, 0] = mus + voz
out[:, 1] = mus + voz
out += fx
for ch in (0, 1):
    out[:, ch] = sfx.limit(out[:, ch], 0.85)
out = out[: int(DUR * SR)]
os.makedirs(os.path.join(proj, 'out'), exist_ok=True)
sf.write(os.path.join(proj, 'out', 'mix.wav'), out.astype(np.float32), SR)
print(f'mix.wav {len(out) / SR:.2f}s, voz={"sim" if tem_voz else "nao"}, bpm={bpm}')
