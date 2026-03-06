//nadpis
function createTitle(photo) {
  const title = document.createElement('h2');
  title.classList.add('photo-title');
  title.textContent = photo.title || 'No Title';
  return title;
}

//popis
function createDescription(photo) {
  const description = document.createElement('p');
  description.classList.add('photo-description');
  description.textContent = photo.description || 'No description available.';
  return description;
}

//datetime
function createTime(photo) {
  const time = document.createElement('p');
  time.classList.add('photo-time');
  time.textContent = photo.datetime || 'No date available.';
  return time;
}

//vytvori tlacidla
function createPrevButton() {
  const prevButton = document.createElement('button');
  prevButton.classList.add('btn-nav', 'prev', 'btn', 'btn-dark', 'me-3');
  prevButton.innerHTML = '<i class="fas fa-chevron-left"></i>';
  return prevButton;
}

function createNextButton() {
  const nextButton = document.createElement('button');
  nextButton.classList.add('btn-nav', 'next', 'btn', 'btn-dark', 'ms-3');
  nextButton.innerHTML = '<i class="fas fa-chevron-right"></i>';
  return nextButton;
}

function createSlideshowButton() {
    const slideshowButton = document.createElement('button');
    slideshowButton.classList.add('btn', 'btn-primary', 'slideshow-button', 'rounded-circle');
    slideshowButton.innerHTML = '<i class="fas fa-play"></i>'; 
    return slideshowButton;
}


function createLargeImage(photo) {
  const largeImg = document.createElement('img');
  largeImg.src = photo.path; 
  largeImg.alt = photo.title || 'Photo'; 
  largeImg.classList.add('large-img'); 
  return largeImg; 
}

function setupLightboxClose(lightbox) {
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) {
      lightbox.style.display = 'none'; 
      window.location.hash = '';
    }
  });

  Array.from(lightbox.children).forEach((child) => {
    child.addEventListener('click', (event) => {
      event.stopPropagation(); 
    });
  });
}

function updateMap(photo, lightbox) {
  const existingMapWrapper = document.getElementById('mapWrapper');
  if (existingMapWrapper) {
    existingMapWrapper.remove();
  }
  const newMapWrapper = createMap(photo.gps_coordinates);
  lightbox.appendChild(newMapWrapper);
}

function createNavigationButtons(photo, photos, largeImg, title, description, time, lightbox) {
    const navContainer = document.createElement('div');
    navContainer.classList.add('d-flex', 'justify-content-between', 'align-items-center', 'w-100', 'position-absolute', 'px-3', 'top-50');

    const slideshowContainer = document.createElement('div');
    slideshowContainer.classList.add('position-absolute', 'top-28', 'end-0', 'me-3');
    const prevButton = createPrevButton();
    const nextButton = createNextButton();
    const slideshowButton = createSlideshowButton();

    let currentIndex = photos.findIndex((p) => p.filename === photo.filename);
    let slideshowInterval = null;

    function showImage(newIndex) {
        currentIndex = (newIndex + photos.length) % photos.length;
        const currentPhoto = photos[currentIndex];

        largeImg.src = currentPhoto.path;
        largeImg.alt = currentPhoto.title;
        title.textContent = currentPhoto.title;
        description.textContent = currentPhoto.description || 'No description available.';
        time.textContent = currentPhoto.datetime || 'No date available.';

        updateMap(currentPhoto, lightbox);
    }

    function startSlideshow() {
        slideshowButton.querySelector('i').classList.replace('fa-play', 'fa-pause');
        slideshowInterval = setInterval(() => showImage(currentIndex + 1), 3000);
    }

    function stopSlideshow() {
        slideshowButton.querySelector('i').classList.replace('fa-pause', 'fa-play');
        clearInterval(slideshowInterval);
        slideshowInterval = null;
    }

    prevButton.onclick = () => showImage(currentIndex - 1);
    nextButton.onclick = () => showImage(currentIndex + 1);
    slideshowButton.onclick = () => (slideshowInterval ? stopSlideshow() : startSlideshow());

    navContainer.appendChild(prevButton);
    navContainer.appendChild(nextButton);
    slideshowContainer.appendChild(slideshowButton);

    return { navContainer, slideshowContainer };
}

