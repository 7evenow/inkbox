"""Tous ses gestes de combat : de la bagarre de rue, des coups lourds et sales, jamais un geste propre de salle de sport. Comment ils s'écrivent : voir bagarre.py.

Chaque coup part « chargée » à droite (CHARGEE) et finit chargée à gauche, la même pose en miroir : n'importe lequel en appelle donc n'importe quel autre, et le jeu alterne les côtés.
"""
from attentes import attentes
from bagarre import Atelier
from coups_de_grace import coups_de_grace
from coups_du_final import du_final
from coups_elances import elances
from coups_en_l_air import en_l_air
from coups_pieds import coups_de_pied
from coups_poings import poings
from coups_situations import situations
from entre_deux_coups import entre_deux
from esquives import esquives
from garde_et_contres import garde_et_contres
from speciaux import speciaux
from tirs import tirs
from voitures import voitures


def clips(corps, seulement=None):
    """`seulement` : pour un essai rapide, le nom de ceux qu'on veut."""
    atelier = Atelier(corps, seulement)
    for ranger in (poings, coups_de_pied, situations, en_l_air, elances, entre_deux, garde_et_contres, esquives, coups_de_grace, speciaux, voitures, attentes, tirs, du_final):
        ranger(atelier)
    return atelier.faits
