#!/usr/bin/env python3
"""Converte Eve.obj (+ Eve.mtl) em src/eve-data.js (geometria indexada em base64).

Uso:  python3 tools/obj_para_js.py caminho/Eve.obj src/eve-data.js
"""
import sys, base64, json
import numpy as np

obj_path, out_path = sys.argv[1], sys.argv[2]
mtl_path = obj_path.rsplit(".", 1)[0] + ".mtl"

# ---------- materiais (.mtl) ----------
materiais = {}
atual = None
for linha in open(mtl_path):
    p = linha.split()
    if not p:
        continue
    if p[0] == "newmtl":
        atual = materiais[p[1]] = {}
    elif atual is not None and p[0] in ("Ns", "Ni", "d", "illum"):
        atual[p[0]] = float(p[1])
    elif atual is not None and p[0] in ("Ka", "Kd", "Ks", "Ke"):
        atual[p[0]] = [float(x) for x in p[1:4]]

# ---------- malha (.obj) ----------
V, VN = [], []
ordem_mats, faces_por_mat = [], {}
mat = None
for linha in open(obj_path):
    if linha.startswith("v "):
        V.append([float(x) for x in linha.split()[1:4]])
    elif linha.startswith("vn "):
        VN.append([float(x) for x in linha.split()[1:4]])
    elif linha.startswith("usemtl"):
        mat = linha.split()[1]
        if mat not in faces_por_mat:
            faces_por_mat[mat] = []
            ordem_mats.append(mat)
    elif linha.startswith("f "):
        cantos = []
        for c in linha.split()[1:]:
            a = c.split("/")
            cantos.append((int(a[0]) - 1, int(a[2]) - 1))  # (posição, normal)
        faces_por_mat[mat].append(cantos)

V = np.array(V, dtype=np.float32)
VN = np.array(VN, dtype=np.float32)

# vértice único = par (posição, normal)  ->  preserva as arestas duras do original
chave_para_idx, pos, nor = {}, [], []
indices, grupos = [], []
for m in ordem_mats:
    inicio = len(indices)
    for q in faces_por_mat[m]:
        ids = []
        for k in q:
            if k not in chave_para_idx:
                chave_para_idx[k] = len(pos)
                pos.append(V[k[0]])
                nor.append(VN[k[1]])
            ids.append(chave_para_idx[k])
        for i in range(1, len(ids) - 1):  # triangula o polígono (quad -> 2 triângulos)
            indices += [ids[0], ids[i], ids[i + 1]]
    grupos.append({"material": m, "start": inicio, "count": len(indices) - inicio})

pos = np.array(pos, dtype="<f4")
nor = np.array(nor, dtype=np.float32)
nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
nor16 = np.round(nor * 32767).astype("<i2")
idx = np.array(indices, dtype="<u4")


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


dados = {
    "vertices": int(len(pos)),
    "triangulos": int(len(idx) // 3),
    "posicoes": b64(pos),   # Float32 x3
    "normais": b64(nor16),  # Int16 normalizado x3 (dividir por 32767)
    "indices": b64(idx),    # Uint32
    "grupos": grupos,
    "materiais": materiais,
}
with open(out_path, "w") as f:
    f.write("// GERADO por tools/obj_para_js.py a partir de Eve.obj — não edite à mão.\n")
    f.write("export default " + json.dumps(dados) + ";\n")
print(f"{dados['vertices']} vértices, {dados['triangulos']} triângulos, grupos: {grupos}")
