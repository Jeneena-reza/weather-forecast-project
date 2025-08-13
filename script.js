const API_KEY = "0246349ef2ad7d7edd647c792f4c07fe";

// === DOM references ===
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");
const cityInput = document.getElementById("cityInput");

const cityName = document.querySelector(".cityNameDisplay");
const date = document.querySelector(".date");
const hValue = document.getElementById("HValue");
const wValue = document.getElementById("WValue");

const temp = document.querySelector("#forecast .temperature");
const cond = document.querySelector("#forecast .weather-condition");
const minmax = document.querySelector("#forecast .min-max-temp");

const dayBoxes = document.querySelectorAll(".DaysForecast > div");
let recentCities = [];
const dropdown = document.getElementById("searchDropdown");


// === Helpers ===
function cap(str) {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function kmhFromMs(ms) {
    return Math.round(ms * 3.6);
}
// === UI update functions ===
function updateCurrentWeather(data) {
    console.log(data);
    cityName.textContent = `${data.name}`;
    date.textContent = new Date().toLocaleDateString();

    hValue.innerHTML = `<h3>${data.main.humidity}%</h3><h6>humidity</h6>`;
    wValue.innerHTML = `<h3>${kmhFromMs(data.wind.speed)} km/h</h3><h6>wind speed</h6>`;

    temp.innerHTML = `${Math.round(data.main.temp)}&deg;C`;
    cond.textContent = cap(data.weather[0].description);
    setBackground(data.weather[0].description);
    minmax.innerHTML = `H: ${Math.round(data.main.temp_max)}&deg; - L: ${Math.round(data.main.temp_min)}&deg;`;
}

function updateForecastFrom5Day(forecastData) {
    // Group forecast items by date (YYYY-MM-DD)
    const list = forecastData.list || [];
    const dailyMap = {};
    list.forEach(item => {
        const dateStr = new Date(item.dt * 1000).toISOString().slice(0, 10);
        if (!dailyMap[dateStr]) dailyMap[dateStr] = [];
        dailyMap[dateStr].push(item);
    });

    // skip today's date and take next 5 days
    const todayStr = new Date().toISOString().slice(0, 10);
    const dates = Object.keys(dailyMap).filter(d => d !== todayStr).slice(0, 5);

    const dailyRepresentative = dates.map(d => {
        const items = dailyMap[d];
        // prefer the item at 12:00 if present
        const midday = items.find(it => it.dt_txt && it.dt_txt.includes("12:00:00"));
        return midday || items[Math.floor(items.length / 2)];
    });

    dayBoxes.forEach((box, idx) => {
        const rep = dailyRepresentative[idx];
        if (!rep) {
            // clear if no data
            box.querySelector("h2").textContent = "";
            const img = box.querySelector("img");
            if (img) img.src = "";
            box.querySelectorAll("h3").forEach(h => (h.textContent = ""));
            return;
        }

        const d = new Date(rep.dt * 1000);
        box.querySelector("h2").textContent = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

        const icon = rep.weather[0].icon;
        const imgEl = box.querySelector("img");
        if (imgEl) {
            imgEl.src = `https://openweathermap.org/img/wn/${icon}@2x.png`;
            imgEl.alt = rep.weather[0].description || "";
        }

        const h3s = box.querySelectorAll("h3");
        if (h3s.length >= 3) {
            h3s[0].textContent = `Temperature: ${Math.round(rep.main.temp)}°C`;
            h3s[1].textContent = `Wind Speed: ${kmhFromMs(rep.wind.speed)} km/h`;
            h3s[2].textContent = `Humidity: ${rep.main.humidity}%`;
        }
    });
}

// === Fetching ===
async function fetchWeatherOpenWeather(city) {
    try {

        // Current weather
        const curUrl = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`;
        const curRes = await fetch(curUrl);
        const curData = await curRes.json();
        if (!curRes.ok) {
            if (curRes.status === 401) alert("Invalid API key (401) — check your API_KEY.");
            else if (curRes.status === 404) alert("City not found.");
            else alert(curData.message || `Error ${curRes.status}`);
            temp.textContent = "";
            return;
        }
        updateCurrentWeather(curData);

        // 5 day 
        const fUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`;
        const fRes = await fetch(fUrl);
        const fData = await fRes.json();
        if (!fRes.ok) {
            console.warn("Forecast fetch problem:", fData);
            return;
        }
        updateForecastFrom5Day(fData);
    } catch (err) {
        console.error(err);
        alert("Network error. Check console for details.");
    }
}
// Fetch weather by coordinates
async function fetchWeatherByCoords(lat, lon, updateInput = false) {
    try {
        // Current weather
        const curUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
        const curRes = await fetch(curUrl);
        const curData = await curRes.json();
        if (!curRes.ok) {
            alert(curData.message || `Error ${curRes.status}`);
            return;
        }
        updateCurrentWeather(curData);

        //update the search box with current location name
        if (updateInput) {
            cityInput.value = curData.name;
            saveCityToHistory(curData.name);
        }

        // Forecast
        const fUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
        const fRes = await fetch(fUrl);
        const fData = await fRes.json();
        if (!fRes.ok) {
            console.warn("Forecast fetch problem:", fData);
            return;
        }
        updateForecastFrom5Day(fData);
    } catch (err) {
        console.error(err);
        alert("Network error.");
    }
}

// Save a city to dropdown list
function saveCityToHistory(city) {
    city = city.trim();
    if (!city) return;

    // Remove if already in list
    recentCities = recentCities.filter(c => c.toLowerCase() !== city.toLowerCase());

    // Add to start
    recentCities.unshift(city);

    // Limit to 5 most recent
    if (recentCities.length > 5) {
        recentCities.pop();
    }

    renderDropdown();
}

// Render the dropdown list
function renderDropdown() {
    const dropdown = document.getElementById("searchDropdown");
    dropdown.innerHTML = "";

    if (recentCities.length === 0) {

        return;
    }

    recentCities.forEach(city => {
        const item = document.createElement("div");
        item.textContent = city;
        item.style.cursor = "pointer";
        item.style.padding = "5px";
        item.style.backgroundColor = "#479cfde4";
        item.style.border = "20px";
        item.addEventListener("click", () => {
            cityInput.value = city;
            fetchWeatherOpenWeather(city);
        });
        dropdown.appendChild(item);
    });
}

// === Events ===
searchBtn.addEventListener("click", () => {
    const city = cityInput.value.trim();
    if (!city) {
        alert("Please enter a city name.");
        return;
    }
    fetchWeatherOpenWeather(city);
    saveCityToHistory(city);
});
// Handle location button click
locationBtn.addEventListener("click", () => {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                fetchWeatherByCoords(latitude, longitude, true);
                saveCityToHistory(city);
            },
            (err) => {
                alert("Unable to retrieve location.");
                console.error(err);
            }
        );
    } else {
        alert("Geolocation is not supported by your browser.");
    }
});

