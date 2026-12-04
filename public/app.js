import { registerPlugin } from '@capacitor/core';
const BackgroundGeolocation = registerPlugin('BackgroundGeolocation');

const map = L.map('map').setView([51.6978, 5.3037], 15);
L.tileLayer('https://openstreetmap.org{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const routeLijn = L.polyline([], { color: 'blue', weight: 5 }).addTo(map);

let vorigeLocatie = null;
let totaleAfstandMeters = 0;
let watcherId = null;

function berekenAfstand(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Straal van de aarde in meters
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function startWandeling() {
  watcherId = await BackgroundGeolocation.addWatcher(
    {
      backgroundMessage: "App houdt je wandelafstand bij.",
      backgroundTitle: "Wandeling actief",
      requestPermissions: true,
      stale: false,
      distanceFilter: 5 // Pas updaten bij minimaal 5 meter verplaatsing
    },
    (locatie, error) => {
      if (error) {
        if (error.code === "NOT_AUTHORIZED") {
          alert("Geef 'Altijd toestaan' voor locatie in je telefooninstellingen.");
        }
        return;
      }

      // Negeer onnauwkeurige GPS-punten (> 20 meter afwijking)
      if (locatie.accuracy > 20) return;

      const huidigPunt = [locatie.latitude, locatie.longitude];

      if (vorigeLocatie) {
        const afstand = berekenAfstand(
          vorigeLocatie[0], vorigeLocatie[1],
          huidigPunt[0], huidigPunt[1]
        );
        totaleAfstandMeters += afstand;
        console.log(`Gelopen: ${(totaleAfstandMeters / 1000).toFixed(2)} km`);
      }

      vorigeLocatie = huidigPunt;
      routeLijn.addLatLng(huidigPunt);
      map.panTo(huidigPunt);
    }
  );
}

async function stopWandeling() {
  if (watcherId) {
    await BackgroundGeolocation.removeWatcher({ id: watcherId });
  }
}

async function slaWandelingOp(afstandMeters, routeCoordinaten) {
  await fetch('https://jouw-server.nl', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      afstand: afstandMeters,
      route: routeCoordinaten
    })
  });
}