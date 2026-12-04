import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

function MapViewport({ center, zoom }) {
    const map = useMap();

    useEffect(() => {
        map.setView(center, zoom);
    }, [center, map, zoom]);

    return null;
}

function MapClickHandler({ onPick }) {
    useMapEvents({
        click(event) {
            onPick(event.latlng.lat, event.latlng.lng);
        },
    });

    return null;
}

export default function InteractiveMap({ center, zoom, onPick }) {
    return (
        <MapContainer center={center} zoom={zoom} scrollWheelZoom>
            <MapViewport center={center} zoom={zoom} />
            <MapClickHandler onPick={onPick} />
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {zoom > 5 && <CircleMarker center={center} radius={8} pathOptions={{ color: '#0f9f6f' }} />}
        </MapContainer>
    );
}
