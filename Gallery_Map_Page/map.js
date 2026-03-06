mapboxgl.accessToken = 'fill access token';

const map = new mapboxgl.Map({
    container: 'map',
    center: [7.7847, 46.9833], 
    zoom: 7 
});

map.on('load', () => {
    fetch('photos.json')
        .then(response => response.json())
        .then(data => {
            const photos = data.photos;

            const geojson = {
                type: 'FeatureCollection',
                features: photos.map(photo => ({
                    type: 'Feature',
                    geometry: {
                        type: 'Point',
                        coordinates: [photo.gps_coordinates.longitude, photo.gps_coordinates.latitude]
                    },
                    properties: {
                        title: photo.title,
                        description: photo.description,
                        path: photo.path,
                        datetime: photo.datetime
                    }
                }))
            };

            //cluster
            map.addSource('photos', {
                type: 'geojson',
                data: geojson,
                cluster: true,
                clusterMaxZoom: 14, 
                clusterRadius: 50 //obvod pre cluster
            });

            //cluster vrstva
            map.addLayer({
                id: 'clusters',
                type: 'circle',
                source: 'photos',
                filter: ['has', 'point_count'],
                paint: {
                    'circle-color': [
                        'step',
                        ['get', 'point_count'],
                        '#8b6b5c',  //size s
                        10, '#8b6b5c', //size m
                        50, '#8b6b5c' //size l
                    ],
                    'circle-radius': [
                        'step',
                        ['get', 'point_count'],
                        20, 
                        10, 30, 
                        50, 40 
                    ]
                }
            });

            //pridava sa clusters and counter
            map.addLayer({
                id: 'cluster-count',
                type: 'symbol',
                source: 'photos',
                filter: ['has', 'point_count'],
                layout: {
                    'text-field': '{point_count_abbreviated}',
                    'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
                    'text-size': 12
                }
            });

            map.addLayer({
                id: 'unclustered-point',
                type: 'circle',
                source: 'photos',
                filter: ['!', ['has', 'point_count']],
                paint: {
                    'circle-color': '#8b6b5c',
                    'circle-radius': 8,
                    'circle-stroke-width': 2,
                    'circle-stroke-color': '#fff'
                }
            });

            //click event na clustre
            map.on('click', 'clusters', (e) => {
                const features = map.queryRenderedFeatures(e.point, {
                    layers: ['clusters']
                });
                const clusterId = features[0].properties.cluster_id;

                map.getSource('photos').getClusterLeaves(
                    clusterId,
                    Infinity,
                    0,
                    (err, clusterFeatures) => {
                        if (err) return;

                        //pop up html generovanie dynamicke
                        const popupContent = `
                            <div style="display: flex; flex-wrap: wrap; gap: 10px; justify-content: center;">
                                ${clusterFeatures.map(feature => {
                                    const { title, path } = feature.properties;
                                    return `
                                        <div style="flex: 0 1 calc(30% - 10px); text-align: center;">
                                            <img src="${path}" alt="${title}" class="img-thumbnail cluster-photo-clickable" style="cursor: pointer; width: 100%; height: auto;" />
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        `;

                        //pop up pridany do clustera
                        new mapboxgl.Popup({ maxWidth: '600px' })
                            .setLngLat(features[0].geometry.coordinates)
                            .setHTML(popupContent)
                            .addTo(map);

                        setTimeout(() => {
                            const clickablePhotos = document.querySelectorAll('.cluster-photo-clickable');
                            clickablePhotos.forEach((img, index) => {
                                img.addEventListener('click', () => {
                                    const photo = clusterFeatures[index].properties;
                                    displayFullQualityPhoto(photo); 
                                });
                            });
                        }, 100); 
                    }
                );
            });

             map.on('click', 'unclustered-point', (e) => {
                const { title, description, path, datetime } = e.features[0].properties;

                const photo = {
                    title,
                    description,
                    path,
                    datetime
                };
                displayFullQualityPhoto(photo);
            });

            map.on('mouseenter', 'clusters', () => {
                map.getCanvas().style.cursor = 'pointer';
            });
            map.on('mouseleave', 'clusters', () => {
                map.getCanvas().style.cursor = '';
            });
        })
        .catch(error => console.error('Error loading locations:', error));
});

function displayFullQualityPhoto(photo) {
    const fullQualityModalTitle = document.getElementById('fullQualityModalTitle');
    const fullQualityModalBody = document.getElementById('fullQualityModalBody');

    fullQualityModalTitle.textContent = photo.title || 'No Title';
    fullQualityModalBody.innerHTML = `
        <div class="text-center">
            <img src="${photo.path}" alt="${photo.title}" class="img-fluid mb-3" />
            <p>${photo.description || 'No description available.'}</p>
            <p>${photo.datetime || 'No date available.'}</p>
        </div>
    `;

    const fullQualityModal = new bootstrap.Modal(document.getElementById('fullQualityModal'));
    fullQualityModal.show();
}


//toggle route button
let routeVisible = false; //stav viditelnosti buttonu
let routeLayerId = 'route-layer'; 

document.getElementById('toggleRoute').addEventListener('click', () => {
    if (routeVisible) {
        console.log('Removing route...');
        clearAllSegments(); 
        routeVisible = false; 
        document.getElementById('toggleRoute').textContent = 'Zobraziť trasu';
        document.getElementById('distance-info').textContent = ''; 
    } else {
        console.log('Drawing route...');
        drawRoute() 
            .then(() => {
                routeVisible = true;
                document.getElementById('toggleRoute').textContent = 'Skryť trasu'; 
            })
            .catch(error => {
                console.error('Error drawing route:', error);
                alert('Nastala chyba pri kreslení trasy.');
            });
    }
});


function drawRoute() {
    return fetchPhotos() 
        .then((coordinates) => processSegments(coordinates))
        .then(({ totalDistance, failedSegments }) => handleRouteCompletion(totalDistance, failedSegments))
        .catch(error => console.error('Error in drawRoute:', error));
}

function fetchPhotos() {
    return fetch('photos.json')
        .then(response => response.json())
        .then(data => {
            const photos = data.photos
                .filter(photo => photo.gps_coordinates)
                .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

            const coordinates = photos.map(photo => [
                photo.gps_coordinates.longitude,
                photo.gps_coordinates.latitude
            ]);

            if (coordinates.length < 2) {
                throw new Error('Nedostatok bodov na vytvorenie trasy.');
            }

            return coordinates;
        });
}

function processSegments(coordinates) {
    let totalDistance = 0;
    let failedSegments = false;

    const segmentPromises = coordinates.slice(0, -1).map((_, i) => {
        const segment = coordinates.slice(i, i + 2).map(coord => coord.join(',')).join(';');

        return fetchSegment(segment, 'driving')
            .catch(() => fetchSegment(segment, 'walking'))
            .then(data => {
                if (data) {
                    addSegmentToMap(data.geometry.coordinates, '#8A6A5B');
                    totalDistance += data.distance;
                } else {
                    failedSegments = true;
                    console.warn(`Segment ${i}-${i + 1} failed for both driving and walking`);
                }
            });
    });

    return Promise.all(segmentPromises).then(() => ({ totalDistance, failedSegments }));
}

function fetchSegment(segment, mode) {
    const url = `https://api.mapbox.com/directions/v5/mapbox/${mode}/${segment}?geometries=geojson&overview=full&access_token=${mapboxgl.accessToken}`;

    return fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.routes && data.routes.length > 0) {
                return {
                    geometry: data.routes[0].geometry,
                    distance: data.routes[0].distance,
                    mode
                };
            }
            throw new Error(`Segment fetch failed for mode: ${mode}`);
        });
}

function handleRouteCompletion(totalDistance, failedSegments) {
    if (totalDistance > 0) {
        document.getElementById('distance-info').textContent = `Celková dĺžka trasy je ${(totalDistance / 1000).toFixed(2)} km.`;

        if (failedSegments) {
            alert('Niektoré segmenty trasy nebolo možné vykresliť.');
        }
    } else {
        alert('Žiadna trasa nebola nájdená.');
    }
}

function addSegmentToMap(segmentCoordinates, color) {
    const segmentId = `segment-${Math.random().toString(36).substr(2, 9)}`;
    console.log('Adding segment with ID:', segmentId); 
    segmentIds.push(segmentId); 

    map.addSource(segmentId, {
        type: 'geojson',
        data: {
            type: 'Feature',
            geometry: {
                type: 'LineString',
                coordinates: segmentCoordinates
            }
        }
    });

    map.addLayer({
        id: segmentId,
        type: 'line',
        source: segmentId,
        layout: {
            'line-join': 'round',
            'line-cap': 'round'
        },
        paint: {
            'line-color': '#8A6A5B',
            'line-width': 4
        }
    });
}


let segmentIds = [];


function addSegmentToMap(segmentCoordinates, color) {
    const segmentId = `segment-${Math.random().toString(36).substr(2, 9)}`;
    segmentIds.push(segmentId); 

    map.addSource(segmentId, {
        type: 'geojson',
        data: {
            type: 'Feature',
            geometry: {
                type: 'LineString',
                coordinates: segmentCoordinates
            }
        }
    });

    map.addLayer({
        id: segmentId,
        type: 'line',
        source: segmentId,
        layout: {
            'line-join': 'round',
            'line-cap': 'round'
        },
        paint: {
            'line-color': color, 
            'line-width': 4
        }
    });
}

function clearAllSegments() {
    segmentIds.forEach(segmentId => {
        if (map.getLayer(segmentId)) {
            map.removeLayer(segmentId); 
        }
        if (map.getSource(segmentId)) {
            map.removeSource(segmentId); 
        }
    });

    segmentIds = []; 
}



