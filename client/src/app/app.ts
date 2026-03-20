import { Component, inject, computed } from '@angular/core';
import { PlanificationService } from './services/planification.service';
import { PlanificationControlComponent } from './components/planification-control/planification-control';
import { LeafletModule } from '@bluehalo/ngx-leaflet';
import { polyline, tileLayer, Layer, Map, rectangle } from 'leaflet';
import { getCircleMarker } from './utils/marker';
import { CommonModule } from '@angular/common';
import {ComparaisonTable} from './components/comparaison-table/comparaison-table';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [PlanificationControlComponent, LeafletModule, CommonModule, ComparaisonTable],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected planif = inject(PlanificationService);
  protected options = { zoom: 12, center: [45.188, 5.724] as any };

  // Recalcul automatique de la carte dès qu'un Signal change
  protected layers = computed<Layer[]>(() => {
    const mapLayers: Layer[] = [ tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png') ];

    const bounds = [[45.12, 5.63], [45.26, 5.84]] as L.LatLngBoundsLiteral;
    mapLayers.push(rectangle(bounds, {
      color: 'blue',       // Bordure bleue
      weight: 2,           // Épaisseur du trait
      fillColor: 'blue',   // Remplissage bleu
      fillOpacity: 0.05,   // Très transparent pour ne pas cacher la carte
      dashArray: '5, 5'    // Bordure en pointillés (optionnel, pour faire joli)
    }));

    const adressesActuelles = this.planif.adresses();

    adressesActuelles.forEach((a, i) => {

      const isDepot = i === adressesActuelles.length - 1;
      mapLayers.push(getCircleMarker([a.lat, a.lng], isDepot ? 'black' : 'blue'));
    });

    const colors = ['red', 'blue', 'green', 'orange', 'purple', 'magenta', 'darkred', 'darkblue', 'darkgreen', 'cadetblue', 'chocolate', 'crimson', 'darkcyan', 'darkgoldenrod', 'darkviolet', 'deeppink', 'indigo', 'maroon', 'navy', 'olive', 'teal'];
    this.planif.currentRoutes().forEach((r, i) => {
      mapLayers.push(polyline([...r], { color: colors[i % colors.length], weight: 4 }));
    });

    return mapLayers;
  });

  protected onMapReady(map: Map): void {

    setTimeout(() => map.invalidateSize(), 200);
  }



  protected async handleGenerate(nb: number) {
    await this.planif.chargerAdressesDepuisBDD(nb);
  }

  protected async handleGrid(event: {vehicles: number}) {

    await this.planif.runGridStrategy(event.vehicles, 100000);
  }

  protected async handleGreedy(event: {vehicles: number}) {
    await this.planif.runGreedyStrategy(event.vehicles);
  }
}