// allow Enter key in input
cityInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") searchBtn.click();
});

document.addEventListener("DOMContentLoaded", () => {

    // Optionally load last searched city to input
    if (recentCities.length > 0) {
        cityInput.value = recentCities[0];
        fetchWeatherOpenWeather(cityInput.value);
    } else {
        const defaultCity = "London";
        fetchWeatherOpenWeather(defaultCity);
    }

    renderDropdown();
});


searchBtn.addEventListener("mouseenter", () => {
    if (recentCities.length > 0) {
        dropdown.classList.add("visible");
    }
});

searchBtn.addEventListener("mouseleave", (e) => {
    // Use a timeout so user can move mouse into dropdown
    setTimeout(() => {
        if (!dropdown.matches(':hover') && !searchBtn.matches(':hover')) {
            dropdown.classList.remove("visible");
        }
    }, 200);
});

dropdown.addEventListener("mouseleave", () => {
    dropdown.classList.remove("visible");
});

function setBackground(condition) {
    const body = document.body; // or a main container div

    // Clear previous background classes
    body.classList.remove("sunny-bg", "cloudy-bg", "rainy-bg", "snowy-bg", "stormy-bg", "default-bg");

    // Map weather conditions to classes
    condition = condition.toLowerCase();
    if (condition.includes("rain")) {
        body.classList.add("rainy-bg");
    } else if (condition.includes("cloud")) {
        body.classList.add("cloudy-bg");
    } else if (condition.includes("sun") || condition.includes("clear")) {
        body.classList.add("sunny-bg");
    } else {
        body.classList.add("default-bg");
    }
}