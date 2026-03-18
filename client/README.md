
Groupe 8 Projet : MOUSSA MOHAMED Kalid , DIALLO Mamadou, FOFANA Moussa Donatien, LUU Nguyen Phuoc Loc , THERON Maxence, WHANNOU Irving.


#  Projet Intégrateur : Optimisation de Tournées (VRP)

Ce projet est une application **Angular** de visualisation et d'optimisation de tournées de véhicules (VRP - *Vehicle Routing Problem*). Il permet de générer des scénarios de livraison et de comparer différentes stratégies algorithmiques pour minimiser les distances et temps de trajet.

##  Objectifs

* **Synthétiser des listes d'adresses** via l'API du gouvernement (Reverse Geocoding).
* **Visualiser** des points et des itinéraires sur une carte interactive (**Leaflet**).
* **Résoudre le problème VRP** pour un grand nombre de points (jusqu'à 400) en contournant les limitations des API gratuites.
* **Comparer** l'efficacité de différents algorithmes de clustering.

---

##  Architecture & Technologies

* **Frontend :** Angular (Standalone Components), TypeScript.
* **Cartographie :** Leaflet, OpenStreetMap.
* **APIs Externes :**
    * `api-adresse.data.gouv.fr` : Pour transformer les coordonnées (lat/lng) en adresses réelles.
    * `openrouteservice.org` (ORS) : Pour le calcul de matrices de distances et l'optimisation des itinéraires.
* **Validation :** Zod (pour valider les formats de données JSON/GeoJSON).

---

##  Le Défi Technique : Limitations API

Le problème principal réside dans les limitations du plan gratuit d'OpenRouteService :
1.  **Limite de taille :** L'endpoint `/optimization` n'accepte que **50 jobs** maximum par requête. Impossible d'envoyer 400 points d'un coup.
2.  **Rate Limiting (Erreur 429) :** Trop de requêtes simultanées bloquent l'accès.
3.  **Complexité (Erreur 404) :** L'API `/directions` échoue parfois si un itinéraire contient trop de points de passage (> 40-50).

###  Nos Solutions Implémentées

Pour gérer 400 points avec ces contraintes, nous avons mis en place une architecture par **Clustering** et **Temporisation** :

1.  **Découpage (Clustering) :** Nous divisons le problème global en sous-problèmes de **35 points maximum**.
2.  **Dépôt Fixe :** Un dépôt unique (Gare de Grenoble) est ajouté à chaque cluster pour assurer la cohérence des tournées.
3.  **Pauses de Sécurité :**
    * `sleep(500ms)` entre les calculs d'itinéraires.
    * `sleep(5000ms)` entre les optimisations de clusters pour éviter le bannissement temporaire (Erreur 429).
4.  **Fallback :** Si le tracé de la route échoue (API Directions), le système trace une ligne droite (vol d'oiseau) pour ne pas briser l'affichage.

---

##  Stratégies d'Optimisation Comparées

L'application permet de comparer deux approches distinctes :

### 1. Grid-Based Clustering (Bouton Bleu)
* **Principe :** Divise géographiquement la carte en une grille (ex: 4x4 cases).
* **Fonctionnement :** Les points situés dans la même case géographique sont regroupés ensemble.
* **Avantage :** Rapide et géométriquement cohérent.
* **Inconvénient :** Peut créer des déséquilibres si une case contient 2 points et une autre 50.

### 2. Greedy Strategy (Glouton Spatial) (Bouton Violet)
* **Principe :** Approche de type "Plus proche voisin" (Nearest Neighbor).
* **Fonctionnement :**
    1.  Prend un point de départ non assigné.
    2.  Trouve les **35 points les plus proches** de ce point.
    3.  Forme un cluster et l'envoie à l'optimisation.
    4.  Répète l'opération tant qu'il reste des points.
* **Avantage :** Crée des grappes très denses et compactes, souvent plus performantes pour réduire la distance totale.

---

##  Fonctionnalités de l'Interface

1.  **Barre Latérale (Sidebar) :**
    * **Génération :** Création de 50 à 400 points aléatoires autour de Grenoble.
    * **Paramètres :** Choix du nombre de véhicules et du temps max par tournée.
    * **Comparateur :** Affiche les scores (Distance Totale, Temps Total, Nombre de tournées) des deux algorithmes côte à côte.
2.  **Carte Unique :**
    * Affiche les points (Bleu = Clients, Noir = Dépôt).
    * Trace les itinéraires de la dernière stratégie exécutée.
3.  **Feedback Utilisateur :**
    * Logs détaillés dans la console (étapes de clustering, pauses API).
    * Messages "Toast" sur l'interface pour indiquer la progression ou les erreurs (429/404).



##  Notes importantes sur l'exécution

* **Patience requise :** Pour 400 points avec la stratégie Greedy, le calcul peut prendre **plus d'une minute**. C'est normal : nous imposons des pauses de 5 secondes entre les clusters pour respecter les quotas de l'API gratuite.
* **Clé API :** Le projet utilise une clé OpenRouteService. En cas d'erreurs 403 persistantes, vérifiez la validité de la clé dans `src/app/services/carto.ts`.
