import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Adresse } from '../data/adresse';
import { Carto } from './carto';
import { LatLngTuple } from 'leaflet';
import { CommandeResponse } from '../data/commande';

export interface AlgoResult {
  algoName: string; distanceKm: number; durationH: number; nbVehicules: number; nbPoints: number;savedTourneesIds?: number[];
}

@Injectable({ providedIn: 'root' })
export class PlanificationService {
  private carto = inject(Carto);
  private _httpClient = inject(HttpClient);

  public adresses = signal<readonly Adresse[]>([]);
  public currentRoutes = signal<ReadonlyArray<ReadonlyArray<LatLngTuple>>>([]);
  public resultStandard = signal<AlgoResult | null>(null);
  public resultGreedy = signal<AlgoResult | null>(null);
  public uiMessage = signal<{text: string, type: 'error'|'info'|'success'} | null>(null);

  private async sauvegarderTournee(algorithme: string, distanceKm: number, tempsHeure: number, livraisonIds: number[]): Promise<number | null> {
    try {
      const request = {
        algorithme: algorithme,
        distanceKm: distanceKm,
        tempsHeure: tempsHeure,
        statut: "EN_COURS",
        journeeId: 1,
        livraisonIds: livraisonIds
      };

      const res = await firstValueFrom(this._httpClient.post<any>('/api/tournee', request));
      console.log(`Tournée ${algorithme} sauvegardée (ID: ${res.id})`);
      return res.id;
    } catch (e) {
      console.error("Erreur lors de la sauvegarde de la tournée :", e);
      return null;
    }
  }

  // ---------------------------------------------------------
  // 1. TÉLÉCHARGEMENT DEPUIS LA BDD ET SÉLECTION ALÉATOIRE
  // ---------------------------------------------------------
  public async chargerAdressesDepuisBDD(nbPointsDemandes: number) {
    console.log(`\n --- TÉLÉCHARGEMENT DES COMMANDES DEPUIS LE BACKEND ---`);
    this.currentRoutes.set([]);
    this.resultStandard.set(null);
    this.resultGreedy.set(null);
    this.adresses.set([]);
    this.uiMessage.set({ text: "Récupération des commandes en cours...", type: 'info' });

    try {
      // 1. Appel HTTP via le Proxy (URL relative)
      const req$ = this._httpClient.get<CommandeResponse[]>('/api/commandes');
      const commandes = await firstValueFrom(req$);

      // 2. Extraction des adresses uniques (pour éviter les doublons GPS)
      const adressesUniques: Adresse[] = [];
      const adressesDejaVues = new Set<number>();

      for (const cmd of commandes) {
        if (cmd.client?.adresse) {
          const adrBDD = cmd.client.adresse;

          if (!adressesDejaVues.has(adrBDD.id)) {
            adressesDejaVues.add(adrBDD.id);
            adressesUniques.push({
              lat: adrBDD.latitude,
              lng: adrBDD.longitude,
              name: adrBDD.rue,
              city: adrBDD.ville,
              postCode: ''
            });
          }
        }
      }

      // 3. Sélection "Au Hasard" du nombre de points demandés (ex: 50)
      // On mélange le tableau de manière aléatoire
      const adressesMelangees = [...adressesUniques].sort(() => Math.random() - 0.5);

      // On garde uniquement les N premiers éléments du tableau mélangé
      const adressesAffichees = adressesMelangees.slice(0, nbPointsDemandes);

      // 4. Mise à jour du Signal pour affichage sur la carte
      this.adresses.set(adressesAffichees);

      console.log(` Succès : ${commandes.length} commandes récupérées.`);
      console.log(` Sélection : ${adressesAffichees.length} adresses aléatoires affichées.`);

      this.uiMessage.set({ text: `${adressesAffichees.length} adresses chargées aléatoirement !`, type: 'success' });
      setTimeout(() => this.uiMessage.set(null), 3000);

    } catch (e) {
      console.error(` Erreur de connexion au Backend Spring Boot :`, e);
      this.uiMessage.set({ text: "Erreur de connexion (Le backend est-il lancé ?)", type: 'error' });
    }
  }

