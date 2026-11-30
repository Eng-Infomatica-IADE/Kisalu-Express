"""Gera o ícone da app (Q-06) a partir de assets/brand/kisalu_mark.svg.

Desenha o pin laranja com o K branco sobre fundo branco e grava os PNG de
Android, iOS e web. Só precisa de Pillow (ferramenta de desenvolvimento, não
entra na app). Correr dentro de app/:  python3 tool/icone/gerar_icones.py
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw

LARANJA = (0xC8, 0x46, 0x0A, 255)
BRANCO = (255, 255, 255, 255)
VIEWBOX = (59, 85)  # largura × altura do SVG
AMOSTRAS = 4  # desenha 4× maior e reduz, para bordas suaves


def bezier_cubica(p0, p1, p2, p3, n=24):
    return [
        (
            (1 - t) ** 3 * p0[0] + 3 * (1 - t) ** 2 * t * p1[0]
            + 3 * (1 - t) * t ** 2 * p2[0] + t ** 3 * p3[0],
            (1 - t) ** 3 * p0[1] + 3 * (1 - t) ** 2 * t * p1[1]
            + 3 * (1 - t) * t ** 2 * p2[1] + t ** 3 * p3[1],
        )
        for t in (i / n for i in range(1, n + 1))
    ]


def bezier_quadratica(p0, p1, p2, n=12):
    return [
        (
            (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0],
            (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1],
        )
        for t in (i / n for i in range(1, n + 1))
    ]


# Primeiro caminho do SVG (o pin), já em pontos.
PIN = [(29.5, 0)]
PIN += bezier_cubica((29.5, 0), (45.8, 0), (59, 12), (59, 28))
PIN += [(59, 46), (34, 82)]
PIN += bezier_quadratica((34, 82), (29.5, 88), (25, 82))
PIN += [(0, 46), (0, 28)]
PIN += bezier_cubica((0, 28), (0, 12), (13.2, 0), (29.5, 0))

# Segundo caminho (o K), só linhas retas.
K = [(14, 15), (23, 15), (23, 28), (33, 15), (44, 15), (31.5, 30),
     (45, 47), (34, 47), (23, 34), (23, 47), (14, 47)]


def icone(lado, fracao_altura=0.62, fundo=BRANCO):
    """Ícone quadrado com o pin a ocupar [fracao_altura] da altura."""
    grande = lado * AMOSTRAS
    img = Image.new("RGBA", (grande, grande), fundo)
    escala = grande * fracao_altura / VIEWBOX[1]
    dx = (grande - VIEWBOX[0] * escala) / 2
    dy = (grande - VIEWBOX[1] * escala) / 2

    def pontos(caminho):
        return [(dx + x * escala, dy + y * escala) for x, y in caminho]

    d = ImageDraw.Draw(img)
    d.polygon(pontos(PIN), fill=LARANJA)
    d.polygon(pontos(K), fill=BRANCO)
    return img.resize((lado, lado), Image.LANCZOS).convert("RGB")


def main():
    raiz = Path(__file__).resolve().parents[2]

    # Android (ícone clássico, um por densidade).
    for pasta, lado in {"mdpi": 48, "hdpi": 72, "xhdpi": 96,
                        "xxhdpi": 144, "xxxhdpi": 192}.items():
        destino = raiz / f"android/app/src/main/res/mipmap-{pasta}/ic_launcher.png"
        icone(lado).save(destino)

    # iOS: tamanhos lidos do Contents.json (sem transparência).
    conjunto = raiz / "ios/Runner/Assets.xcassets/AppIcon.appiconset"
    for item in json.loads((conjunto / "Contents.json").read_text())["images"]:
        pontos = float(item["size"].split("x")[0])
        escala = int(item["scale"].rstrip("x"))
        icone(round(pontos * escala)).save(conjunto / item["filename"])

    # Web: ícones normais e "maskable" (pin dentro da zona segura de 80 %).
    web = raiz / "web"
    for lado in (192, 512):
        icone(lado).save(web / f"icons/Icon-{lado}.png")
        icone(lado, fracao_altura=0.5).save(web / f"icons/Icon-maskable-{lado}.png")
    icone(16, fracao_altura=0.9).save(web / "favicon.png")
    print("Ícones gerados.")


if __name__ == "__main__":
    main()
