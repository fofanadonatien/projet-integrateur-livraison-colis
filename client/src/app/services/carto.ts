import { inject, Injectable } from '@angular/core';
import { Adresse } from '../data/adresse';
import { LatLngLiteral, LatLngTuple } from 'leaflet';
import { unparse } from "papaparse";
import { extractAdressesFromApiGouvResponseString } from '../utils/extractAdressesFromApiGouvResponseString';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs'; 
import { OptimizationResult, parseOptimizationResultP, RouteStepBase } from './OptimizationResult';
import { GeoJSONFeatureCollectionSchema, GeoJSONLineStringSchema } from 'zod-geojson';

const cartoURL = 'https://api-adresse.data.gouv.fr';
const orsKey = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6Ijc4MTQyYTExNDAxYTRlMGU5MjY4YTYxYzQwM2MzZDhjIiwiaCI6Im11cm11cjY0In0=';

@Injectable({ providedIn: 'root' })
export class Carto {
  private readonly _httpClient = inject(HttpClient);

  public getAdressesFromCoordinates(L: readonly LatLngLiteral[]): Promise<readonly Adresse[]> {
    const formData = new FormData();
    const csvBlob = new Blob([unparse([...L], { delimiter: ';' })], { type: 'text/csv' });
    formData.append("lon", "lng"); formData.append("columns", "lat"); formData.append("data", csvBlob);
    const req$ = this._httpClient.post(`${cartoURL}/reverse/csv`, formData, { responseType: 'text' });
    return firstValueFrom(req$).then(extractAdressesFromApiGouvResponseString);
  }

 public optimize(params: { nbVehicules: number, maxTimePerVehicule: number, adresses: readonly Adresse[], parking: Adresse }): Promise<OptimizationResult> {
    
    const LVehicules = Array.from({ length: params.nbVehicules }, (_, i) => ({
      id: i + 1, 
      profile: "driving-car",
      start: [params.parking.lng, params.parking.lat],
      end: [params.parking.lng, params.parking.lat]
      
    }));

    const Ljobs = params.adresses.map((a, i) => ({
      id: i + 1, 
      location: [a.lng, a.lat],
      service: 300 
      
    }));

    const req$ = this._httpClient.post('https://api.openrouteservice.org/optimization', 
      { jobs: Ljobs, vehicles: LVehicules }, 
      { headers: { Authorization: orsKey } }
    );
    
    return firstValueFrom(req$).then(parseOptimizationResultP);
  }

  public getDirections(lngLatCoordinates: readonly RouteStepBase['location'][]): Promise<ReadonlyArray<LatLngTuple>> {
    const req$ = this._httpClient.post('https://api.openrouteservice.org/v2/directions/driving-car/geojson', { coordinates: lngLatCoordinates }, { headers: { Authorization: orsKey } });
    return firstValueFrom(req$)
      .then(res => GeoJSONFeatureCollectionSchema.parseAsync(res))
      .then(fc => Promise.all(fc.features.map(f => GeoJSONLineStringSchema.parseAsync(f.geometry))))
      .then(L => L.flatMap(geojson => geojson.coordinates.map(c => [c[1], c[0]] as LatLngTuple)));
  }

  public async getDistanceMatrixFromOrs(points: readonly Adresse[]): Promise<{ distances: number[][]; times: number[][]; }> {
    if (points.length === 0) return { distances: [], times: [] };
    const req$ = this._httpClient.post<any>('https://api.openrouteservice.org/v2/matrix/driving-car', {
        locations: points.map(p => [p.lng, p.lat]), metrics: ['distance', 'duration'], units: 'km'
    }, { headers: { Authorization: orsKey } });
    const res = await firstValueFrom(req$);
    return { distances: res.distances, times: res.durations };
  }
}