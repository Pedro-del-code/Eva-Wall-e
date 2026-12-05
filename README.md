# Eve — modelo 3D em código (Three.js)

## Como abrir
```bash
python3 servir.py        # abre http://localhost:8000
```
Precisa de internet para baixar o three.js do CDN. Não abra o `index.html` com duplo clique (módulos ES não funcionam em `file://`).

## Publicar
Funciona como site estático (Render, Netlify, GitHub Pages): publique a pasta inteira, com o `index.html` na raiz.

## Estrutura
| Arquivo | O que é |
|---|---|
| `index.html` | página e importmap do three.js |
| `src/main.js` | cena: materiais, luz, câmera e controles |
| `src/eve-data.js` | geometria do Eve em base64 |
| `servir.py` | servidor local para testes |
