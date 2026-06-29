const API_BASE = 'https://www.thecocktaildb.com/api/json/v1/1';
const INITIAL_LETTERS = ['a', 'b', 'c', 'd', 'e'];
const MORE_LETTERS = ['f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'];
const MAX_GROUP = 7;
const INSTRUCTION_CROP = 15;
const BATCH_SIZE = 5;

let groupDrinks = [];
let allLoadedDrinks = [];
let nextLetterIdx = 0;
let isLoading = false;
const fetchCache = new Map();

const $ = id => document.getElementById(id);
const searchInput = $('searchInput');
const searchBtn = $('searchBtn');
const homeBtn = $('homeBtn');
const drinksContainer = $('drinksContainer');
const groupList = $('groupList');
const drinkCount = $('drinkCount');
const groupProgress = $('groupProgress');
const loadMoreWrap = $('loadMoreWrap');
const loadMoreBtn = $('loadMoreBtn');
const emptyGroupMsg = $('emptyGroupMsg');
const viewBadge = $('viewBadge');
const modalTitle = $('modalTitle');
const modalBody = $('modalBody');

function truncate(str, len) {
    if (!str) return 'N/A';
    return str.length > len ? str.slice(0, len) + '...' : str;
}

function showAlert(msg) {
    const div = document.createElement('div');
    div.className = 'alert alert-danger alert-dismissible fade show position-fixed top-0 start-50 translate-middle-x mt-3';
    div.style.zIndex = 9999;
    div.innerHTML = `${msg}<button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 3000);
}

async function fetchJSON(url) {
    if (fetchCache.has(url)) return fetchCache.get(url);
    const promise = (async () => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    })();
    fetchCache.set(url, promise);
    return promise;
}

async function fetchByLetter(letter) {
    try {
        const data = await fetchJSON(`${API_BASE}/search.php?f=${letter}`);
        return data.drinks || [];
    } catch {
        return [];
    }
}

function renderSkeletons(count) {
    let html = '';
    for (let i = 0; i < count; i++) {
        html += `
            <div class="col-md-6 col-lg-4">
                <div class="skeleton-card">
                    <div class="skeleton skeleton-img"></div>
                    <div class="skeleton skeleton-line"></div>
                    <div class="skeleton skeleton-line-sm"></div>
                    <div class="skeleton skeleton-btn"></div>
                </div>
            </div>`;
    }
    drinksContainer.innerHTML = html;
}

function createCardHTML(drink) {
    const imgUrl = drink.strDrinkThumb || 'https://via.placeholder.com/300x200?text=No+Image';
    return `
        <div class="col-md-6 col-lg-4">
            <div class="card drink-card h-100">
                <img src="${imgUrl}" class="card-img-top" alt="${drink.strDrink}" loading="lazy">
                <div class="card-body d-flex flex-column">
                    <h5 class="card-title">${drink.strDrink}</h5>
                    <p class="card-text mb-1"><strong>Category:</strong> ${drink.strCategory || 'N/A'}</p>
                    <p class="card-text flex-grow-1"><strong>Instructions:</strong> ${truncate(drink.strInstructions, INSTRUCTION_CROP)}</p>
                    <div class="d-flex gap-2">
                        <button class="btn btn-success btn-sm flex-fill add-group-btn" data-id="${drink.idDrink}">Add to Group</button>
                        <button class="btn btn-outline-info btn-sm flex-fill detail-btn" data-id="${drink.idDrink}">Details</button>
                    </div>
                </div>
            </div>
        </div>`;
}

function displayDrinks(drinks, append) {
    if (!append) {
        drinksContainer.innerHTML = '';
        if (!drinks.length) {
            drinksContainer.innerHTML = '<div class="col-12 text-center py-5"><h4 class="text-muted">No drinks found</h4></div>';
            loadMoreWrap.classList.add('d-none');
            return;
        }
    }
    const html = drinks.map(createCardHTML).join('');
    if (append) {
        drinksContainer.insertAdjacentHTML('beforeend', html);
    } else {
        drinksContainer.innerHTML = html;
    }
}

function setViewMode(isSearch) {
    if (isSearch) {
        viewBadge.classList.remove('d-none');
        loadMoreWrap.classList.add('d-none');
    } else {
        viewBadge.classList.add('d-none');
        if (nextLetterIdx < MORE_LETTERS.length && allLoadedDrinks.length) {
            loadMoreWrap.classList.remove('d-none');
        }
    }
}

function mergeDrinks(newDrinks) {
    const map = new Map(allLoadedDrinks.map(d => [d.idDrink, d]));
    for (const d of newDrinks) map.set(d.idDrink, d);
    allLoadedDrinks = [...map.values()];
}

async function loadDrinksByLetters(letters) {
    if (isLoading) return;
    isLoading = true;
    renderSkeletons(letters.length * 4);
    loadMoreWrap.classList.add('d-none');

    const results = await Promise.all(letters.map(fetchByLetter));
    const merged = [];
    const seen = new Set(allLoadedDrinks.map(d => d.idDrink));
    for (const arr of results) {
        for (const d of arr) {
            if (!seen.has(d.idDrink)) {
                seen.add(d.idDrink);
                merged.push(d);
            }
        }
    }
    mergeDrinks(merged);
    displayDrinks(merged, allLoadedDrinks.length > merged.length);
    isLoading = false;

    if (nextLetterIdx < MORE_LETTERS.length) {
        loadMoreWrap.classList.remove('d-none');
    }
    setViewMode(false);
}

loadMoreBtn.addEventListener('click', () => {
    const batch = MORE_LETTERS.slice(nextLetterIdx, nextLetterIdx + BATCH_SIZE);
    nextLetterIdx += batch.length;
    loadDrinksByLetters(batch);
});

function showAllDrinks() {
    if (!allLoadedDrinks.length) {
        loadInitial();
        return;
    }
    searchInput.value = '';
    setViewMode(false);
    displayDrinks(allLoadedDrinks);
}

async function loadInitial() {
    renderSkeletons(12);
    const results = await Promise.all(INITIAL_LETTERS.map(fetchByLetter));
    const merged = [];
    const seen = new Set();
    for (const arr of results) {
        for (const d of arr) {
            if (!seen.has(d.idDrink)) {
                seen.add(d.idDrink);
                merged.push(d);
            }
        }
    }
    allLoadedDrinks = merged;
    displayDrinks(merged);

    nextLetterIdx = INITIAL_LETTERS.length;
    if (nextLetterIdx < MORE_LETTERS.length) {
        loadMoreWrap.classList.remove('d-none');
    }
    setViewMode(false);
}

function findDrinkById(id) {
    return allLoadedDrinks.find(d => d.idDrink === id);
}

function addToGroup(id) {
    if (groupDrinks.length >= MAX_GROUP) {
        showAlert('You can only add up to 7 drinks to a group!');
        return;
    }
    const drink = findDrinkById(id);
    if (!drink) return;
    if (groupDrinks.some(d => d.idDrink === id)) {
        showAlert('This drink is already in your group!');
        return;
    }
    groupDrinks.push(drink);
    renderGroup();
}

function removeFromGroup(index) {
    groupDrinks.splice(index, 1);
    renderGroup();
}

function renderGroup() {
    if (groupDrinks.length === 0) {
        groupList.innerHTML = '';
        emptyGroupMsg.classList.remove('d-none');
        drinkCount.textContent = '0';
        groupProgress.style.width = '0%';
        groupProgress.className = 'progress-bar bg-success';
        return;
    }
    emptyGroupMsg.classList.add('d-none');
    groupList.innerHTML = groupDrinks.map((drink, i) => `
        <li class="list-group-item group-item d-flex align-items-center gap-3">
            <img src="${drink.strDrinkThumb || 'https://via.placeholder.com/40'}" class="group-item-thumb" alt="${drink.strDrink}">
            <div class="flex-grow-1 min-w-0">
                <div class="group-item-name text-truncate">${drink.strDrink}</div>
                <div class="group-item-cat text-truncate">${drink.strCategory || 'N/A'}</div>
            </div>
            <button class="btn btn-outline-danger btn-remove remove-btn" data-index="${i}">&times;</button>
        </li>`).join('');
    drinkCount.textContent = groupDrinks.length;
    const pct = (groupDrinks.length / MAX_GROUP) * 100;
    groupProgress.style.width = pct + '%';
    if (groupDrinks.length >= 6) {
        groupProgress.className = 'progress-bar bg-warning';
    } else {
        groupProgress.className = 'progress-bar bg-success';
    }
}

function showDetails(id) {
    const drink = findDrinkById(id);
    if (!drink) return;
    const fields = [
        { label: 'Name', value: drink.strDrink },
        { label: 'Category', value: drink.strCategory },
        { label: 'Alcoholic', value: drink.strAlcoholic },
        { label: 'Glass', value: drink.strGlass },
        { label: 'Instructions', value: drink.strInstructions },
    ];
    for (let i = 1; i <= 15; i++) {
        const ing = drink[`strIngredient${i}`];
        const meas = drink[`strMeasure${i}`];
        if (ing) fields.push({ label: `Ingredient ${i}`, value: meas ? `${ing} \u2014 ${meas}` : ing });
    }
    modalTitle.textContent = drink.strDrink;
    modalBody.innerHTML = fields.filter(f => f.value).map(f => `<p><strong>${f.label}:</strong> ${f.value}</p>`).join('');
    new bootstrap.Modal($('detailModal')).show();
}

drinksContainer.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.classList.contains('add-group-btn')) addToGroup(btn.dataset.id);
    if (btn.classList.contains('detail-btn')) showDetails(btn.dataset.id);
});

groupList.addEventListener('click', e => {
    const btn = e.target.closest('.remove-btn');
    if (btn) removeFromGroup(parseInt(btn.dataset.index));
});

searchBtn.addEventListener('click', async () => {
    const query = searchInput.value.trim();
    if (!query) {
        showAllDrinks();
        return;
    }
    setViewMode(true);
    renderSkeletons(6);

    try {
        const data = await fetchJSON(`${API_BASE}/search.php?s=${encodeURIComponent(query)}`);
        const drinks = data.drinks || [];
        mergeDrinks(drinks);
        displayDrinks(drinks);
    } catch {
        // ignore
    }
});

searchInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') searchBtn.click();
});

if (homeBtn) homeBtn.addEventListener('click', showAllDrinks);

loadInitial();