  // ---------------------------------------------------------
  // 2. ALGO GRID STRICT
  // ---------------------------------------------------------
  public async runGridStrategy(nbVehicules: number, maxTime: number) {
    const toutesLesAdresses = this.adresses();
    if (toutesLesAdresses.length < 2) return;

    // --- NETTOYAGE DES ANCIENS TRACÉS ---
    this.currentRoutes.set([]);       // Efface les traits sur la carte

    // -----

    console.log(`\n --- DÉBUT ALGORITHME GRID STRICT (SWEEP) ---`);
    console.log(` Points totaux : ${toutesLesAdresses.length} |  Véhicules FORCÉS : ${nbVehicules}`);
    this.uiMessage.set({ text: "Calcul Grid Strict en cours...", type: 'info' });

    const depot = toutesLesAdresses[toutesLesAdresses.length - 1];
    const clients = [...toutesLesAdresses.slice(0, -1)];


    clients.sort((a, b) => {
      const angleA = Math.atan2(a.lat - depot.lat, a.lng - depot.lng);
      const angleB = Math.atan2(b.lat - depot.lat, b.lng - depot.lng);
      return angleA - angleB;
    });

    const nbClientsParVehicule = Math.ceil(clients.length / nbVehicules);
    const allRoutes: ReadonlyArray<LatLngTuple>[] = [];
    let totalDist = 0, totalTime = 0;

    for (let v = 0; v < nbVehicules; v++) {
      const clientsDuVehicule = clients.slice(v * nbClientsParVehicule, (v + 1) * nbClientsParVehicule);
      if (clientsDuVehicule.length === 0) continue;

      console.log(` Véhicule ${v + 1} : Attribution de ${clientsDuVehicule.length} clients.`);

      const paquets = [];
      for (let i = 0; i < clientsDuVehicule.length; i += 35) {
        paquets.push(clientsDuVehicule.slice(i, i + 35));
      }

      const routeCoords: [number, number][] = [];
      let parkingDepart = depot;

      for (let p = 0; p < paquets.length; p++) {
        try {
          console.log(`    ORS Optimize en cours pour le paquet ${p+1}/${paquets.length}...`);
          await new Promise(r => setTimeout(r, 1000));
          const opt = await this.carto.optimize({
            nbVehicules: 1, maxTimePerVehicule: maxTime, adresses: paquets[p], parking: parkingDepart
          });

          console.log(`    Optimisation réussie pour le paquet ${p+1}.`);
          const route = opt.routes[0];


          totalDist += route.cost / 100;
          totalTime += route.duration / 3600;

          routeCoords.push(...route.steps.map(s => s.location as [number, number]));
          const lastStep = route.steps[route.steps.length - 1].location;
          parkingDepart = { lng: lastStep[0], lat: lastStep[1] } as Adresse;
        } catch(e) {
          console.error(` Erreur ORS sur le paquet ${p+1} du véhicule ${v+1}`, e);
        }
      }

      routeCoords.push([depot.lng, depot.lat]);

      console.log(`    Dessin de la route GPS pour le véhicule ${v + 1}...`);
      let routeDessinee: LatLngTuple[] = [];
      for (let i = 0; i < routeCoords.length - 1; i += 40) {
        const segment = routeCoords.slice(i, i + 41);
        try {
          await new Promise(r => setTimeout(r, 500));
          routeDessinee.push(...await this.carto.getDirections(segment));
        } catch {
          console.warn(`    Tracé GPS introuvable pour la portion globale. Résolution point par point en cours...`);
          // SOLUTION IMPLÉMENTÉE ICI : Résolution par paire
          for (let j = 0; j < segment.length - 1; j++) {
            const pair = [segment[j], segment[j+1]];
            try {
              await new Promise(r => setTimeout(r, 800)); // Délai de 800ms pour éviter le blocage de l'API
              routeDessinee.push(...await this.carto.getDirections(pair));
            } catch {
              console.warn(`      Tracé impossible entre le point ${j} et ${j+1}. Ligne droite utilisée uniquement ici.`);
              routeDessinee.push([pair[0][1], pair[0][0]] as LatLngTuple); // Point A
              routeDessinee.push([pair[1][1], pair[1][0]] as LatLngTuple); // Point B en ligne droite
            }
          }
        }
      }
      allRoutes.push(routeDessinee);
      console.log(` Véhicule ${v + 1} terminé.`);
    }

    this.currentRoutes.set(allRoutes);

    // Sauvegarde en base
    const savedId = await this.sauvegarderTournee("GRID", totalDist, totalTime, []);

    this.resultStandard.set({
      algoName: "Grid Strict",
      distanceKm: totalDist,
      durationH: totalTime,
      nbVehicules: allRoutes.length,
      nbPoints: clients.length,
      savedTourneesIds: savedId ? [savedId] : []
    });
    console.log(` BILAN GRID : ${allRoutes.length} routes créées | Dist: ${totalDist.toFixed(2)} km | Temps roulage: ${totalTime.toFixed(2)} h.`);
    this.uiMessage.set({ text: "Grid Strict terminé et sauvegardé !", type: 'success' });
  }

