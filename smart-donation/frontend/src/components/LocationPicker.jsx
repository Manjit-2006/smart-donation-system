import { useEffect, useRef, useState } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './LocationPicker.css';

const DEFAULT_CENTER = [12.9716, 77.5946];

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

function formatFeature(feature) {
    const properties = feature.properties || {};
    const street = [properties.housenumber, properties.street].filter(Boolean).join(' ');
    const parts = [
        properties.name,
        street,
        properties.district,
        properties.city || properties.town || properties.village || properties.county,
        properties.state,
        properties.postcode,
        properties.country,
    ].filter(Boolean);

    return [...new Set(parts)].join(', ');
}

function getFeatureLocation(feature) {
    const properties = feature.properties || {};
    const [lon, lat] = feature.geometry.coordinates;

    return {
        city: properties.city || properties.town || properties.village || properties.county || '',
        state: properties.state || '',
        postcode: properties.postcode || '',
        lat,
        lon,
    };
}

export default function LocationPicker({
    label,
    value,
    pincode,
    onChange,
    onLocationSelect,
    required = false,
    inputClassName = 'field-input no-icon',
    labelClassName = 'field-label',
    id,
}) {
    const [results, setResults] = useState({ query: '', features: [], loading: false });
    const [center, setCenter] = useState(DEFAULT_CENTER);
    const [zoom, setZoom] = useState(5);
    const [status, setStatus] = useState('');
    const skipSearchValue = useRef('');
    const searchController = useRef(null);

    useEffect(() => {
        const search = (value || '').trim();
        if (search.length < 1) return undefined;
        if (skipSearchValue.current === search) {
            skipSearchValue.current = '';
            return undefined;
        }

        const controller = new AbortController();
        searchController.current?.abort();
        searchController.current = controller;
        const searchLocations = async () => {
            try {
                const url = new URL('https://photon.komoot.io/api/');
                url.searchParams.set('q', search);
                url.searchParams.set('limit', '5');
                const response = await fetch(url, { signal: controller.signal });
                if (!response.ok) throw new Error(`Location search failed (${response.status}).`);
                const data = await response.json();
                setResults({ query: search, features: data.features || [], loading: false, source: 'address' });
                setStatus('');
            } catch (error) {
                if (error.name !== 'AbortError') {
                    setResults({ query: search, features: [], loading: false, source: 'address' });
                    setStatus(error.message || 'Could not search locations. Check your connection and try again.');
                }
            }
        };
        searchLocations();

        return () => {
            controller.abort();
            if (searchController.current === controller) searchController.current = null;
        };
    }, [value]);

    const searchPincode = async () => {
        const search = (pincode || '').trim();
        if (!/^\d{6}$/.test(search)) {
            setStatus('Enter a valid 6-digit pincode to search the map.');
            return;
        }

        searchController.current?.abort();
        const controller = new AbortController();
        searchController.current = controller;
        setResults({ query: search, features: [], loading: true, source: 'pincode' });
        setStatus('');

        try {
            const url = new URL('https://photon.komoot.io/api/');
            url.searchParams.set('q', search);
            url.searchParams.set('limit', '5');
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error(`Pincode search failed (${response.status}).`);
            const data = await response.json();
            setResults({ query: search, features: data.features || [], loading: false, source: 'pincode' });
            if (!data.features?.length) setStatus('No locations found for this pincode. Try another pincode or search by address.');
        } catch (error) {
            if (error.name !== 'AbortError') {
                setResults({ query: search, features: [], loading: false, source: 'pincode' });
                setStatus(error.message || 'Could not search this pincode. Check your connection and try again.');
            }
        } finally {
            if (searchController.current === controller) searchController.current = null;
        }
    };

    const applyLocation = (feature, fallbackCoordinates) => {
        const location = getFeatureLocation(feature);
        const labelText = formatFeature(feature) || fallbackCoordinates;
        if (!labelText) return;

        searchController.current?.abort();
        skipSearchValue.current = labelText;
        setResults({ query: labelText, features: [], loading: false, source: 'address' });
        setStatus('');
        onChange(labelText);
        setCenter([location.lat, location.lon]);
        setZoom(15);
        onLocationSelect?.(location);
    };

    const reverseGeocode = async (lat, lon) => {
        setCenter([lat, lon]);
        setZoom(15);
        setStatus('Finding this address…');
        try {
            const url = new URL('https://photon.komoot.io/reverse');
            url.searchParams.set('lat', String(lat));
            url.searchParams.set('lon', String(lon));
            url.searchParams.set('limit', '1');
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Address lookup failed (${response.status}).`);
            const data = await response.json();
            const feature = data.features?.[0];
            if (!feature) throw new Error('No address found at this point. Search for a nearby place instead.');
            applyLocation(feature, `${lat.toFixed(5)}, ${lon.toFixed(5)}`);
        } catch (error) {
            setStatus(error.message || 'Could not find an address for this point.');
        }
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            setStatus('Location detection is not supported by this browser.');
            return;
        }

        setStatus('Detecting your current location…');
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => reverseGeocode(coords.latitude, coords.longitude),
            error => {
                const messages = {
                    1: 'Location permission was denied. Allow location access in your browser and try again.',
                    2: 'Your current location could not be determined. Try again or search for an address.',
                    3: 'Location detection timed out. Try again or search for an address.',
                };
                setStatus(messages[error.code] || 'Could not detect your current location.');
            },
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
        );
    };

    return (
        <div className="location-picker">
            {label && <label className={labelClassName} htmlFor={id}>{label}{required && ' *'}</label>}
            <div className="location-picker-controls">
                <div className="location-picker-input-wrap">
                    <input
                        id={id}
                        type="search"
                        className={inputClassName}
                        placeholder="Search address, area, or landmark"
                        value={value || ''}
                        onChange={event => {
                            const search = event.target.value.trim();
                            setStatus('');
                            setResults({
                                query: search,
                                features: [],
                                loading: search.length > 0,
                                source: 'address',
                            });
                            onChange(event.target.value);
                        }}
                        required={required}
                        autoComplete="street-address"
                    />
                    {(results.source === 'address' && results.query === (value || '').trim()
                        || results.source === 'pincode' && results.query === (pincode || '').trim())
                        && (results.loading || results.features.length > 0) && (
                        <ul className="location-search-results">
                            {results.loading && <li className="location-search-message" role="status">Searching locations...</li>}
                            {results.features.map((feature, index) => (
                                <li key={`${feature.geometry.coordinates.join(',')}-${index}`}>
                                    <button
                                        type="button"
                                        onClick={() => applyLocation(feature)}
                                    >
                                        {formatFeature(feature)}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="location-picker-actions">
                    <button type="button" className="location-current-button" onClick={useCurrentLocation}>
                        Use current location
                    </button>
                    {pincode !== undefined && (
                        <button
                            type="button"
                            className="location-pincode-search"
                            onClick={searchPincode}
                            disabled={!/^\d{6}$/.test((pincode || '').trim())}
                        >
                            Find pincode on map
                        </button>
                    )}
                </div>
            </div>
            {status && <p className="location-picker-status" role="status">{status}</p>}
            <div className="location-map">
                <MapContainer center={center} zoom={zoom} scrollWheelZoom>
                    <MapViewport center={center} zoom={zoom} />
                    <MapClickHandler onPick={reverseGeocode} />
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {zoom > 5 && <CircleMarker center={center} radius={8} pathOptions={{ color: '#0f9f6f' }} />}
                </MapContainer>
                <span className="location-map-hint">Click the map to choose a location</span>
            </div>
        </div>
    );
}
