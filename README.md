# Eve — modelo 3D em código (Three.js)

Conversão do `Eve` (Blender 3.4.1) para código web.

## Como abrir
```bash
cd eve-3d
python3 servir.py        # abre http://localhost:8000
```
(Precisa de internet só para baixar o three.js do CDN. Não abra o `index.html` com duplo clique: módulos ES não funcionam em `file://`.)

## Estrutura
| Arquivo | O que é |
|---|---|
| `index.html` | página + importmap do three.js |
| `src/main.js` | cena: malha, 3 materiais, sol, câmera, controles |
| `src/eve-data.js` | geometria do Eve (74 246 vértices, 148 480 triângulos) em base64 — **gerado** |
| `tools/obj_para_js.py` | gera `eve-data.js` a partir do `.obj` |
| `assets-originais/` | `Eve.obj`, `Eve.mtl`, `Eve.dae` originais |

## Fidelidade ao original
- **Malha**: a do `Eve.obj` (subdivisão e espelhamento já aplicados), com as normais suavizadas originais.
- **Materiais** (do `.mtl`/`.dae`): `Material` azul (0.003, 0.381, 0.8), `Material.001` branco metálico 0.215, `Material.003` preto; rugosidade derivada de Ns, IOR 1.45.
- **Câmera**: mesma posição, altura e campo de visão horizontal (39,6°).
- **Sol**: mesma direção, branco; fundo cinza do mundo padrão do Blender.
- Eixos convertidos de Z-up (Blender) para Y-up (three.js).

Para regenerar os dados: `python3 tools/obj_para_js.py assets-originais/obj/Eve.obj src/eve-data.js`

## Limitação
O render do Blender (Eevee/Cycles) e o do three.js não são idênticos pixel a pixel: o brilho do sol, o tom do fundo e os reflexos podem precisar de ajuste fino (`sol` e `environmentIntensity` em `src/main.js`).
