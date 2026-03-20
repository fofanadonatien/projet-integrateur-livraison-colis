import { circleMarker, CircleMarker } from 'leaflet';

export function getCircleMarker(latlng: [number, number], color: string): CircleMarker {
    return circleMarker(latlng, {
        radius: 6,
        fillColor: color,
        color: '#fff',
        weight: 1,
        opacity: 1,
        fillOpacity: 0.8
    }).bindPopup(`Point: ${latlng[0].toFixed(4)}, ${latlng[1].toFixed(4)}`);
}