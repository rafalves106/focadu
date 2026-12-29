"""Gera a voz de um roteiro: python scripts/narrar.py wstg-1 wstg-2 ...
Lê roteiros/<id>.json ("cenas" com "falas", ou cena -> frases), grava public/<id>/<cena>-<n>.wav e roteiros/<id>.dur.json.
Voz: Kokoro pf_dora (Apache 2.0), local, sem enviar texto para fora. Mostra os fonemas para conferir a pronúncia."""
import json, pathlib, sys
import soundfile as sf
from kokoro_onnx import Kokoro

sys.stdout.reconfigure(encoding="utf-8")
raiz = pathlib.Path(__file__).resolve().parent.parent
voz = Kokoro(str(raiz / "modelos/kokoro-v1.0.onnx"), str(raiz / "modelos/voices-v1.0.bin"))
for sessao in sys.argv[1:]:
    saida = raiz / "public" / sessao
    saida.mkdir(parents=True, exist_ok=True)
    roteiro = json.loads((raiz / f"roteiros/{sessao}.json").read_text(encoding="utf-8"))
    if "cenas" in roteiro:
        roteiro = {c["k"]: c["falas"] for c in roteiro["cenas"]}
    duracoes = {}
    for cena, frases in roteiro.items():
        duracoes[cena] = []
        for i, frase in enumerate(frases):
            audio, taxa = voz.create(frase, voice="pf_dora", speed=1.0, lang="pt-br")
            sf.write(saida / f"{cena}-{i}.wav", audio, taxa)
            duracoes[cena].append(round(len(audio) / taxa, 2))
            print(f"{cena}-{i} {duracoes[cena][-1]}s | {frase} | {voz.tokenizer.phonemize(frase, 'pt-br')}")
    (raiz / f"roteiros/{sessao}.dur.json").write_text(json.dumps(duracoes, indent=1) + "\n", encoding="utf-8")
    print(sessao, "total falado:", round(sum(map(sum, duracoes.values())), 1), "s")
