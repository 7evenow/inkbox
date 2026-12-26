"""Le deuxième perso : ses mesures, lues sur son dessin en trois vues (dessins/deuxieme.webp).

Toutes les pièces sont décrites en pixels de ce dessin, puis ramenées au repère du premier perso.
Les deux dessins ont les mêmes proportions : une seule échelle suffit, et le squelette commun tombe juste.
"""
import numpy as np

E = 1.0464                                          # un pixel de son dessin, dans celui du premier
SOL, FACE, DOS = 981, 296.7, 1193.3                 # la ligne du sol, puis son axe de face et de dos


def haut(y):
    return 1003 - (SOL - np.asarray(y, float)) * E


def face(pts):
    """Vue de face : (x, y) → (x, y) du premier perso."""
    p = np.asarray(pts, float)
    return np.stack([310 + (p[..., 0] - FACE) * E, haut(p[..., 1])], -1)


def dos(pts):
    """Vue de dos. Rend sa vraie place : à droite du dessin, c'est son côté droit."""
    p = np.asarray(pts, float)
    return np.stack([310 - (p[..., 0] - DOS) * E, haut(p[..., 1])], -1)


def tete(d):
    """Profondeur, sur son profil, à la hauteur de la tête."""
    return 748 + (np.asarray(d, float) - 725) * E


def corps(d):
    return 768 + (np.asarray(d, float) - 755) * E


def pied(d):
    return 742 + (np.asarray(d, float) - 699.5) * E