function createLightboxContainer(photo) {
  const lightbox = document.createElement('div');
  lightbox.id = `lightbox-${photo.filename}`;
  lightbox.classList.add('lightbox');
  lightbox.style.display = 'none';
  return lightbox;
}

function createMap(gps_coordinates) {
  const mapWrapper = document.createElement('div');
  mapWrapper.id = 'mapWrapper';

  const mapContainer = document.createElement('div');
  mapContainer.id = 'myMap';
  mapWrapper.appendChild(mapContainer);

  const { latitude, longitude } = gps_coordinates;

  const map = new mapboxgl.Map({
    container: mapContainer,
    center: [longitude, latitude],
    zoom: 13,
  });

  new mapboxgl.Marker()
    .setLngLat([longitude, latitude])
    .setPopup(new mapboxgl.Popup().setText('Photo Location'))
    .addTo(map);

  setTimeout(() => map.resize(), 0);

  return mapWrapper;
}

function createLightbox(photo, photos) {
  const lightbox = createLightboxContainer(photo);
  const largeImg = createLargeImage(photo); // Ensure this function is available
  const title = createTitle(photo);
  const description = createDescription(photo);
  const time = createTime(photo);

  const { navContainer, slideshowContainer } = createNavigationButtons(
    photo,
    photos,
    largeImg,
    title,
    description,
    time,
    lightbox
  );

  const map = createMap(photo.gps_coordinates);

  lightbox.appendChild(largeImg); 
  lightbox.appendChild(navContainer); 
  lightbox.appendChild(slideshowContainer); 
  lightbox.appendChild(title);
  lightbox.appendChild(description); 
  lightbox.appendChild(time); 
  lightbox.appendChild(map); 

  document.body.appendChild(lightbox);

  setupLightboxClose(lightbox);

  return lightbox;
}

function initializeLightboxWithMap(photo, photos) {
    let lightbox = document.getElementById(`lightbox-${photo.filename}`);
    if (!lightbox) {
        lightbox = createLightbox(photo, photos);
    }
    lightbox.style.display = 'flex';

    document.body.classList.add('body-lock');
}

function setupLightboxClose(lightbox) {
    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox) {
            lightbox.style.display = 'none'; 
            window.location.hash = ''; 
            document.body.classList.remove('body-lock');
        }
    });

    Array.from(lightbox.children).forEach((child) => {
        child.addEventListener('click', (event) => {
            event.stopPropagation();
        });
    });
}

function createThumbnail(photo, photos) {
  const container = document.createElement('div');
  container.classList.add('gallery-item');

  const img = document.createElement('img');
  img.src = photo.path;
  img.alt = photo.title;

  container.appendChild(img);

  container.addEventListener('click', (event) => {
    event.preventDefault();
    console.log(`Klik na náhľad: ${photo.filename}`);
    initializeLightboxWithMap(photo, photos);
  });

  return container;
}


//funkcia na real time filter 
function filterPhotos() {
  const filterText = document.getElementById('filterInput').value.toLowerCase();
  const photos = document.querySelectorAll('.gallery-item');
  
  photos.forEach(photo => {
    const title = photo.querySelector('img').alt.toLowerCase(); 
    const description = photo.querySelector('.photo-description') ? photo.querySelector('.photo-description').textContent.toLowerCase() : ''; 

    if (title.includes(filterText) || description.includes(filterText)) {
      photo.style.display = 'block'; //zobrazi sa
    } else {
      photo.style.display = 'none'; //skryje
    }
  });
}

//event listener na input realtime filtra
document.getElementById('filterInput').addEventListener('input', filterPhotos);

fetch('photos.json')
  .then(response => response.json())
  .then(data => {
    const gallery = document.getElementById('gallery');
    const photos = data.photos;

    photos.forEach(photo => {
      console.log(`Vytváram náhľad: ${photo.filename}`);
      const thumbnail = createThumbnail(photo, photos);
      gallery.appendChild(thumbnail);


    });
  })
  .catch(error => console.error('Chyba pri načítaní JSON:', error));


mapboxgl.accessToken = 'fill access token here';



