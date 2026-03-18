import { inject, Injectable, signal } from '@angular/core';
import { Adresse } from '../data/adresse';
import { Carto } from './carto';
import { LatLngTuple } from 'leaflet';

export interface AlgoResult {
  algoName: string; distanceKm: number; durationH: number; nbVehicules: number; nbPoints: number;
}

@Injectable({ providedIn: 'root' })
export class PlanificationService {
  private carto = inject(Carto);

  public adresses = signal<readonly Adresse[]>([]);
  public currentRoutes = signal<ReadonlyArray<ReadonlyArray<LatLngTuple>>>([]);
  public resultStandard = signal<AlgoResult | null>(null);
  public resultGreedy = signal<AlgoResult | null>(null);
  public uiMessage = signal<{text: string, type: 'error'|'info'|'success'} | null>(null);

  // ---------------------------------------------------------
  // 1. GÉNÉRATION 100% DYNAMIQUE (Zone Restreinte Urbaine)
  // ---------------------------------------------------------
  public async genererAdresses(nbPoints: number) {
    console.log(`\n --- DÉBUT DE LA GÉNÉRATION DE ${nbPoints} POINTS ---`);
    this.currentRoutes.set([]);      // Efface les traits sur la carte
    this.resultStandard.set(null);   // Efface le tableau de score Grid
    this.resultGreedy.set(null);     // Efface le tableau de score Greedy
    this.adresses.set([]);
    this.uiMessage.set({ text: "Génération en cours...", type: 'info' });

    const minLat = 45.12; 
    const maxLat = 45.26; // <-- Étendu vers le Nord
    const minLng = 5.63;  // <-- Ajusté vers l'Ouest
    const maxLng = 5.84;  // <-- Étendu vers l'Est (Montbonnot)
    
    // Nouvelle zone : hyper-centre de Grenoble
    const points = Array.from({ length: nbPoints }, () => ({
      lat: Math.random() * (maxLat - minLat) + minLat, 
      lng: Math.random() * (maxLng - minLng) + minLng
    }));
    
    try {
      console.log(`📡 Appel à l'API pour trouver les adresses réelles...`);
      const adressesGenerees = await this.carto.getAdressesFromCoordinates(points);
      this.adresses.set(adressesGenerees); 
      
      console.log(` Succès : ${adressesGenerees.length} adresses trouvées.`);
      console.log(` Le dépôt (dernier point) sera :`, adressesGenerees[adressesGenerees.length - 1]);
      
      this.uiMessage.set({ text: `${adressesGenerees.length} points générés.`, type: 'success' });
      setTimeout(() => this.uiMessage.set(null), 3000);
    } catch (e) {
      console.error(` Erreur lors de la génération :`, e);
      this.uiMessage.set({ text: "Erreur de génération", type: 'error' });
    }
  }

  // ---------------------------------------------------------
  // 2. ALGO GRID STRICT (Sweep Algorithm)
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
          
          
          totalDist += route.cost / 1000; 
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
             console.warn(`    Tracé GPS introuvable pour une portion (lignes droites utilisées).`);
             routeDessinee.push(...segment.map(c => [c[1], c[0]] as LatLngTuple));
          }
      }
      allRoutes.push(routeDessinee);
      console.log(` Véhicule ${v + 1} terminé.`);
    }

    this.currentRoutes.set(allRoutes);
    this.resultStandard.set({ algoName: "Grid Strict", distanceKm: totalDist, durationH: totalTime, nbVehicules: allRoutes.length, nbPoints: clients.length });
    console.log(` BILAN GRID : ${allRoutes.length} routes créées | Dist: ${totalDist.toFixed(2)} km | Temps roulage: ${totalTime.toFixed(2)} h.`);
    this.uiMessage.set({ text: "Grid Strict terminé !", type: 'success' });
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
    console.log(`📦 Points totaux : ${toutesLesAdresses.length} | 🚚 Véhicules FORCÉS : ${nbVehicules}`);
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
             console.warn(`    Tracé GPS introuvable pour une portion (lignes droites utilisées).`);
             routeDessinee.push(...segment.map(c => [c[1], c[0]] as LatLngTuple));
          }
      }
      allRoutes.push(routeDessinee);
      console.log(` Véhicule ${v + 1} terminé.`);
    }

    this.currentRoutes.set(allRoutes);
    this.resultGreedy.set({ algoName: "Greedy Strict", distanceKm: totalDist, durationH: totalTime, nbVehicules: allRoutes.length, nbPoints: clients.length });
    console.log(` BILAN GREEDY : ${allRoutes.length} routes créées | Dist: ${totalDist.toFixed(2)} km | Temps roulage: ${totalTime.toFixed(2)} h.`);
    this.uiMessage.set({ text: "Greedy Strict terminé !", type: 'success' });
  }
}