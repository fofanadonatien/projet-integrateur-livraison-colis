
Groupe 8 Projet : MOUSSA MOHAMED Kalid , DIALLO Mamadou, FOFANA Moussa Donatien, LUU Nguyen Phuoc Loc , THERON Maxence, WHANNOU Irving.


# VRP Optimizer - Planificateur de Tournées

**Projet Intégrateur - L3 MIAGE (Groupe 8)**

VRP Optimizer est une application web métier conçue pour résoudre le **Problème de Tournées de Véhicules (VRP - Vehicle Routing Problem)**. Elle permet aux planificateurs logistiques de charger des commandes depuis une base de données, de visualiser les points de livraison sur une carte interactive, et de générer des tournées optimisées pour une flotte de véhicules afin de minimiser les coûts (kilométrage) et les temps de trajet.

---

##  Fonctionnalités Principales

* ** Cartographie Interactive :** Visualisation des points de livraison et tracé précis des itinéraires via Leaflet.
* ** Algorithmes d'Optimisation Multiples :** Choix entre des stratégies de sectorisation stricte (Grid) ou d'optimisation kilométrique pure (Greedy).
* ** Synchronisation Base de Données :** Importation automatique des adresses uniques depuis les commandes validées et sauvegarde des tournées calculées.
* ** Outil d'Aide à la Décision :** Panneau comparatif des algorithmes (Temps, Distance, Nombre de véhicules) pour choisir le meilleur compromis métier.
* ** Routage Résilient :** Gestion des points inaccessibles grâce à un système de repli automatique (Fallback point par point) garantissant le tracé de la tournée même en cas d'erreur de l'API cartographique.

---

## 🛠 Stack Technique & Architecture

Le projet est divisé en deux parties communicantes via une API REST (JSON).

### Frontend (Interface Client)
* **Framework :** Angular (Standalone Components, Signals).
* **Cartographie :** Leaflet (Rendu de la carte) & OpenRouteService (API distante).
* **Architecture :** Service-Oriented (logique algorithmique centralisée dans `PlanificationService`).

### Backend (Serveur & Logique Métier)
* **Framework :** Spring Boot (Java).
* **Base de données :** PostgreSQL (Production) / H2 (Tests d'intégration).
* **Architecture :** Clean Architecture / Domain-Driven Design (DDD). Séparation stricte entre les Entités (Base de données) et les Domain Models (Règles métier).
* **Qualité :** Couverture par des tests d'intégration (IT) de bout en bout utilisant `WebTestClient`.

---

##  Algorithmes et Intelligence Artificielle

L'application n'utilise pas de simples calculs d'itinéraires point A vers point B, mais implémente des logiques algorithmiques avancées de type **Cluster-First, Route-Second** pour contourner les limites de calcul.

### 1. La Base : L'algorithme de balayage (Sweep)
Avant le calcul d'itinéraire, les deux stratégies utilisent un tri angulaire (`Math.atan2`) autour de l'entrepôt central. Cela permet de diviser la flotte de camions en "secteurs" géographiques équitables, évitant que les livreurs ne se croisent.

### 2. Stratégie "Grid Strict" (Sectorisation optimisée)
* **Principe :** Le secteur du camion est découpé en paquets et envoyé au solveur mathématique (TSP) d'OpenRouteService.
* **Cas d'usage :** Idéal pour garantir le confort des chauffeurs en créant des "bulles" de livraison propres et sectorisées. Minimise le temps global.

### 3. Stratégie "Greedy Strict" (Glouton sur Matrice)
* **Principe :** L'application télécharge une Matrice de Distances croisées entre tous les points. L'algorithme (codé en TypeScript) parcourt la matrice de manière gloutonne en cherchant toujours le point le plus proche à l'instant T.
* **Cas d'usage :** Idéal pour minimiser drastiquement le kilométrage total (coût de carburant), quitte à créer des routes qui s'entrecroisent.

### ⚙ Contournement des limites d'API (Rate Limiting)
Pour utiliser les API gratuites d'OpenRouteService sur des centaines de points, l'application intègre un système de **Chunking** (découpage en sous-paquets de 35-40 points) et de **Throttling** (pauses asynchrones forcées `setTimeout`) pour assurer la stabilité du calcul sans surcharger les serveurs externes.

---

##  Installation et Lancement

### Prérequis
* Node.js (v18+) et Angular CLI
* Java 17+ et Maven
* Une clé API valide [OpenRouteService](https://openrouteservice.org/)

### Lancement du Backend (Spring Boot)
1. Naviguer dans le dossier backend.
2. Configurer la base de données dans `application.properties`.
3. Lancer le serveur :
   ```bash
   mvn spring-boot:run