  // ---------------------------------------------------------
  // 3. ALGO GREEDY STRICT (Sweep Algorithm)
  // ---------------------------------------------------------
  public async runGreedyStrategy(nbVehicules: number) {
    const toutesLesAdresses = this.adresses();
    if (toutesLesAdresses.length < 2) return;
    // --- NETTOYAGE DES ANCIENS TRACÉS ---
    this.currentRoutes.set([]);       // Efface les traits sur la carte



    console.log(`\n --- DÉBUT ALGORITHME GREEDY STRICT (SWEEP) ---`);
    console.log(` Points totaux : ${toutesLesAdresses.length} |  Véhicules FORCÉS : ${nbVehicules}`);
    this.uiMessage.set({ text: "Calcul Greedy Strict en cours...", type: 'info' });

    const depot = toutesLesAdresses[toutesLesAdresses.length - 1];
    const clients = [...toutesLesAdresses.slice(0, -1)];


    clients.sort((a, b) => {
      const angleA = Math.atan2(a.lat - depot.lat, a.lng - depot.lng);
      const angleB = Math.atan2(b.lat - depot.lat, b.lng - depot.lng);
      return angleA - angleB;
    });

    const nbClientsParVehicule = Math.ceil(clients.length / nbVehicules);
    const allRoutes: ReadonlyArray<LatLngTuple>[] = [];
    let totalDist = 0, totalTime = 0;

    for (let v = 0; v < nbVehicules; v++) {
      const clientsDuVehicule = clients.slice(v * nbClientsParVehicule, (v + 1) * nbClientsParVehicule);
      if (clientsDuVehicule.length === 0) continue;

      console.log(` Véhicule ${v + 1} : Attribution de ${clientsDuVehicule.length} clients.`);

      const paquets = [];
      for (let i = 0; i < clientsDuVehicule.length; i += 40) {
        paquets.push(clientsDuVehicule.slice(i, i + 40));
      }

      const routeCoords: [number, number][] = [[depot.lng, depot.lat]];
      let pointActuel = depot;

      for (let p = 0; p < paquets.length; p++) {
        const paquet = paquets[p];
        const pointsAPI = [pointActuel, ...paquet];

        try {
          console.log(`    Téléchargement de la Matrice ORS pour le paquet ${p+1}/${paquets.length}...`);
          await new Promise(r => setTimeout(r, 1000));
          const matrix = await this.carto.getDistanceMatrixFromOrs(pointsAPI);
          console.log(`    Matrice récupérée ! Calcul glouton local en cours...`);

          const unassigned = new Set(Array.from({length: paquet.length}, (_, idx) => idx + 1));
          let currentLocIdx = 0;

          while(unassigned.size > 0) {
            let bestNext = -1; let minTime = Infinity;

            for(const job of unassigned) {
              const time = matrix.times[currentLocIdx][job];
              if(time < minTime) {
                minTime = time;
                bestNext = job;
              }
            }

            if(bestNext !== -1) {
              const addr = pointsAPI[bestNext];
              routeCoords.push([addr.lng, addr.lat]);


              totalTime += minTime / 3600;

              const d = matrix.distances[currentLocIdx][bestNext];
              totalDist += (d > 100) ? d / 1000 : d;

              unassigned.delete(bestNext);
              currentLocIdx = bestNext;
              pointActuel = addr;
            }
          }


          const dReturn = matrix.distances[currentLocIdx][0];
          totalDist += (dReturn > 100) ? dReturn / 1000 : dReturn;

          const tReturn = matrix.times[currentLocIdx][0];
          totalTime += tReturn / 3600;

        } catch(e) {
          console.error(` Erreur Matrice sur le paquet ${p+1}`, e);
        }
      }

      routeCoords.push([depot.lng, depot.lat]);

      console.log(`    Dessin de la route GPS pour le véhicule ${v + 1}...`);
      let routeDessinee: LatLngTuple[] = [];
      for(let i = 0; i < routeCoords.length - 1; i += 40) {
        const segment = routeCoords.slice(i, i + 41);
        try {
          await new Promise(r => setTimeout(r, 500));
          routeDessinee.push(...await this.carto.getDirections(segment));
        } catch {
          console.warn(`    Tracé GPS introuvable pour la portion globale. Résolution point par point en cours...`);
          // SOLUTION IMPLÉMENTÉE ICI AUSSI : Résolution par paire
          for (let j = 0; j < segment.length - 1; j++) {
            const pair = [segment[j], segment[j+1]];
            try {
              await new Promise(r => setTimeout(r, 800)); // Délai de 800ms pour éviter le blocage API
              routeDessinee.push(...await this.carto.getDirections(pair));
            } catch {
              console.warn(`      Tracé impossible entre le point ${j} et ${j+1}. Ligne droite utilisée uniquement ici.`);
              routeDessinee.push([pair[0][1], pair[0][0]] as LatLngTuple); // Point A
              routeDessinee.push([pair[1][1], pair[1][0]] as LatLngTuple); // Point B en ligne droite
            }
          }
        }
      }
      allRoutes.push(routeDessinee);
      console.log(` Véhicule ${v + 1} terminé.`);
    }

    this.currentRoutes.set(allRoutes);
    const savedId = await this.sauvegarderTournee("GREEDY", totalDist, totalTime, []);

    this.resultGreedy.set({
      algoName: "Greedy Strict",
      distanceKm: totalDist,
      durationH: totalTime,
      nbVehicules: allRoutes.length,
      nbPoints: clients.length,
      savedTourneesIds: savedId ? [savedId] : []
    });
    console.log(` BILAN GREEDY : ${allRoutes.length} routes créées | Dist: ${totalDist.toFixed(2)} km | Temps roulage: ${totalTime.toFixed(2)} h.`);
    this.uiMessage.set({ text: "Greedy Strict terminé et sauvegardé !", type: 'success' });
  }
}
